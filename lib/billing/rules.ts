/**
 * Betalningens regler som rena funktioner (inga DB- eller Stripe-anrop), så
 * att de kan testas utan databas: `npm run test:billing`.
 * Kontrakt: docs/BILLING.md. lib/billing/access.ts exporterar samma API.
 */
import {
  getPlan,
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
  | { kind: "exempt" }
  | { kind: "trial"; endsAt: Date; daysLeft: number }
  | {
      kind: "active";
      plan: PlanId;
      maxSites: number;
      periodEnd: Date | null;
      cancelAtPeriodEnd: boolean;
    }
  /** Betalningen misslyckades — INTE låst, bara banner. */
  | { kind: "past_due"; plan: PlanId; maxSites: number }
  | { kind: "locked"; reason: "trial_ended" | "canceled" };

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
 * (då gäller provperiod från users.created_at).
 *
 * - `active` gäller även med cancel_at_period_end tills Stripe säger `canceled`.
 * - `past_due` låser inte (Stripe försöker dra kortet igen i ~3 veckor).
 * - `canceled` låser — utom om provperioden fortfarande pågår (prenumererade
 *   under provperioden och avslutade direkt): då får kontot resten av den.
 */
export function resolveBillingState(row: BillingRow | null, userCreatedAt: Date, now: Date): BillingState {
  if (!row) {
    return trialOrLocked(defaultTrialEnd(userCreatedAt), now, "trial_ended");
  }

  switch (row.status) {
    case "exempt":
      return { kind: "exempt" };
    case "active": {
      const plan = planOrLargest(row.plan);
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
      return null;
    case "trial":
      return TRIAL_MAX_SITES;
    case "active":
    case "past_due":
      return state.maxSites;
    case "locked":
      return 0;
  }
}

/** Får kontot skapa en sajt till, givet hur många det redan är betalansvarigt för? */
export function canCreateSite(
  state: BillingState,
  ownedSiteCount: number,
): { ok: true } | { ok: false; reason: "locked" | "limit" } {
  if (state.kind === "locked") return { ok: false, reason: "locked" };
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

// ---------------------------------------------------------------------------
// Stripe → vår modell
// ---------------------------------------------------------------------------

/**
 * Stripe-prenumerationens status → vår.
 * `paused` (finns bara för Stripe-trials utan kort, som vi inte använder)
 * behandlas som past_due: banner men ingen låsning.
 */
export function mapStripeStatus(status: string): "active" | "past_due" | "canceled" {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
    case "incomplete":
    case "paused":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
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
  /** Månatligt återkommande intäkt i öre exkl. moms (årsplaner / 12), aktiva + past_due. */
  mrr: number;
};

export function billingStats(
  rows: readonly (BillingRow & { userCreatedAt: Date })[],
  now: Date,
): BillingStats {
  const stats: BillingStats = { trialing: 0, active: 0, pastDue: 0, locked: 0, mrr: 0 };
  for (const row of rows) {
    const state = resolveBillingState(row, row.userCreatedAt, now);
    if (state.kind === "trial") stats.trialing += 1;
    else if (state.kind === "locked") stats.locked += 1;
    else if (state.kind === "active" || state.kind === "past_due") {
      if (state.kind === "active") stats.active += 1;
      else stats.pastDue += 1;
      const plan = getPlan(state.plan);
      if (plan) {
        const monthlyKr = row.interval === "year" ? plan.yearly / 12 : plan.monthly;
        stats.mrr += Math.round(monthlyKr * 100);
      }
    }
  }
  return stats;
}
