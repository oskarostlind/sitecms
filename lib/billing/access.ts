import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts, memberships, sites, users } from "@/lib/db/schema";
import { HOBBY } from "./plans";
import { billingEnforced } from "./stripe";
import {
  choosePayer,
  defaultTrialEnd,
  hobbyOrLocked,
  resolveBillingState,
  siteBillingState,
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
  hobbyOrLocked,
  canCreateSite,
  choosePayer,
  maxSitesFor,
  hasLiveSubscription,
  siteBillingState,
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

/** Kontots provperiodsslut (raden om den finns, annars users.created_at + 30 d). */
export async function accountTrialEnd(userId: string): Promise<Date | null> {
  const [row] = await db
    .select({ trialEndsAt: billingAccounts.trialEndsAt, createdAt: users.createdAt })
    .from(users)
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return null;
  return row.trialEndsAt ?? defaultTrialEnd(row.createdAt);
}

/**
 * Andra medlemmar än den betalansvarige på sajterna hen betalar för, per
 * betalansvarig (Hobby kräver noll). Admin-konton räknas inte: supporten ska
 * kunna hjälpa till utan att låsa sajten.
 */
export async function otherMembersByPayer(payers: Map<string, string | null>): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const siteIds = [...payers.entries()].filter(([, payer]) => payer).map(([siteId]) => siteId);
  if (siteIds.length === 0) return out;
  const rows = await db
    .select({ siteId: memberships.siteId, userId: memberships.userId })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(inArray(memberships.siteId, siteIds), ne(users.role, "admin")));
  for (const r of rows) {
    const payer = payers.get(r.siteId);
    if (payer && payer !== r.userId) out.set(payer, (out.get(payer) ?? 0) + 1);
  }
  return out;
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

/** Alla sajter med betalansvarig (för cronen, statistiken och adminvyn). */
export async function allSitePayers(): Promise<Map<string, string | null>> {
  const rows = await db.select({ id: sites.id }).from(sites);
  return payersForSites(rows.map((r) => r.id));
}

/** Antal sajter per betalansvarig, ur en karta sajt → betalansvarig. */
export function countByPayer(payers: Map<string, string | null>): Map<string, number> {
  const counts = new Map<string, number>();
  for (const payer of payers.values()) {
    if (payer) counts.set(payer, (counts.get(payer) ?? 0) + 1);
  }
  return counts;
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

/** Alla sajter kontona äger, med betalansvarig. */
async function payersForOwners(userIds: string[]): Promise<Map<string, string | null>> {
  if (userIds.length === 0) return new Map();
  const owned = await db
    .select({ siteId: memberships.siteId })
    .from(memberships)
    .where(and(inArray(memberships.userId, userIds), eq(memberships.role, "owner")));
  return payersForSites([...new Set(owned.map((r) => r.siteId))]);
}

/**
 * Kontots tillstånd just nu (inklusive `over_limit` när kontot äger fler
 * sajter än planen rymmer). Admin är alltid exempt. `siteCount` kan skickas
 * med om det redan är känt.
 */
export async function getBillingState(userId: string, now: Date = new Date(), siteCount?: number): Promise<BillingState> {
  const [row] = await db
    .select({ account: billingAccounts, createdAt: users.createdAt, role: users.role })
    .from(users)
    .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return { kind: "locked", reason: "trial_ended" };
  if (row.role === "admin") return { kind: "exempt" };
  const count = siteCount ?? (await countPayerSites(userId));
  const state = resolveBillingState(row.account ? toBillingRow(row.account) : null, row.createdAt, now, count);
  if (state.kind !== "locked" || state.reason === "over_limit" || count > HOBBY.maxSites) return state;
  const others = await otherMembersByPayer(new Map((await payerSiteIds(userId)).map((id) => [id, userId])));
  return hobbyOrLocked(state, count, others.get(userId) ?? 0);
}

/**
 * Sajternas egna provperiodsdatum. Saknas det på en sajt som har en
 * betalansvarig sätts det nu (betalansvariges trial_ends_at) — bara om det
 * fortfarande är tomt, så det ändras aldrig efter första gången.
 */
async function siteTrialDates(payers: Map<string, string | null>): Promise<Map<string, Date | null>> {
  const siteIds = [...payers.keys()];
  const out = new Map<string, Date | null>();
  if (siteIds.length === 0) return out;
  const rows = await db
    .select({ id: sites.id, trialEndsAt: sites.billingTrialEndsAt })
    .from(sites)
    .where(inArray(sites.id, siteIds));
  for (const r of rows) {
    let date = r.trialEndsAt;
    const payer = payers.get(r.id);
    if (!date && payer) {
      const payerTrialEnd = await accountTrialEnd(payer);
      if (payerTrialEnd) {
        await db
          .update(sites)
          .set({ billingTrialEndsAt: payerTrialEnd })
          .where(and(eq(sites.id, r.id), isNull(sites.billingTrialEndsAt)));
        const [fresh] = await db
          .select({ trialEndsAt: sites.billingTrialEndsAt })
          .from(sites)
          .where(eq(sites.id, r.id))
          .limit(1);
        date = fresh?.trialEndsAt ?? payerTrialEnd;
      }
    }
    out.set(r.id, date);
  }
  return out;
}

export type SiteBilling = { payerId: string | null; state: BillingState; locked: boolean };

/**
 * Sajtens betalansvarige och sajtens tillstånd (betalansvariges, begränsat
 * av sajtens eget provperiodsdatum). `locked` är bara sant när betalning är
 * påslagen (billingEnforced) — utan Stripe-nycklar låses inget.
 */
export async function getSiteBilling(siteId: string, now: Date = new Date()): Promise<SiteBilling> {
  const payers = await payersForSites([siteId]);
  const payerId = payers.get(siteId) ?? null;
  if (!payerId) return { payerId: null, state: { kind: "exempt" }, locked: false };
  const [payerState, dates] = await Promise.all([getBillingState(payerId, now), siteTrialDates(payers)]);
  const state = siteBillingState(payerState, dates.get(siteId) ?? null, now);
  return { payerId, state, locked: billingEnforced() && state.kind === "locked" };
}

export type LockedSite = { siteId: string; payerId: string };

/**
 * Vilka av sajterna som är låsta just nu (för banners i panelen), med
 * betalansvarig. Tom när betalning inte är påslagen.
 */
export async function lockedSites(siteIds: string[], now: Date = new Date()): Promise<LockedSite[]> {
  if (!billingEnforced() || siteIds.length === 0) return [];
  const payers = await payersForSites(siteIds);
  const payerIds = [...new Set([...payers.values()].filter((p): p is string => Boolean(p)))];
  if (payerIds.length === 0) return [];
  const allPayers = await payersForOwners(payerIds);
  const counts = countByPayer(allPayers);
  const [rows, others, dates] = await Promise.all([
    db
      .select({ userId: users.id, createdAt: users.createdAt, role: users.role, account: billingAccounts })
      .from(users)
      .leftJoin(billingAccounts, eq(billingAccounts.userId, users.id))
      .where(inArray(users.id, payerIds)),
    otherMembersByPayer(allPayers),
    siteTrialDates(payers),
  ]);
  const payerStates = new Map<string, BillingState>();
  for (const r of rows) {
    payerStates.set(
      r.userId,
      r.role === "admin"
        ? { kind: "exempt" }
        : hobbyOrLocked(
            resolveBillingState(r.account ? toBillingRow(r.account) : null, r.createdAt, now, counts.get(r.userId) ?? 0),
            counts.get(r.userId) ?? 0,
            others.get(r.userId) ?? 0,
          ),
    );
  }
  const out: LockedSite[] = [];
  for (const [siteId, payer] of payers) {
    if (!payer) continue;
    const payerState = payerStates.get(payer);
    if (!payerState) continue;
    if (siteBillingState(payerState, dates.get(siteId) ?? null, now).kind === "locked") out.push({ siteId, payerId: payer });
  }
  return out;
}

/** Används av /api/stats: alla rader utom admins, med users.created_at (exempt räknas separat). */
export async function billingRowsForStats() {
  return db
    .select({ account: billingAccounts, userCreatedAt: users.createdAt })
    .from(billingAccounts)
    .innerJoin(users, eq(users.id, billingAccounts.userId))
    .where(sql`${users.role} <> 'admin'`);
}
