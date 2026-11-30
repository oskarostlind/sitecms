"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts, sites, users } from "@/lib/db/schema";
import { requireAdmin } from "@/lib/admin-guard";
import { logActivity } from "@/lib/audit";
import { ensureBillingAccount, getBillingState, payerSiteIds, toBillingRow } from "@/lib/billing/access";
import { cancelSubscriptionsForDeletion } from "@/lib/billing/cancel";
import { getStripe, stripeConfigured } from "@/lib/billing/stripe";
import { syncSubscription } from "@/lib/billing/sync";
import { canChangeTrial, pickDuplicateSubscriptions, REVOKE_TRIAL_DAYS, revokeExemptPlan, validateTrialEnd } from "@/lib/billing/rules";

/**
 * Admin: gratis åtkomst och provperiod per konto (docs/BILLING.md
 * "Gratis åtkomst och provperiod"). Bara requireAdmin. Alla actions
 * redirectar tillbaka till /admin/anvandare med ?success=… eller ?error=….
 */

const PAGE = "/admin/anvandare";
const MAX_NOTE = 200;

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function swedishDate(date: Date): string {
  return date.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" });
}

async function targetUser(userId: string) {
  const [target] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return target ?? null;
}

/**
 * Sätter sajtdatumet (sites.billing_trial_ends_at) för sajter där kontot är
 * betalansvarigt. ENDA stället där kolumnen får skrivas över — admin har
 * uttryckligen gett kontot en ny provperiod (docs/BILLING.md).
 */
async function setPayerSiteTrialDates(userId: string, trialEndsAt: Date): Promise<number> {
  const siteIds = await payerSiteIds(userId);
  if (siteIds.length === 0) return 0;
  await db.update(sites).set({ billingTrialEndsAt: trialEndsAt }).where(inArray(sites.id, siteIds));
  return siteIds.length;
}

/** Kundens levande prenumeration i Stripe (den äldsta om flera), eller null. Kastar vid Stripe-fel. */
async function liveSubscriptionId(customerId: string | null): Promise<string | null> {
  if (!customerId || !stripeConfigured()) return null;
  const subs: { id: string; status: string; created: number }[] = [];
  for await (const sub of getStripe().subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    subs.push({ id: sub.id, status: sub.status, created: sub.created });
  }
  return pickDuplicateSubscriptions(subs).keep;
}

/** "Ge gratis åtkomst": status exempt + anteckning. Kan även avsluta en levande prenumeration. */
export async function grantExemptAction(userId: string, formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const target = await targetUser(userId);
  if (!target) redirect(`${PAGE}?error=not-found`);
  if (target.role === "admin") redirect(`${PAGE}?error=billing-admin`);

  const note = readString(formData, "note").slice(0, MAX_NOTE) || null;
  const cancelSubscription = formData.get("cancelSubscription") === "on";

  // Avsluta först: misslyckas det ändras ingenting.
  let canceled = false;
  if (cancelSubscription) {
    const result = await cancelSubscriptionsForDeletion(userId);
    if (!result.ok) redirect(`${PAGE}?error=billing-cancel-grant`);
    canceled = true;
  }

  await ensureBillingAccount(userId);
  await db
    .update(billingAccounts)
    .set({
      status: "exempt",
      exemptNote: note,
      exemptGrantedBy: admin.id,
      exemptGrantedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(eq(billingAccounts.userId, userId));

  await logActivity({
    userId: admin.id,
    userEmail: admin.email,
    siteId: null,
    action: "billing.exempt_granted",
    detail:
      `Gav ${target.email} gratis åtkomst` +
      (note ? ` (anteckning: ${note})` : "") +
      (canceled ? " och avslutade prenumerationen i Stripe" : ""),
  });

  revalidatePath(PAGE);
  revalidatePath("/admin", "layout");
  redirect(`${PAGE}?success=exempt-granted&who=${encodeURIComponent(target.email)}`);
}

/**
 * "Ta bort gratis åtkomst": levande prenumeration i Stripe → speglas (synk);
 * annars ny provperiod now + 30 d, även på sajterna kontot betalar för.
 */
export async function revokeExemptAction(userId: string): Promise<void> {
  const admin = await requireAdmin();
  const target = await targetUser(userId);
  if (!target) redirect(`${PAGE}?error=not-found`);
  if (target.role === "admin") redirect(`${PAGE}?error=billing-admin`);

  const row = await ensureBillingAccount(userId);
  if (row.status !== "exempt") redirect(`${PAGE}?error=not-exempt`);

  let liveId: string | null = null;
  try {
    liveId = await liveSubscriptionId(row.stripeCustomerId);
  } catch (err) {
    console.error("revokeExemptAction: kunde inte läsa prenumerationer", err instanceof Error ? err.message : err);
    redirect(`${PAGE}?error=billing-stripe`);
  }

  const now = new Date();
  const plan = revokeExemptPlan(liveId, now);
  // Provperiod now + 30 d i båda fallen: med en levande prenumeration är den
  // bara reserv tills synken ersatt den med abonnemangets status.
  const trialEndsAt = plan.action === "trial" ? plan.trialEndsAt : new Date(now.getTime() + REVOKE_TRIAL_DAYS * 24 * 60 * 60 * 1000);

  await db
    .update(billingAccounts)
    .set({
      status: "trialing",
      trialEndsAt,
      exemptNote: null,
      exemptGrantedBy: null,
      exemptGrantedAt: null,
      trialReminderSentAt: null,
      trialEndedMailSentAt: null,
      updatedAt: now,
    })
    .where(and(eq(billingAccounts.userId, userId), eq(billingAccounts.status, "exempt")));
  // Sajtdatumet följer med, annars skulle ett gammalt datum låsa sajterna direkt.
  const count = await setPayerSiteTrialDates(userId, trialEndsAt);
  const siteNote = count ? ` (även ${count} sajt${count === 1 ? "" : "er"})` : "";

  let detail: string;
  let syncFailed = false;
  if (plan.action === "trial") {
    detail = `Tog bort gratis åtkomst för ${target.email}; ny provperiod till ${swedishDate(trialEndsAt)}${siteNote}`;
  } else {
    try {
      const result = await syncSubscription(plan.subscriptionId, userId);
      syncFailed = !result.ok;
    } catch (err) {
      console.error("revokeExemptAction: synk misslyckades", err instanceof Error ? err.message : err);
      syncFailed = true;
    }
    detail = `Tog bort gratis åtkomst för ${target.email}; kontots abonnemang i Stripe gäller${syncFailed ? ` (synken misslyckades — provperiod till ${swedishDate(trialEndsAt)}${siteNote} tills nästa webhook)` : ""}`;
  }

  await logActivity({ userId: admin.id, userEmail: admin.email, siteId: null, action: "billing.exempt_revoked", detail });

  revalidatePath(PAGE);
  revalidatePath("/admin", "layout");
  redirect(`${PAGE}?${syncFailed ? "error=billing-sync" : "success=exempt-revoked"}&who=${encodeURIComponent(target.email)}`);
}

/** "Ändra provperiod": nytt slutdatum för konton i provperiod (eller låsta för att den tagit slut). */
export async function changeTrialAction(userId: string, formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const target = await targetUser(userId);
  if (!target) redirect(`${PAGE}?error=not-found`);
  if (target.role === "admin") redirect(`${PAGE}?error=billing-admin`);

  const now = new Date();
  const valid = validateTrialEnd(readString(formData, "trialEnd"), now);
  if (!valid.ok) redirect(`${PAGE}?error=${valid.error}`);

  const row = await ensureBillingAccount(userId);
  const state = await getBillingState(userId, now);
  if (!canChangeTrial(toBillingRow(row), state)) redirect(`${PAGE}?error=trial-not-changeable`);

  const before = row.trialEndsAt;
  await db
    .update(billingAccounts)
    .set({
      trialEndsAt: valid.trialEndsAt,
      // Nytt slutdatum → påminnelserna ska kunna gå ut igen.
      trialReminderSentAt: null,
      trialEndedMailSentAt: null,
      updatedAt: now,
    })
    .where(and(eq(billingAccounts.userId, userId), eq(billingAccounts.status, "trialing")));
  const count = await setPayerSiteTrialDates(userId, valid.trialEndsAt);

  await logActivity({
    userId: admin.id,
    userEmail: admin.email,
    siteId: null,
    action: "billing.trial_changed",
    detail: `Ändrade provperioden för ${target.email} från ${swedishDate(before)} till ${swedishDate(valid.trialEndsAt)}${count ? ` (även ${count} sajt${count === 1 ? "" : "er"})` : ""}`,
  });

  revalidatePath(PAGE);
  revalidatePath("/admin", "layout");
  redirect(`${PAGE}?success=trial-changed&who=${encodeURIComponent(target.email)}`);
}
