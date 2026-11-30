import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts, memberships, sites, users } from "@/lib/db/schema";
import { billingEnforced } from "./stripe";
import {
  choosePayer,
  defaultTrialEnd,
  resolveBillingState,
  type BillingRow,
  type BillingState,
  type OwnerCandidate,
} from "./rules";

/**
 * Åtkomst per konto och per sajt (docs/BILLING.md "Åtkomst").
 * Reglerna är rena funktioner i ./rules (testas utan databas) och
 * exporteras härifrån också; resten läser databasen.
 */
export {
  resolveBillingState,
  canCreateSite,
  choosePayer,
  maxSitesFor,
  TRIAL_BANNER_DAYS,
  type BillingState,
  type BillingRow,
} from "./rules";

export type BillingAccountRow = typeof billingAccounts.$inferSelect;

export function toBillingRow(row: BillingAccountRow): BillingRow {
  return {
    status: row.status,
    plan: row.plan,
    interval: row.interval,
    trialEndsAt: row.trialEndsAt,
    currentPeriodEnd: row.currentPeriodEnd,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    stripeSubscriptionId: row.stripeSubscriptionId,
  };
}

export async function getBillingRow(userId: string): Promise<BillingAccountRow | null> {
  const [row] = await db.select().from(billingAccounts).where(eq(billingAccounts.userId, userId)).limit(1);
  return row ?? null;
}

/**
 * Skapar kontots rad om den saknas (provperiod = users.created_at + 30 d,
 * admin → exempt) och returnerar den. Säker att anropa parallellt.
 */
export async function ensureBillingAccount(userId: string): Promise<BillingAccountRow> {
  const existing = await getBillingRow(userId);
  if (existing) return existing;

  const [user] = await db
    .select({ createdAt: users.createdAt, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new Error("ensureBillingAccount: användaren finns inte");

  await db
    .insert(billingAccounts)
    .values({
      userId,
      status: user.role === "admin" ? "exempt" : "trialing",
      trialEndsAt: defaultTrialEnd(user.createdAt),
    })
    .onConflictDoNothing({ target: billingAccounts.userId });

  const row = await getBillingRow(userId);
  if (!row) throw new Error("ensureBillingAccount: kunde inte skapa raden");
  return row;
}

/** Kontots tillstånd just nu. Admin är alltid exempt. */
export async function getBillingState(userId: string, now: Date = new Date()): Promise<BillingState> {
  const [row] = await db
    .select({ account: billingAccounts, createdAt: users.createdAt, role: users.role })
    .from(users)
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return { kind: "locked", reason: "trial_ended" };
  if (row.role === "admin") return { kind: "exempt" };
  return resolveBillingState(row.account ? toBillingRow(row.account) : null, row.createdAt, now);
}

/** Owner-medlemmar (med roll och när de blev ägare) för en mängd sajter. */
async function ownersBySite(siteIds: string[]): Promise<Map<string, OwnerCandidate[]>> {
  const map = new Map<string, OwnerCandidate[]>();
  if (siteIds.length === 0) return map;
  const rows = await db
    .select({
      siteId: memberships.siteId,
      userId: memberships.userId,
      createdAt: memberships.createdAt,
      role: users.role,
    })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(inArray(memberships.siteId, siteIds), eq(memberships.role, "owner")));
  for (const r of rows) {
    const list = map.get(r.siteId) ?? [];
    list.push({ userId: r.userId, role: r.role, membershipCreatedAt: r.createdAt });
    map.set(r.siteId, list);
  }
  return map;
}

/** Betalansvarig per sajt-id (null = undantagen). */
export async function payersForSites(siteIds: string[]): Promise<Map<string, string | null>> {
  const out = new Map<string, string | null>();
  if (siteIds.length === 0) return out;
  const [siteRows, owners] = await Promise.all([
    db.select({ id: sites.id, createdBy: sites.createdByUserId }).from(sites).where(inArray(sites.id, siteIds)),
    ownersBySite(siteIds),
  ]);
  for (const site of siteRows) {
    out.set(site.id, choosePayer(site.createdBy, owners.get(site.id) ?? []));
  }
  return out;
}

/** Alla sajter med betalansvarig (för cronen och adminvyn). */
export async function allSitePayers(): Promise<Map<string, string | null>> {
  const rows = await db.select({ id: sites.id }).from(sites);
  return payersForSites(rows.map((r) => r.id));
}

/** Sajter där användaren är betalansvarig. */
export async function payerSiteIds(userId: string): Promise<string[]> {
  const owned = await db
    .select({ siteId: memberships.siteId })
    .from(memberships)
    .where(and(eq(memberships.userId, userId), eq(memberships.role, "owner")));
  const payers = await payersForSites(owned.map((r) => r.siteId));
  return [...payers.entries()].filter(([, payer]) => payer === userId).map(([siteId]) => siteId);
}

/** "Antal sajter" för planen = sajter där användaren är betalansvarig. */
export async function countPayerSites(userId: string): Promise<number> {
  return (await payerSiteIds(userId)).length;
}

export type SiteBilling = { payerId: string | null; state: BillingState; locked: boolean };

/**
 * Sajtens betalansvarige och dennes tillstånd. `locked` är bara sant när
 * betalning är påslagen (billingEnforced) — utan Stripe-nycklar låses inget.
 */
export async function getSiteBilling(siteId: string, now: Date = new Date()): Promise<SiteBilling> {
  const payers = await payersForSites([siteId]);
  const payerId = payers.get(siteId) ?? null;
  if (!payerId) return { payerId: null, state: { kind: "exempt" }, locked: false };
  const state = await getBillingState(payerId, now);
  return { payerId, state, locked: billingEnforced() && state.kind === "locked" };
}

/**
 * Vilka av sajterna som är låsta just nu (för banners i panelen). Tom mängd
 * när betalning inte är påslagen. Läser allt i tre frågor oavsett antal.
 */
export async function lockedSiteIds(siteIds: string[], now: Date = new Date()): Promise<Set<string>> {
  const locked = new Set<string>();
  if (!billingEnforced() || siteIds.length === 0) return locked;
  const payers = await payersForSites(siteIds);
  const payerIds = [...new Set([...payers.values()].filter((p): p is string => Boolean(p)))];
  if (payerIds.length === 0) return locked;
  const rows = await db
    .select({ userId: users.id, createdAt: users.createdAt, role: users.role, account: billingAccounts })
    .from(users)
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(inArray(users.id, payerIds));
  const lockedPayers = new Set(
    rows
      .filter(
        (r) =>
          r.role !== "admin" &&
          resolveBillingState(r.account ? toBillingRow(r.account) : null, r.createdAt, now).kind === "locked",
      )
      .map((r) => r.userId),
  );
  for (const [siteId, payer] of payers) {
    if (payer && lockedPayers.has(payer)) locked.add(siteId);
  }
  return locked;
}

/** Används av /api/stats: alla rader utom exempt, med users.created_at. */
export async function billingRowsForStats() {
  return db
    .select({ account: billingAccounts, userCreatedAt: users.createdAt })
    .from(billingAccounts)
    .innerJoin(users, eq(users.id, billingAccounts.userId))
    .where(sql`${billingAccounts.status} <> 'exempt' AND ${users.role} <> 'admin'`);
}
