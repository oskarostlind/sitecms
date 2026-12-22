/**
 * npm run test:billing — betalningens rena regler (docs/BILLING.md), utan databas och Stripe.
 */
import assert from "node:assert/strict";
import {
  billingStats,
  billingTransitions,
  canChangeTrial,
  canCreateSite,
  choosePayer,
  daysLeft,
  defaultTrialEnd,
  endOfStockholmDay,
  exemptSnapshotUpdate,
  hasLiveSubscriptionRow,
  hobbyOrLocked,
  MAX_TRIAL_DAYS_AHEAD,
  revokeExemptPlan,
  validateTrialEnd,
  mapStripeStatus,
  maxSitesFor,
  hasLiveSubscription,
  pickDuplicateSubscriptions,
  resolveBillingState,
  siteBillingState,
  shouldApplySnapshot,
  snapshotFromSubscription,
  trialMailDue,
  type BillingRow,
  type SubscriptionLike,
} from "../lib/billing/rules";
import { PLANS, TRIAL_MAX_SITES, planByLookupKey } from "../lib/billing/plans";
import Stripe from "stripe";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const DAY = 24 * 60 * 60 * 1000;
const now = new Date("2026-12-01T12:00:00Z");
const created = new Date("2026-11-20T12:00:00Z");

function row(partial: Partial<BillingRow>): BillingRow {
  return {
    status: "trialing",
    plan: null,
    interval: null,
    trialEndsAt: new Date(now.getTime() + 10 * DAY),
    currentPeriodEnd: null,
    cancelAtPeriodEnd: false,
    stripeSubscriptionId: null,
    ...partial,
  };
}

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
}

console.log("Hobby");
test("en sajt och ensam → gratis, även efter avslutat abonnemang och utan sajt", () => {
  for (const reason of ["trial_ended", "canceled"] as const) {
    for (const n of [0, 1]) assert.deepEqual(hobbyOrLocked({ kind: "locked", reason }, n, 0), { kind: "free", maxSites: 1 });
  }
});
test("fler sajter eller en medlem till → fortsatt låst", () => {
  assert.equal(hobbyOrLocked({ kind: "locked", reason: "trial_ended" }, 2, 0).kind, "locked");
  assert.equal(hobbyOrLocked({ kind: "locked", reason: "trial_ended" }, 1, 1).kind, "locked");
});
test("over_limit, provperiod och aktivt abonnemang påverkas inte", () => {
  const over = { kind: "locked", reason: "over_limit", plan: "solo", maxSites: 1, siteCount: 1 } as const;
  assert.deepEqual(hobbyOrLocked(over, 1, 0), over);
  assert.equal(hobbyOrLocked({ kind: "trial", endsAt: now, daysLeft: 1 }, 1, 0).kind, "trial");
});
test("Hobby: en sajt får skapas, inte två, och det är inget levande abonnemang", () => {
  const free = { kind: "free", maxSites: 1 } as const;
  assert.deepEqual(canCreateSite(free, 0), { ok: true });
  assert.deepEqual(canCreateSite(free, 1), { ok: false, reason: "limit" });
  assert.equal(hasLiveSubscription(free), false);
  assert.equal(canChangeTrial({ status: "trialing" }, free), true);
});

console.log("resolveBillingState");
test("utan rad: provperiod från users.created_at + 30 d", () => {
  const s = resolveBillingState(null, created, now);
  assert.equal(s.kind, "trial");
  if (s.kind === "trial") {
    assert.equal(s.endsAt.toISOString(), defaultTrialEnd(created).toISOString());
    assert.equal(s.daysLeft, 19);
  }
});
test("utan rad, gammalt konto: låst trial_ended", () => {
  assert.deepEqual(resolveBillingState(null, new Date(now.getTime() - 31 * DAY), now), { kind: "locked", reason: "trial_ended" });
});
test("trialing före slut → trial, dagar avrundas uppåt", () => {
  const s = resolveBillingState(row({ trialEndsAt: new Date(now.getTime() + 1.2 * DAY) }), created, now);
  assert.equal(s.kind, "trial");
  if (s.kind === "trial") assert.equal(s.daysLeft, 2);
});
test("trialing exakt vid slut → låst", () => {
  assert.deepEqual(resolveBillingState(row({ trialEndsAt: now }), created, now), { kind: "locked", reason: "trial_ended" });
});
test("exempt", () => {
  assert.deepEqual(resolveBillingState(row({ status: "exempt", trialEndsAt: new Date(0) }), created, now), { kind: "exempt", maxSites: TRIAL_MAX_SITES });
});
test("active med plan och uppsägning vid periodens slut är fortfarande aktiv", () => {
  const periodEnd = new Date(now.getTime() + 5 * DAY);
  const s = resolveBillingState(
    row({ status: "active", plan: "studio", currentPeriodEnd: periodEnd, cancelAtPeriodEnd: true, trialEndsAt: new Date(0) }),
    created,
    now,
  );
  assert.deepEqual(s, { kind: "active", plan: "studio", maxSites: 5, periodEnd, cancelAtPeriodEnd: true });
});
test("active med okänd plan → största planen (låser aldrig)", () => {
  const s = resolveBillingState(row({ status: "active", plan: null }), created, now);
  assert.equal(s.kind, "active");
  if (s.kind === "active") assert.equal(s.maxSites, 20);
});
test("past_due låser inte", () => {
  assert.deepEqual(resolveBillingState(row({ status: "past_due", plan: "solo", trialEndsAt: new Date(0) }), created, now), {
    kind: "past_due",
    plan: "solo",
    maxSites: 1,
  });
});
test("canceled efter provperioden → låst canceled", () => {
  assert.deepEqual(resolveBillingState(row({ status: "canceled", trialEndsAt: new Date(0) }), created, now), {
    kind: "locked",
    reason: "canceled",
  });
});
test("canceled under provperioden → resten av provperioden", () => {
  assert.equal(resolveBillingState(row({ status: "canceled" }), created, now).kind, "trial");
});
test("daysLeft aldrig negativ", () => {
  assert.equal(daysLeft(new Date(now.getTime() - DAY), now), 0);
});

console.log("over_limit (nedgradering förbi sajtgränsen)");
test("aktivt Solo med 3 sajter → låst over_limit med plan och max kvar", () => {
  const s = resolveBillingState(row({ status: "active", plan: "solo", trialEndsAt: new Date(0) }), created, now, 3);
  assert.deepEqual(s, { kind: "locked", reason: "over_limit", plan: "solo", maxSites: 1, siteCount: 3 });
  assert.equal(hasLiveSubscription(s), true);
  assert.equal(maxSitesFor(s), 1);
  assert.deepEqual(canCreateSite(s, 3), { ok: false, reason: "limit" });
});
test("exakt på gränsen → aktivt; ta bort sajter → upplåst igen", () => {
  const r = row({ status: "active", plan: "studio", trialEndsAt: new Date(0) });
  assert.equal(resolveBillingState(r, created, now, 6).kind, "locked");
  assert.equal(resolveBillingState(r, created, now, 5).kind, "active");
});
test("past_due över gränsen → också låst over_limit", () => {
  const s = resolveBillingState(row({ status: "past_due", plan: "solo" }), created, now, 2);
  assert.equal(s.kind === "locked" && s.reason, "over_limit");
});
test("provperiod och exempt påverkas inte av antal (inom 20)", () => {
  assert.equal(resolveBillingState(row({}), created, now, 20).kind, "trial");
  assert.equal(resolveBillingState(row({ status: "exempt" }), created, now, 99).kind, "exempt");
});

console.log("provperiod per sajt (ägarbyte förlänger inte)");
test("ny ägare med längre provperiod: sajtens datum gäller", () => {
  const payer = resolveBillingState(row({ trialEndsAt: new Date(now.getTime() + 25 * DAY) }), created, now);
  const siteDate = new Date(now.getTime() + 3 * DAY);
  const s = siteBillingState(payer, siteDate, now);
  assert.equal(s.kind, "trial");
  if (s.kind === "trial") {
    assert.equal(s.endsAt.toISOString(), siteDate.toISOString());
    assert.equal(s.daysLeft, 3);
  }
});
test("sajtens datum passerat men ägaren har provperiod kvar → låst", () => {
  const payer = resolveBillingState(row({ trialEndsAt: new Date(now.getTime() + 25 * DAY) }), created, now);
  assert.deepEqual(siteBillingState(payer, new Date(now.getTime() - DAY), now), { kind: "locked", reason: "trial_ended" });
});
test("betalande ägare: sajtens datum spelar ingen roll", () => {
  const payer = resolveBillingState(row({ status: "active", plan: "byra" }), created, now, 1);
  assert.equal(siteBillingState(payer, new Date(0), now).kind, "active");
});
test("utan datum på sajten: ägarens tillstånd", () => {
  const payer = resolveBillingState(row({}), created, now);
  assert.deepEqual(siteBillingState(payer, null, now), payer);
});

console.log("dubbla prenumerationer");
test("äldst skapad behålls, oavsett ordning; avslutade räknas inte", () => {
  const subs = [
    { id: "sub_b", status: "active", created: 200 },
    { id: "sub_a", status: "active", created: 100 },
    { id: "sub_old", status: "canceled", created: 50 },
    { id: "sub_c", status: "past_due", created: 300 },
  ];
  assert.deepEqual(pickDuplicateSubscriptions(subs), { keep: "sub_a", cancel: ["sub_b", "sub_c"] });
  assert.deepEqual(pickDuplicateSubscriptions([...subs].reverse()), { keep: "sub_a", cancel: ["sub_b", "sub_c"] });
});
test("samma created → id avgör; en enda → inget avslutas", () => {
  assert.deepEqual(
    pickDuplicateSubscriptions([
      { id: "sub_2", status: "active", created: 1 },
      { id: "sub_1", status: "active", created: 1 },
    ]),
    { keep: "sub_1", cancel: ["sub_2"] },
  );
  assert.deepEqual(pickDuplicateSubscriptions([{ id: "sub_1", status: "active", created: 1 }]), { keep: "sub_1", cancel: [] });
  assert.deepEqual(pickDuplicateSubscriptions([]), { keep: null, cancel: [] });
});

console.log("canCreateSite");
test("låst → locked", () => {
  assert.deepEqual(canCreateSite({ kind: "locked", reason: "canceled" }, 0), { ok: false, reason: "locked" });
});
test("provperiod: upp till 20 sajter", () => {
  const trial = { kind: "trial" as const, endsAt: now, daysLeft: 3 };
  assert.equal(maxSitesFor(trial), TRIAL_MAX_SITES);
  assert.deepEqual(canCreateSite(trial, 19), { ok: true });
  assert.deepEqual(canCreateSite(trial, 20), { ok: false, reason: "limit" });
});
test("Solo: en sajt", () => {
  const solo = { kind: "active" as const, plan: "solo" as const, maxSites: 1, periodEnd: null, cancelAtPeriodEnd: false };
  assert.deepEqual(canCreateSite(solo, 0), { ok: true });
  assert.deepEqual(canCreateSite(solo, 1), { ok: false, reason: "limit" });
});
test("past_due får skapa inom planen", () => {
  assert.deepEqual(canCreateSite({ kind: "past_due", plan: "studio", maxSites: 5 }, 4), { ok: true });
});
test("exempt (admin, utan maxSites): obegränsat", () => {
  assert.deepEqual(canCreateSite({ kind: "exempt" }, 500), { ok: true });
});
test("gratis konto (exempt från admin): upp till TRIAL_MAX_SITES, sedan limit", () => {
  const free = resolveBillingState(row({ status: "exempt" }), created, now, 3);
  assert.equal(maxSitesFor(free), TRIAL_MAX_SITES);
  assert.deepEqual(canCreateSite(free, TRIAL_MAX_SITES - 1), { ok: true });
  assert.deepEqual(canCreateSite(free, TRIAL_MAX_SITES), { ok: false, reason: "limit" });
});

console.log("choosePayer");
const t = (d: number) => new Date(Date.UTC(2026, 0, d));
test("skaparen om hen är owner", () => {
  assert.equal(
    choosePayer("b", [
      { userId: "a", role: "customer", membershipCreatedAt: t(1) },
      { userId: "b", role: "customer", membershipCreatedAt: t(2) },
    ]),
    "b",
  );
});
test("skaparen inte längre owner → äldsta owner", () => {
  assert.equal(
    choosePayer("x", [
      { userId: "c", role: "customer", membershipCreatedAt: t(3) },
      { userId: "a", role: "customer", membershipCreatedAt: t(1) },
    ]),
    "a",
  );
});
test("ingen skapare (seedad) → äldsta owner", () => {
  assert.equal(choosePayer(null, [{ userId: "a", role: "customer", membershipCreatedAt: t(1) }]), "a");
});
test("inga owners → exempt (null)", () => {
  assert.equal(choosePayer("a", []), null);
});
test("betalansvarig är admin → exempt (null)", () => {
  assert.equal(
    choosePayer("admin", [
      { userId: "admin", role: "admin", membershipCreatedAt: t(5) },
      { userId: "a", role: "customer", membershipCreatedAt: t(1) },
    ]),
    null,
  );
});

console.log("Stripe → vår status");
test("statusmappning enligt kontraktet", () => {
  assert.equal(mapStripeStatus("active"), "active");
  assert.equal(mapStripeStatus("trialing"), "active");
  assert.equal(mapStripeStatus("past_due"), "past_due");
  assert.equal(mapStripeStatus("unpaid"), "canceled");
  assert.equal(mapStripeStatus("incomplete"), "past_due");
  assert.equal(mapStripeStatus("canceled"), "canceled");
  assert.equal(mapStripeStatus("incomplete_expired"), "canceled");
  assert.equal(mapStripeStatus("paused"), "canceled");
  assert.equal(mapStripeStatus("something_new"), "past_due");
});

function sub(partial: Partial<SubscriptionLike> = {}): SubscriptionLike {
  return {
    id: "sub_1",
    status: "active",
    customer: "cus_1",
    cancel_at_period_end: false,
    cancel_at: null,
    metadata: { userId: "00000000-0000-0000-0000-000000000001" },
    items: {
      data: [{ current_period_end: 1_800_000_000, price: { lookup_key: "sitecms_studio_year", recurring: { interval: "year" } } }],
    },
    ...partial,
  };
}
test("snapshot: plan via lookup_key, current_period_end från posterna", () => {
  const s = snapshotFromSubscription(sub());
  assert.equal(s.plan, "studio");
  assert.equal(s.interval, "year");
  assert.equal(s.status, "active");
  assert.equal(s.customerId, "cus_1");
  assert.equal(s.currentPeriodEnd?.getTime(), 1_800_000_000_000);
  assert.equal(s.cancelAtPeriodEnd, false);
  assert.equal(s.metadataUserId, "00000000-0000-0000-0000-000000000001");
});
test("snapshot: cancel_at räknas som uppsagd, expanderad kund, okänt pris", () => {
  const s = snapshotFromSubscription(
    sub({
      customer: { id: "cus_2" },
      cancel_at: 1_800_000_000,
      items: { data: [{ current_period_end: 1, price: { lookup_key: "annat", recurring: { interval: "month" } } }] },
    }),
  );
  assert.equal(s.cancelAtPeriodEnd, true);
  assert.equal(s.customerId, "cus_2");
  assert.equal(s.plan, null);
});
test("alla lookup_keys i plans.ts går att slå upp", () => {
  for (const p of PLANS) {
    assert.equal(planByLookupKey(p.lookupKeys.month)?.plan.id, p.id);
    assert.equal(planByLookupKey(p.lookupKeys.year)?.interval, "year");
  }
});
test("gammal avslutad prenumeration skriver inte över en levande", () => {
  assert.equal(shouldApplySnapshot({ status: "active", stripeSubscriptionId: "sub_new" }, { subscriptionId: "sub_old", status: "canceled" }), false);
  assert.equal(shouldApplySnapshot({ status: "active", stripeSubscriptionId: "sub_1" }, { subscriptionId: "sub_1", status: "canceled" }), true);
  assert.equal(shouldApplySnapshot({ status: "canceled", stripeSubscriptionId: "sub_old" }, { subscriptionId: "sub_new", status: "active" }), true);
  assert.equal(shouldApplySnapshot(null, { subscriptionId: "sub_1", status: "active" }), true);
});
test("audit-övergångar", () => {
  const trial = { status: "trialing" as const, plan: null, interval: null, cancelAtPeriodEnd: false };
  const studio = { status: "active" as const, plan: "studio" as const, interval: "month" as const, cancelAtPeriodEnd: false };
  assert.deepEqual(billingTransitions(trial, studio), ["billing.subscribed"]);
  assert.deepEqual(billingTransitions(studio, { ...studio, plan: "byra" }), ["billing.plan_changed"]);
  assert.deepEqual(billingTransitions(studio, { ...studio, cancelAtPeriodEnd: true }), ["billing.canceled"]);
  assert.deepEqual(billingTransitions({ ...studio, cancelAtPeriodEnd: true }, { ...studio, cancelAtPeriodEnd: true }), []);
  assert.deepEqual(billingTransitions(studio, { ...studio, status: "canceled" }), ["billing.canceled"]);
  assert.deepEqual(billingTransitions(studio, studio), []); // samma event två gånger → inget nytt
});

console.log("provperiodsmejl");
test("påminnelse ≤ 5 dagar kvar, en gång", () => {
  const base = { status: "trialing" as const, trialReminderSentAt: null, trialEndedMailSentAt: null };
  assert.equal(trialMailDue({ ...base, trialEndsAt: new Date(now.getTime() + 6 * DAY) }, now), null);
  assert.equal(trialMailDue({ ...base, trialEndsAt: new Date(now.getTime() + 5 * DAY) }, now), "reminder");
  assert.equal(trialMailDue({ ...base, trialEndsAt: new Date(now.getTime() + DAY), trialReminderSentAt: now }, now), null);
});
test("slutmejl dagen den tar slut, en gång, inte för gamla", () => {
  const base = { status: "trialing" as const, trialReminderSentAt: now, trialEndedMailSentAt: null };
  assert.equal(trialMailDue({ ...base, trialEndsAt: now }, now), "ended");
  assert.equal(trialMailDue({ ...base, trialEndsAt: now, trialEndedMailSentAt: now }, now), null);
  assert.equal(trialMailDue({ ...base, trialEndsAt: new Date(now.getTime() - 30 * DAY) }, now), null);
  assert.equal(trialMailDue({ ...base, status: "active", trialEndsAt: now } as never, now), null);
});

console.log("billingStats");
test("räknar per status och MRR i öre", () => {
  const stats = billingStats(
    [
      { ...row({}), userCreatedAt: created },
      { ...row({ status: "active", plan: "studio", interval: "month" }), userCreatedAt: created },
      { ...row({ status: "active", plan: "byra", interval: "year" }), userCreatedAt: created },
      { ...row({ status: "past_due", plan: "solo", interval: "month" }), userCreatedAt: created },
      { ...row({ status: "canceled", trialEndsAt: new Date(0) }), userCreatedAt: created, siteCount: 2 },
      // en sajt och ensam → Hobby, men en medlem till → låst
      { ...row({ status: "canceled", trialEndsAt: new Date(0) }), userCreatedAt: created, siteCount: 1 },
      { ...row({ trialEndsAt: new Date(0) }), userCreatedAt: created, siteCount: 1, otherMembers: 1 },
      // over_limit: låst men betalar fortfarande → räknas i MRR
      { ...row({ status: "active", plan: "solo", interval: "month" }), userCreatedAt: created, siteCount: 2 },
    ],
    now,
  );
  assert.deepEqual(stats, {
    trialing: 1,
    active: 2,
    pastDue: 1,
    locked: 3,
    mrr: 49900 + Math.round((14900 * 100) / 12) + 14900 + 14900,
    exempt: 0,
    free: 1,
  });
});
test("exempt räknas separat — inte i trialing, locked eller mrr", () => {
  const stats = billingStats(
    [
      { ...row({ status: "exempt", trialEndsAt: new Date(0) }), userCreatedAt: created },
      // gratis konto med kvarglömd betalplan: ingen MRR
      { ...row({ status: "exempt", plan: "byra", interval: "month", stripeSubscriptionId: "sub_1" }), userCreatedAt: created, siteCount: 99 },
      { ...row({}), userCreatedAt: created },
    ],
    now,
  );
  assert.deepEqual(stats, { trialing: 1, active: 0, pastDue: 0, locked: 0, mrr: 0, exempt: 2, free: 0 });
});

console.log("gratis åtkomst (exempt)");
const snap = (over: Partial<Parameters<typeof exemptSnapshotUpdate>[1]> = {}): Parameters<typeof exemptSnapshotUpdate>[1] => ({
  subscriptionId: "sub_1",
  status: "active",
  plan: "studio",
  interval: "month",
  currentPeriodEnd: new Date(now.getTime() + 20 * DAY),
  cancelAtPeriodEnd: false,
  ...over,
});
const prevRow = { plan: null, interval: null, stripeSubscriptionId: null } as Parameters<typeof exemptSnapshotUpdate>[0];
test("synken sparar plan och prenumerations-id men har aldrig status att skriva", () => {
  const u = exemptSnapshotUpdate(prevRow, snap());
  assert.ok(u);
  assert.equal(u.plan, "studio");
  assert.equal(u.stripeSubscriptionId, "sub_1");
  assert.ok(!("status" in u));
  for (const status of ["active", "past_due", "canceled"] as const) {
    const r = exemptSnapshotUpdate({ ...prevRow, stripeSubscriptionId: "sub_1" }, snap({ status }));
    assert.ok(!r || !("status" in r));
  }
});
test("exempt överlever synken i åtkomstlogiken: kontot förblir exempt oavsett prenumerationsstatus", () => {
  // Raden ändras aldrig till annat än exempt av synken → åtkomsten är oförändrad.
  for (const stripeStatus of ["active", "past_due", "canceled", "unpaid", "paused", "incomplete_expired"]) {
    const mapped = mapStripeStatus(stripeStatus);
    const u = exemptSnapshotUpdate(prevRow, snap({ status: mapped }));
    const after = { ...row({ status: "exempt", trialEndsAt: new Date(0) }), ...(u ?? {}) };
    assert.equal(after.status, "exempt");
    assert.equal(resolveBillingState(after, created, now, 3).kind, "exempt");
  }
});
test("avslutad prenumeration rensar id:t bara om det är den sparade", () => {
  const stored = { plan: "studio" as const, interval: "month" as const, stripeSubscriptionId: "sub_1" };
  const cleared = exemptSnapshotUpdate(stored, snap({ status: "canceled" }));
  assert.equal(cleared?.stripeSubscriptionId, null);
  assert.equal(cleared?.plan, "studio");
  assert.equal(exemptSnapshotUpdate(stored, snap({ status: "canceled", subscriptionId: "sub_old" })), null);
});
test("okänd plan i Stripe behåller sparad plan", () => {
  const u = exemptSnapshotUpdate({ plan: "solo", interval: "year", stripeSubscriptionId: "sub_1" }, snap({ plan: null, interval: null }));
  assert.equal(u?.plan, "solo");
  assert.equal(u?.interval, "year");
});
test("levande prenumeration på en gratis rad: sparat id räknas som levande", () => {
  assert.equal(hasLiveSubscriptionRow({ status: "exempt", stripeSubscriptionId: "sub_1" }), true);
  assert.equal(hasLiveSubscriptionRow({ status: "exempt", stripeSubscriptionId: null }), false);
  assert.equal(hasLiveSubscriptionRow({ status: "active", stripeSubscriptionId: "sub_1" }), true);
  assert.equal(hasLiveSubscriptionRow({ status: "canceled", stripeSubscriptionId: "sub_1" }), false);
  assert.equal(hasLiveSubscriptionRow({ status: "trialing", stripeSubscriptionId: null }), false);
});
test("provperiodsmejl skickas aldrig till exempt", () => {
  const mailRow = { status: "exempt" as const, trialReminderSentAt: null, trialEndedMailSentAt: null };
  assert.equal(trialMailDue({ ...mailRow, trialEndsAt: new Date(now.getTime() + DAY) }, now), null);
  assert.equal(trialMailDue({ ...mailRow, trialEndsAt: new Date(now.getTime() - DAY) }, now), null);
});

console.log("ta bort gratis åtkomst (revoke-regeln)");
test("utan levande prenumeration: provperiod now + 30 dagar", () => {
  const r = revokeExemptPlan(null, now);
  assert.equal(r.action, "trial");
  if (r.action === "trial") assert.equal(r.trialEndsAt.toISOString(), new Date(now.getTime() + 30 * DAY).toISOString());
});
test("med levande prenumeration: synka från Stripe", () => {
  assert.deepEqual(revokeExemptPlan("sub_9", now), { action: "sync", subscriptionId: "sub_9" });
});

console.log("ändra provperiod (validering)");
const SE_NOW = new Date("2026-12-01T12:00:00Z"); // 13:00 i Stockholm, 2026-12-01
test("datumet gäller hela dagen i svensk tid (vinter = UTC+1)", () => {
  assert.equal(endOfStockholmDay("2026-12-15").toISOString(), "2026-12-15T23:00:00.000Z");
});
test("sommartid (UTC+2) och övergångsdagar", () => {
  assert.equal(endOfStockholmDay("2027-07-01").toISOString(), "2027-07-01T22:00:00.000Z");
  assert.equal(endOfStockholmDay("2027-03-27").toISOString(), "2027-03-27T23:00:00.000Z"); // dagen före sommartid
  assert.equal(endOfStockholmDay("2027-03-28").toISOString(), "2027-03-28T22:00:00.000Z"); // sommartid börjar
  assert.equal(endOfStockholmDay("2026-10-25").toISOString(), "2026-10-25T23:00:00.000Z"); // sista dagen med sommartid
});
test("giltigt framtida datum godkänns", () => {
  const v = validateTrialEnd("2026-12-31", SE_NOW);
  assert.equal(v.ok, true);
  if (v.ok) assert.equal(v.trialEndsAt.toISOString(), "2026-12-31T23:00:00.000Z");
});
test("idag godkänns tills dagen är slut, gårdagen aldrig", () => {
  assert.equal(validateTrialEnd("2026-12-01", SE_NOW).ok, true);
  assert.deepEqual(validateTrialEnd("2026-11-30", SE_NOW), { ok: false, error: "trial-date-past" });
  assert.deepEqual(validateTrialEnd("2026-12-01", new Date("2026-12-01T23:30:00Z")), { ok: false, error: "trial-date-past" });
});
test("max 365 dagar fram", () => {
  assert.equal(MAX_TRIAL_DAYS_AHEAD, 365);
  assert.equal(validateTrialEnd("2027-12-01", SE_NOW).ok, true); // exakt 365 dagar
  assert.deepEqual(validateTrialEnd("2027-12-02", SE_NOW), { ok: false, error: "trial-date-too-far" });
  assert.deepEqual(validateTrialEnd("2030-01-01", SE_NOW), { ok: false, error: "trial-date-too-far" });
});
test("ogiltiga format och datum avvisas", () => {
  for (const bad of ["", "idag", "2026-13-01", "2026-02-30", "2026-1-5", "01-12-2026", "2026-12-01T00:00", " 2026-12-31"]) {
    assert.deepEqual(validateTrialEnd(bad, SE_NOW), { ok: false, error: "trial-date-invalid" }, bad);
  }
});
test("bara konton i provperiod eller låsta för att den tagit slut får ändras", () => {
  const trial = resolveBillingState(row({}), created, now);
  const ended = resolveBillingState(row({ trialEndsAt: new Date(now.getTime() - DAY) }), created, now);
  assert.equal(canChangeTrial(row({}), trial), true);
  assert.equal(canChangeTrial(row({ trialEndsAt: new Date(now.getTime() - DAY) }), ended), true);
  assert.equal(canChangeTrial(null, resolveBillingState(null, created, now)), true);
  const active = row({ status: "active", plan: "solo", interval: "month" });
  assert.equal(canChangeTrial(active, resolveBillingState(active, created, now)), false);
  const exempt = row({ status: "exempt" });
  assert.equal(canChangeTrial(exempt, resolveBillingState(exempt, created, now)), false);
  const canceled = row({ status: "canceled", trialEndsAt: new Date(now.getTime() - DAY) });
  assert.equal(canChangeTrial(canceled, resolveBillingState(canceled, created, now)), false);
  const pastDue = row({ status: "past_due", plan: "solo", interval: "month" });
  assert.equal(canChangeTrial(pastDue, resolveBillingState(pastDue, created, now)), false);
  const over = row({ status: "active", plan: "solo", interval: "month" });
  assert.equal(canChangeTrial(over, resolveBillingState(over, created, now, 3)), false);
});

console.log("säkerhetsventil: att ta bort åtkomst/sajt blockeras aldrig av låsning");
function guardOf(file: string, fn: string): string {
  const src = readFileSync(join(process.cwd(), "lib/actions", file), "utf8");
  const start = src.indexOf(`export async function ${fn}(`);
  assert.ok(start >= 0, `${fn} saknas i ${file}`);
  const match = src.slice(start, start + 800).match(/await (require[A-Za-z]+)\(/);
  assert.ok(match, `ingen guard i ${fn}`);
  return match[1];
}
test("removeSite, removeMember, revokeInvite, deleteApiKey använder läs-guarden", () => {
  assert.equal(guardOf("sites.ts", "removeSite"), "requireSiteOwner");
  assert.equal(guardOf("sites.ts", "deleteApiKey"), "requireSiteOwner");
  assert.equal(guardOf("members.ts", "removeMember"), "requireSiteOwner");
  assert.equal(guardOf("members.ts", "revokeInvite"), "requireSiteOwner");
});
test("att lägga till/ändra är fortsatt stängt", () => {
  assert.equal(guardOf("sites.ts", "createApiKey"), "requireSiteOwnerWrite");
  assert.equal(guardOf("members.ts", "inviteMember"), "requireSiteOwnerWrite");
  assert.equal(guardOf("members.ts", "changeMemberRole"), "requireSiteOwnerWrite");
  assert.equal(guardOf("members.ts", "resendInvite"), "requireSiteOwnerWrite");
});

console.log("webhook-signatur (SDK, ingen nätverkstrafik)");
test("rå body verifieras; ändrad body eller fel hemlighet avvisas", () => {
  const stripe = new Stripe("sk_test_dummy", { apiVersion: Stripe.API_VERSION });
  const secret = "whsec_test_dummy";
  const payload = JSON.stringify({ id: "evt_1", object: "event", type: "invoice.paid", data: { object: { id: "in_1" } } });
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  assert.equal(stripe.webhooks.constructEvent(payload, header, secret).id, "evt_1");
  assert.throws(() => stripe.webhooks.constructEvent(payload.replace("in_1", "in_2"), header, secret));
  assert.throws(() => stripe.webhooks.constructEvent(payload, header, "whsec_other"));
});

console.log(`\nbilling: ${passed} tester ok`);
