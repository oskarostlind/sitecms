/**
 * Betalningens regler som rena funktioner (inga DB- eller Stripe-anrop), så
 * att de kan testas utan databas: `npm run test:billing`.
 * Kontrakt: docs/BILLING.md. lib/billing/access.ts exporterar samma API.
 */
import {
  getPlan,
  HOBBY,
  planByLookupKey,
  PLANS,
  TRIAL_DAYS,
  TRIAL_MAX_SITES,
  type BillingInterval,
  type Plan,
  type PlanId,
} from "./plans";

export type BillingStatus = "trialing" | "active" | "past_due" | "canceled" | "exempt";

/** Det av en billing_accounts-rad som reglerna behöver. */
export type BillingRow = {
  status: BillingStatus;
  plan: PlanId | null;
  interval?: BillingInterval | null;
  trialEndsAt: Date;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  stripeSubscriptionId?: string | null;
};

export type BillingState =
  /**
   * Undantaget: låses aldrig. `maxSites` saknas för admin (obegränsat) och är
   * TRIAL_MAX_SITES för konton som admin gett gratis åtkomst.
   */
  | { kind: "exempt"; maxSites?: number }
  | { kind: "trial"; endsAt: Date; daysLeft: number }
  /** Hobby: gratis efter provperioden för en sajt där kontot är ensamt. */
  | { kind: "free"; maxSites: number }
  | {
      kind: "active";
      plan: PlanId;
      maxSites: number;
      periodEnd: Date | null;
      cancelAtPeriodEnd: boolean;
    }
  /** Betalningen misslyckades — INTE låst, bara banner. */
  | { kind: "past_due"; plan: PlanId; maxSites: number }
  | { kind: "locked"; reason: "trial_ended" | "canceled" }
  /**
   * Levande abonnemang men fler sajter än planen rymmer (t.ex. nedgradering i
   * portalen). Låst tills kontot uppgraderar eller tar bort sajter.
   */
  | { kind: "locked"; reason: "over_limit"; plan: PlanId; maxSites: number; siteCount: number };

/**
 * Hobby: ett konto vars provperiod eller abonnemang är slut får fortsätta gratis
 * om det betalar för högst en sajt och ingen annan är medlem på den. Bjuds någon
 * in, eller finns fler sajter, gäller låsningen. `over_limit` påverkas inte: där
 * finns ett levande abonnemang.
 */
export function hobbyOrLocked(state: BillingState, siteCount: number, otherMembers: number): BillingState {
  if (state.kind !== "locked" || state.reason === "over_limit") return state;
  if (siteCount > HOBBY.maxSites || otherMembers > 0) return state;
  return { kind: "free", maxSites: HOBBY.maxSites };
}

export type LockReason = "trial_ended" | "canceled" | "over_limit";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Provperiodens slut för ett konto utan rad: users.created_at + 30 dagar. */
export function defaultTrialEnd(userCreatedAt: Date): Date {
  return new Date(userCreatedAt.getTime() + TRIAL_DAYS * DAY_MS);
}

/** Hela dagar kvar, avrundat uppåt ("1 dag kvar" ända till sista sekunden). */
export function daysLeft(endsAt: Date, now: Date): number {
  return Math.max(0, Math.ceil((endsAt.getTime() - now.getTime()) / DAY_MS));
}

function trialOrLocked(endsAt: Date, now: Date, lockedReason: "trial_ended" | "canceled"): BillingState {
  if (now.getTime() < endsAt.getTime()) {
    return { kind: "trial", endsAt, daysLeft: daysLeft(endsAt, now) };
  }
  return { kind: "locked", reason: lockedReason };
}

/**
 * En aktiv prenumeration vars pris inte känns igen (t.ex. ett pris skapat
 * för hand i Stripe) ska aldrig låsa eller begränsa kunden: den behandlas
 * som största planen.
 */
function planOrLargest(id: PlanId | null): Plan {
  return getPlan(id) ?? PLANS[PLANS.length - 1];
}

/**
 * Kontots tillstånd vid `now`. `row` = billing_accounts-raden eller null
 * (då gäller provperiod från users.created_at). `siteCount` = antal sajter
 * kontot är betalansvarigt för; fler än planen rymmer → låst `over_limit`.
 *
 * - `active` gäller även med cancel_at_period_end tills Stripe säger `canceled`.
 * - `past_due` låser inte (Stripe försöker dra kortet igen i ~3 veckor).
 * - `canceled` låser — utom om provperioden fortfarande pågår (prenumererade
 *   under provperioden och avslutade direkt): då får kontot resten av den.
 */
export function resolveBillingState(
  row: BillingRow | null,
  userCreatedAt: Date,
  now: Date,
  siteCount = 0,
): BillingState {
  if (!row) {
    return trialOrLocked(defaultTrialEnd(userCreatedAt), now, "trial_ended");
  }

  switch (row.status) {
    case "exempt":
      return { kind: "exempt", maxSites: TRIAL_MAX_SITES };
    case "active": {
      const plan = planOrLargest(row.plan);
      if (siteCount > plan.maxSites) {
        return { kind: "locked", reason: "over_limit", plan: plan.id, maxSites: plan.maxSites, siteCount };
      }
      return {
        kind: "active",
        plan: plan.id,
        maxSites: plan.maxSites,
        periodEnd: row.currentPeriodEnd,
        cancelAtPeriodEnd: row.cancelAtPeriodEnd,
      };
    }
    case "past_due": {
      const plan = planOrLargest(row.plan);
      if (siteCount > plan.maxSites) {
        return { kind: "locked", reason: "over_limit", plan: plan.id, maxSites: plan.maxSites, siteCount };
      }
      return { kind: "past_due", plan: plan.id, maxSites: plan.maxSites };
    }
    case "canceled":
      return trialOrLocked(row.trialEndsAt, now, "canceled");
    case "trialing":
    default:
      return trialOrLocked(row.trialEndsAt, now, "trial_ended");
  }
}

/** Max antal sajter kontot får äga i ett visst tillstånd (null = obegränsat). */
export function maxSitesFor(state: BillingState): number | null {
  switch (state.kind) {
    case "exempt":
      return state.maxSites ?? null;
    case "trial":
      return TRIAL_MAX_SITES;
    case "free":
    case "active":
    case "past_due":
      return state.maxSites;
    case "locked":
      return state.reason === "over_limit" ? state.maxSites : 0;
  }
}

/** Har kontot ett levande abonnemang (även om det är låst för att för många sajter)? */
export function hasLiveSubscription(state: BillingState): boolean {
  return state.kind === "active" || state.kind === "past_due" || (state.kind === "locked" && state.reason === "over_limit");
}

/** Får kontot skapa en sajt till, givet hur många det redan är betalansvarigt för? */
export function canCreateSite(
  state: BillingState,
  ownedSiteCount: number,
): { ok: true } | { ok: false; reason: "locked" | "limit" } {
  if (state.kind === "locked") return { ok: false, reason: state.reason === "over_limit" ? "limit" : "locked" };
  const max = maxSitesFor(state);
  if (max !== null && ownedSiteCount >= max) return { ok: false, reason: "limit" };
  return { ok: true };
}

/** Visa banner för provperioden när högst så här många dagar återstår. */
export const TRIAL_BANNER_DAYS = 7;

// ---------------------------------------------------------------------------
// Betalansvarig för en sajt
// ---------------------------------------------------------------------------

export type OwnerCandidate = {
  userId: string;
  role: "admin" | "customer";
  /** memberships.created_at — när personen blev ägare. */
  membershipCreatedAt: Date;
};

/**
 * Sajtens betalansvarige: skaparen om hen fortfarande är owner-medlem,
 * annars äldsta owner-medlemskapet. Null (= sajten är undantagen, låses
 * aldrig) när ingen ägare finns eller när den betalansvarige är admin.
 */
export function choosePayer(createdByUserId: string | null, owners: readonly OwnerCandidate[]): string | null {
  if (owners.length === 0) return null;
  const creator = createdByUserId ? owners.find((o) => o.userId === createdByUserId) : undefined;
  const payer =
    creator ??
    [...owners].sort(
      (a, b) => a.membershipCreatedAt.getTime() - b.membershipCreatedAt.getTime() || a.userId.localeCompare(b.userId),
    )[0];
  return payer.role === "admin" ? null : payer.userId;
}

/**
 * Sajtens tillstånd: betalansvariges tillstånd, men en provperiod räknas
 * aldrig längre än sajtens eget datum (`sites.billing_trial_ends_at`, satt
 * första gången sajten fick en betalansvarig och aldrig ändrat). Så kan
 * provperioden inte förlängas genom att flytta sajten till ett nyare konto.
 */
export function siteBillingState(payerState: BillingState, siteTrialEndsAt: Date | null, now: Date): BillingState {
  if (payerState.kind !== "trial" || !siteTrialEndsAt) return payerState;
  if (now.getTime() >= siteTrialEndsAt.getTime()) return { kind: "locked", reason: "trial_ended" };
  if (siteTrialEndsAt.getTime() < payerState.endsAt.getTime()) {
    return { kind: "trial", endsAt: siteTrialEndsAt, daysLeft: daysLeft(siteTrialEndsAt, now) };
  }
  return payerState;
}

/** Stripe-statusar som räknas som en levande prenumeration vid dubblettkontroll. */
const LIVE_STRIPE_STATUSES = new Set(["active", "trialing", "past_due", "unpaid", "paused"]);

/**
 * Vid flera levande prenumerationer på samma kund: behåll den äldsta
 * (created, sedan id), avsluta resten. Deterministiskt oavsett eventordning.
 */
export function pickDuplicateSubscriptions(
  subs: readonly { id: string; status: string; created: number }[],
): { keep: string | null; cancel: string[] } {
  const live = subs
    .filter((s) => LIVE_STRIPE_STATUSES.has(s.status))
    .sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
  return { keep: live[0]?.id ?? null, cancel: live.slice(1).map((s) => s.id) };
}

// ---------------------------------------------------------------------------
// Stripe → vår modell
// ---------------------------------------------------------------------------

/**
 * Stripe-prenumerationens status → vår.
 * `unpaid` (Stripe har gett upp men prenumerationen finns kvar) och `paused`
 * betalas inte → låst (`canceled`). `past_due`/`incomplete` → banner.
 */
export function mapStripeStatus(status: string): "active" | "past_due" | "canceled" {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "incomplete":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
    case "unpaid":
    case "paused":
      return "canceled";
    default:
      // Okänd framtida status: lås inte kunden.
      return "past_due";
  }
}

/** Den del av Stripe.Subscription som speglas. Strukturell typ så att testerna slipper SDK:n. */
export type SubscriptionLike = {
  id: string;
  status: string;
  customer: string | { id: string };
  cancel_at_period_end: boolean;
  cancel_at: number | null;
  metadata?: Record<string, string> | null;
  items: {
    data: {
      current_period_end: number;
      price: { lookup_key: string | null; recurring?: { interval: string } | null };
    }[];
  };
};

export type SubscriptionSnapshot = {
  subscriptionId: string;
  customerId: string;
  status: "active" | "past_due" | "canceled";
  plan: PlanId | null;
  interval: BillingInterval | null;
  /** current_period_end ligger på prenumerationsposterna (sedan API 2025-03-31.basil). */
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
  metadataUserId: string | null;
};

/** Plockar ut det vi speglar ur ett prenumerationsobjekt hämtat från Stripe. */
export function snapshotFromSubscription(sub: SubscriptionLike): SubscriptionSnapshot {
  let plan: PlanId | null = null;
  let interval: BillingInterval | null = null;
  let periodEnd = 0;
  for (const item of sub.items.data) {
    const match = planByLookupKey(item.price.lookup_key);
    if (match && !plan) {
      plan = match.plan.id;
      interval = match.interval;
    }
    if (item.current_period_end > periodEnd) periodEnd = item.current_period_end;
  }
  return {
    subscriptionId: sub.id,
    customerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
    status: mapStripeStatus(sub.status),
    plan,
    interval,
    currentPeriodEnd: periodEnd > 0 ? new Date(periodEnd * 1000) : null,
    // Portalen kan avsluta antingen med cancel_at_period_end eller med ett cancel_at-datum.
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end) || sub.cancel_at != null,
    metadataUserId: sub.metadata?.userId?.trim() || null,
  };
}

/**
 * Ska ögonblicksbilden skrivas över kontots rad? Normalt ja. Undantag: en
 * annan (äldre) prenumeration som avslutas får inte skriva över en levande —
 * t.ex. om kunden råkat köpa två gånger och avslutar den ena.
 */
export function shouldApplySnapshot(
  row: Pick<BillingRow, "status" | "stripeSubscriptionId"> | null,
  snap: Pick<SubscriptionSnapshot, "subscriptionId" | "status">,
): boolean {
  if (!row || !row.stripeSubscriptionId || row.stripeSubscriptionId === snap.subscriptionId) return true;
  const storedLive = row.status === "active" || row.status === "past_due";
  if (!storedLive) return true;
  // Den lagrade lever: byt bara till en annan prenumeration som också lever.
  return snap.status !== "canceled";
}

export type BillingAuditAction =
  | "billing.subscribed"
  | "billing.plan_changed"
  | "billing.canceled";

/** Vilka audit-händelser en ändring av kontots rad motsvarar. */
export function billingTransitions(
  prev: Pick<BillingRow, "status" | "plan" | "interval" | "cancelAtPeriodEnd"> | null,
  next: { status: "active" | "past_due" | "canceled"; plan: PlanId | null; interval: BillingInterval | null; cancelAtPeriodEnd: boolean },
): BillingAuditAction[] {
  const prevLive = prev?.status === "active" || prev?.status === "past_due";
  const nextLive = next.status === "active" || next.status === "past_due";
  const out: BillingAuditAction[] = [];
  if (!prevLive && next.status === "active") out.push("billing.subscribed");
  if (prevLive && nextLive && prev && (prev.plan !== next.plan || (prev.interval ?? null) !== next.interval)) {
    out.push("billing.plan_changed");
  }
  if (prevLive && next.status === "canceled") out.push("billing.canceled");
  else if (nextLive && next.cancelAtPeriodEnd && !(prevLive && prev?.cancelAtPeriodEnd)) out.push("billing.canceled");
  return out;
}

// ---------------------------------------------------------------------------
// Mejl från cronen
// ---------------------------------------------------------------------------

/** Påminnelsen skickas när högst så här många dagar återstår. */
export const TRIAL_REMINDER_DAYS = 5;
/** "Provperioden är slut" skickas bara om slutet ligger högst så här långt bak. */
const TRIAL_ENDED_MAIL_WINDOW_DAYS = 14;

/** Vilket provperiodsmejl (om något) som ska skickas till ett konto nu. */
export function trialMailDue(
  row: Pick<BillingRow, "status" | "trialEndsAt"> & {
    trialReminderSentAt: Date | null;
    trialEndedMailSentAt: Date | null;
  },
  now: Date,
): "reminder" | "ended" | null {
  if (row.status !== "trialing") return null;
  const msLeft = row.trialEndsAt.getTime() - now.getTime();
  if (msLeft > 0) {
    if (!row.trialReminderSentAt && msLeft <= TRIAL_REMINDER_DAYS * DAY_MS) return "reminder";
    return null;
  }
  if (!row.trialEndedMailSentAt && -msLeft <= TRIAL_ENDED_MAIL_WINDOW_DAYS * DAY_MS) return "ended";
  return null;
}

// ---------------------------------------------------------------------------
// /api/stats
// ---------------------------------------------------------------------------

export type BillingStats = {
  trialing: number;
  active: number;
  pastDue: number;
  locked: number;
  /** Månatligt återkommande intäkt i öre (årsplaner / 12), aktiva + past_due. */
  mrr: number;
  /** Konton med gratis åtkomst (status exempt, ej admin). */
  exempt: number;
  /** Konton på gratisnivån Hobby. */
  free: number;
};

export function billingStats(
  rows: readonly (BillingRow & { userCreatedAt: Date; siteCount?: number; otherMembers?: number })[],
  now: Date,
): BillingStats {
  const stats: BillingStats = { trialing: 0, active: 0, pastDue: 0, locked: 0, mrr: 0, exempt: 0, free: 0 };
  for (const row of rows) {
    // Gratis åtkomst räknas för sig — aldrig som provperiod, låst eller i MRR.
    if (row.status === "exempt") {
      stats.exempt += 1;
      continue;
    }
    const state = hobbyOrLocked(
      resolveBillingState(row, row.userCreatedAt, now, row.siteCount ?? 0),
      row.siteCount ?? 0,
      row.otherMembers ?? 0,
    );
    if (state.kind === "trial") stats.trialing += 1;
    else if (state.kind === "free") stats.free += 1;
    else if (state.kind === "locked" && state.reason !== "over_limit") stats.locked += 1;
    else if (state.kind === "active" || state.kind === "past_due" || state.kind === "locked") {
      // over_limit betalar fortfarande: räknas i MRR och som låst.
      if (state.kind === "active") stats.active += 1;
      else if (state.kind === "past_due") stats.pastDue += 1;
      else stats.locked += 1;
      const plan = getPlan(state.plan);
      if (plan) {
        const monthlyKr = row.interval === "year" ? plan.yearly / 12 : plan.monthly;
        stats.mrr += Math.round(monthlyKr * 100);
      }
    }
  }
  return stats;
}

// ---------------------------------------------------------------------------
// Gratis åtkomst och provperiod (admin, /admin/anvandare)
// ---------------------------------------------------------------------------

/** Har raden en levande Stripe-prenumeration? (exempt-rader sparar bara id:t för levande.) */
export function hasLiveSubscriptionRow(row: Pick<BillingRow, "status" | "stripeSubscriptionId">): boolean {
  if (!row.stripeSubscriptionId) return false;
  return row.status === "active" || row.status === "past_due" || row.status === "exempt";
}

/**
 * Vad synken skriver för ett exempt-konto: plan, period och prenumerations-id
 * sparas, men ALDRIG status — gratis åtkomst överlever alltid synken. Ett
 * avslutat abonnemang tar bara bort id:t om det är just det som är sparat.
 */
export function exemptSnapshotUpdate(
  prev: Pick<BillingRow, "plan" | "interval" | "stripeSubscriptionId">,
  snap: Pick<SubscriptionSnapshot, "subscriptionId" | "status" | "plan" | "interval" | "currentPeriodEnd" | "cancelAtPeriodEnd">,
): {
  plan: PlanId | null;
  interval: BillingInterval | null;
  stripeSubscriptionId: string | null;
  currentPeriodEnd: Date | null;
  cancelAtPeriodEnd: boolean;
} | null {
  const live = snap.status !== "canceled";
  if (!live) {
    if (prev.stripeSubscriptionId !== snap.subscriptionId) return null;
    return { plan: prev.plan, interval: prev.interval ?? null, stripeSubscriptionId: null, currentPeriodEnd: null, cancelAtPeriodEnd: false };
  }
  return {
    plan: snap.plan ?? prev.plan,
    interval: snap.plan ? snap.interval : (prev.interval ?? null),
    stripeSubscriptionId: snap.subscriptionId,
    currentPeriodEnd: snap.currentPeriodEnd,
    cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
  };
}

/** Ny provperiod när gratis åtkomst tas bort. */
export const REVOKE_TRIAL_DAYS = TRIAL_DAYS;

/**
 * "Ta bort gratis åtkomst": har kontot en levande prenumeration i Stripe
 * speglas den (synk), annars ny provperiod now + 30 d.
 */
export function revokeExemptPlan(
  liveSubscriptionId: string | null,
  now: Date,
): { action: "sync"; subscriptionId: string } | { action: "trial"; trialEndsAt: Date } {
  if (liveSubscriptionId) return { action: "sync", subscriptionId: liveSubscriptionId };
  return { action: "trial", trialEndsAt: new Date(now.getTime() + REVOKE_TRIAL_DAYS * DAY_MS) };
}

/** Provperioden kan ändras av admin bara för konton i provperiod eller låsta för att den tagit slut. */
export function canChangeTrial(row: Pick<BillingRow, "status"> | null, state: BillingState): boolean {
  if (row && row.status !== "trialing") return false;
  return state.kind === "trial" || state.kind === "free" || (state.kind === "locked" && state.reason === "trial_ended");
}

/** Max hur långt fram admin får sätta en provperiod. */
export const MAX_TRIAL_DAYS_AHEAD = 365;

const STOCKHOLM_DATE = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Stockholm",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** UTC-tidpunkten då ett Stockholm-datum ("YYYY-MM-DD") tar slut (= nästa dags midnatt i Stockholm). */
export function endOfStockholmDay(day: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  // Nästa dag 00:00 i Stockholm: prova +1 och +2 timmars offset (CET/CEST).
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  const nextDay = next.toISOString().slice(0, 10);
  for (const offset of [1, 2]) {
    const candidate = new Date(next.getTime() - offset * 60 * 60 * 1000);
    if (STOCKHOLM_DATE.format(candidate) === nextDay && STOCKHOLM_DATE.format(new Date(candidate.getTime() - 1)) !== nextDay) {
      return candidate;
    }
  }
  return new Date(next.getTime() - 60 * 60 * 1000);
}

/**
 * Validerar adminens slutdatum för provperioden: "YYYY-MM-DD", provperioden
 * gäller hela den dagen (svensk tid), måste ligga i framtiden och högst 365
 * dagar fram.
 */
export function validateTrialEnd(
  input: string,
  now: Date,
): { ok: true; trialEndsAt: Date } | { ok: false; error: "trial-date-invalid" | "trial-date-past" | "trial-date-too-far" } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input)) return { ok: false, error: "trial-date-invalid" };
  const [y, m, d] = input.split("-").map(Number);
  const probe = new Date(Date.UTC(y, m - 1, d));
  if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m - 1 || probe.getUTCDate() !== d) {
    return { ok: false, error: "trial-date-invalid" };
  }
  const trialEndsAt = endOfStockholmDay(input);
  if (trialEndsAt.getTime() <= now.getTime()) return { ok: false, error: "trial-date-past" };
  const lastAllowedDay = STOCKHOLM_DATE.format(new Date(now.getTime() + MAX_TRIAL_DAYS_AHEAD * DAY_MS));
  if (input > lastAllowedDay) return { ok: false, error: "trial-date-too-far" };
  return { ok: true, trialEndsAt };
}
