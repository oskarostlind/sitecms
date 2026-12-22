import type Stripe from "stripe";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts, stripeEvents, users } from "@/lib/db/schema";
import { logActivity } from "@/lib/audit";
import { sendMail } from "@/lib/mail";
import { paymentFailedEmail } from "@/lib/emails";
import { appUrl } from "@/lib/app-url";
import { formatDate } from "@/lib/format";
import { translator, type T, type UiLang, isUiLang } from "@/lib/ui-lang";
import { getPlan, formatKr } from "./plans";
import { getStripe } from "./stripe";
import { countPayerSites, ensureBillingAccount } from "./access";
import {
  billingTransitions,
  exemptSnapshotUpdate,
  pickDuplicateSubscriptions,
  shouldApplySnapshot,
  snapshotFromSubscription,
  type BillingAuditAction,
  type SubscriptionSnapshot,
} from "./rules";

/**
 * Speglar Stripe → billing_accounts. Sanningen är alltid prenumerationsobjektet
 * hämtat från Stripe (aldrig eventets kopia, som kan vara gammal eller komma i
 * fel ordning), så samma event kan behandlas hur många gånger som helst.
 */

/** Eventtyper som webhooken hanterar. Övriga kvitteras utan åtgärd. */
export const HANDLED_EVENT_TYPES = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
  "invoice.paid",
] as const;

/**
 * Tar ett id i stripe_events atomiskt (INSERT … ON CONFLICT DO NOTHING
 * RETURNING). true = vi var först; false = redan taget. Används både för
 * Stripe-event och för egna engångsmarkörer (t.ex. "audit:subscribed:<sub>").
 */
export async function claimOnce(id: string, type: string): Promise<boolean> {
  const rows = await db
    .insert(stripeEvents)
    .values({ id, type })
    .onConflictDoNothing({ target: stripeEvents.id })
    .returning({ id: stripeEvents.id });
  return rows.length > 0;
}

/** Släpper ett taget id (eventet misslyckades — Stripe ska kunna försöka igen). */
export async function releaseClaim(id: string): Promise<void> {
  await db.delete(stripeEvents).where(eq(stripeEvents.id, id));
}

/** Bara id:t ur eventets objekt — inga andra fält läses ur payloaden. */
function objectIdOf(event: Stripe.Event): string | undefined {
  const id = (event.data?.object as { id?: unknown } | undefined)?.id;
  return typeof id === "string" && id ? id : undefined;
}

function idOf(value: string | { id: string } | null | undefined): string | null {
  if (!value) return null;
  return typeof value === "string" ? value : value.id;
}

/** `lang` = valet på kontot; styr mejlet och loggraderna (ingen agerande användare i webhooken). */
async function userExists(userId: string): Promise<{ email: string; name: string; lang: UiLang } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const [row] = await db
    .select({ email: users.email, name: users.name, uiLang: users.uiLang })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row ? { email: row.email, name: row.name, lang: isUiLang(row.uiLang) ? row.uiLang : "sv" } : null;
}

/** Vem prenumerationen tillhör: vår egen koppling först, sedan metadata/ledtråd. */
async function resolveUserId(snap: SubscriptionSnapshot, hintUserId: string | null): Promise<string | null> {
  const [bySub] = await db
    .select({ userId: billingAccounts.userId })
    .from(billingAccounts)
    .where(eq(billingAccounts.stripeSubscriptionId, snap.subscriptionId))
    .limit(1);
  if (bySub) return bySub.userId;

  const [byCustomer] = await db
    .select({ userId: billingAccounts.userId })
    .from(billingAccounts)
    .where(eq(billingAccounts.stripeCustomerId, snap.customerId))
    .limit(1);
  if (byCustomer) return byCustomer.userId;

  for (const candidate of [snap.metadataUserId, hintUserId]) {
    if (candidate && (await userExists(candidate))) return candidate;
  }
  return null;
}

function planLabel(plan: string | null, interval: string | null, t: T): string {
  const p = getPlan(plan);
  if (!p) return t("okänd plan", "unknown plan");
  return interval === "year"
    ? t(`${p.name} (årsvis, ${formatKr(p.yearly)}/år)`, `${p.name} (annual, ${formatKr(p.yearly, "en")}/year)`)
    : t(`${p.name} (${formatKr(p.monthly)}/mån)`, `${p.name} (${formatKr(p.monthly, "en")}/month)`);
}

export type SyncResult =
  | { ok: true; userId: string; applied: boolean; customerId: string; live: boolean }
  | { ok: false; reason: string };

/** Hämtar prenumerationen från Stripe och speglar den till kontots rad. */
export async function syncSubscription(subscriptionId: string, hintUserId: string | null = null): Promise<SyncResult> {
  const sub = await getStripe().subscriptions.retrieve(subscriptionId);
  const snap = snapshotFromSubscription(sub);

  const userId = await resolveUserId(snap, hintUserId);
  if (!userId) {
    // Bara för serverloggen. ui-lang-ok
    return { ok: false, reason: `ingen användare för prenumeration ${snap.subscriptionId}` };
  }
  const base = { ok: true as const, userId, customerId: snap.customerId, live: snap.status !== "canceled" };

  const prev = await ensureBillingAccount(userId);
  if (!shouldApplySnapshot(prev, snap)) {
    return { ...base, applied: false };
  }
  if (prev.status === "exempt") {
    // Gratis åtkomst (admin eller beviljad av admin) överlever ALLTID synken:
    // plan, period och prenumerations-id sparas, men aldrig status
    // (exemptSnapshotUpdate). Ingenting får låsas för det kontot.
    const update = exemptSnapshotUpdate(prev, snap);
    await db
      .update(billingAccounts)
      .set({ stripeCustomerId: prev.stripeCustomerId ?? snap.customerId, ...(update ?? {}), updatedAt: new Date() })
      .where(and(eq(billingAccounts.userId, userId), eq(billingAccounts.status, "exempt")));
    return { ...base, applied: false };
  }

  // Okänt pris (lookup_key saknas): behåll tidigare plan i stället för att tappa den.
  const plan = snap.plan ?? prev.plan;
  const interval = snap.plan ? snap.interval : prev.interval;

  await db
    .update(billingAccounts)
    .set({
      status: snap.status,
      plan,
      interval,
      stripeCustomerId: snap.customerId,
      stripeSubscriptionId: snap.subscriptionId,
      currentPeriodEnd: snap.currentPeriodEnd,
      cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
      ...(snap.status === "active" ? { paymentFailedMailSentAt: null } : {}),
      updatedAt: new Date(),
    })
    // Villkoret skyddar mot att admin gjort kontot gratis mellan läsning och skrivning.
    .where(and(eq(billingAccounts.userId, userId), ne(billingAccounts.status, "exempt")));

  // "Startade abonnemanget" loggas högst en gång per prenumeration: markören
  // tas atomiskt i databasen, oavsett hur många event eller samtidiga leveranser.
  const transitions: BillingAuditAction[] = billingTransitions(prev, {
    status: snap.status,
    plan,
    interval,
    cancelAtPeriodEnd: snap.cancelAtPeriodEnd,
  }).filter((a) => a !== "billing.subscribed");
  if (snap.status === "active" && (await claimOnce(`audit:subscribed:${snap.subscriptionId}`, "audit.billing.subscribed"))) {
    transitions.unshift("billing.subscribed");
  }
  if (transitions.length > 0) {
    const user = await userExists(userId);
    const t = translator(user?.lang);
    for (const action of transitions) {
      let detail: string;
      if (action === "billing.subscribed") detail = t(`Startade abonnemanget ${planLabel(plan, interval, t)}`, `Started the ${planLabel(plan, interval, t)} subscription`);
      else if (action === "billing.plan_changed")
        detail = t(
          `Bytte abonnemang från ${planLabel(prev.plan, prev.interval, t)} till ${planLabel(plan, interval, t)}`,
          `Changed subscription from ${planLabel(prev.plan, prev.interval, t)} to ${planLabel(plan, interval, t)}`,
        );
      else if (snap.status === "canceled") detail = t("Abonnemanget avslutades", "The subscription ended");
      else
        detail = snap.currentPeriodEnd
          ? t(
              `Sade upp abonnemanget – det gäller till ${snap.currentPeriodEnd.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" })}`,
              `Cancelled the subscription – it runs until ${formatDate(snap.currentPeriodEnd, "en")}`,
            )
          : t("Sade upp abonnemanget", "Cancelled the subscription");
      await logActivity({ userId, userEmail: user?.email ?? "stripe", siteId: null, action, detail });
    }
  }

  return { ...base, applied: true };
}

/**
 * Flera levande prenumerationer på samma kund (t.ex. två flikar i kassan):
 * behåll den äldsta (pickDuplicateSubscriptions), avsluta resten direkt
 * (utan proration) och återbetala deras senaste betalda faktura i sin helhet. Läser alltid
 * kundens alla prenumerationer från Stripe, så resultatet blir detsamma
 * oavsett i vilken ordning eventen kommer. Stripe-anropen har
 * idempotensnycklar och audit-raden tas med en engångsmarkör.
 */
export async function reconcileDuplicates(customerId: string, userId: string): Promise<void> {
  const stripe = getStripe();
  const subs: { id: string; status: string; created: number }[] = [];
  for await (const sub of stripe.subscriptions.list({ customer: customerId, status: "all", limit: 100 })) {
    subs.push({ id: sub.id, status: sub.status, created: sub.created });
  }
  const { keep, cancel } = pickDuplicateSubscriptions(subs);
  if (!keep || cancel.length === 0) return;

  const user = await userExists(userId);
  for (const subId of cancel) {
    const canceled = await stripe.subscriptions.cancel(
      subId,
      // Ingen proration: hela senaste fakturan återbetalas i stället (annars
      // skulle kunden både få kredit på saldot och pengarna tillbaka).
      { prorate: false, invoice_now: false },
      { idempotencyKey: `sitecms-dup-cancel-${subId}` },
    );
    const refunded = await refundLatestInvoice(canceled.latest_invoice, subId);
    if (await claimOnce(`audit:duplicate_canceled:${subId}`, "audit.billing.duplicate_canceled")) {
      const t = translator(user?.lang);
      await logActivity({
        userId,
        userEmail: user?.email ?? "stripe",
        siteId: null,
        action: "billing.duplicate_canceled",
        detail: refunded
          ? t(
              "Avslutade ett dubblettabonnemang direkt och återbetalade det (det äldsta behålls)",
              "Ended a duplicate subscription immediately and refunded it (the oldest one is kept)",
            )
          : t("Avslutade ett dubblettabonnemang direkt (det äldsta behålls)", "Ended a duplicate subscription immediately (the oldest one is kept)"),
      });
    }
  }

  // Se till att kontots rad pekar på den som behålls.
  await syncSubscription(keep, userId);
}

/** Återbetalar en dubbletts senaste betalda faktura. Returnerar true om något återbetalades. */
async function refundLatestInvoice(latestInvoice: string | Stripe.Invoice | null, subId: string): Promise<boolean> {
  const invoiceId = idOf(latestInvoice);
  if (!invoiceId) return false;
  const stripe = getStripe();
  let refunded = false;
  for await (const payment of stripe.invoicePayments.list({ invoice: invoiceId, status: "paid", limit: 10 })) {
    const paymentIntent = idOf(payment.payment.payment_intent ?? null);
    if (!paymentIntent) continue;
    try {
      await stripe.refunds.create(
        { payment_intent: paymentIntent, reason: "duplicate", metadata: { app: "sitecms", subscription: subId } },
        { idempotencyKey: `sitecms-dup-refund-${paymentIntent}` },
      );
      refunded = true;
    } catch (err) {
      // Redan återbetald (t.ex. av en samtidig leverans) räknas inte som fel.
      const code = (err as { code?: string }).code;
      if (code !== "charge_already_refunded") throw err;
      refunded = true;
    }
  }
  return refunded;
}

/** Prenumerationen ett invoice-objekt hör till (API 2025-03-31.basil och senare: invoice.parent). */
function subscriptionIdFromInvoice(invoice: Stripe.Invoice): string | null {
  return idOf(invoice.parent?.subscription_details?.subscription ?? null);
}

/** Hämtar fakturan på nytt (eventets kopia kan ha en annan API-version) och returnerar dess prenumeration. */
async function subscriptionIdForInvoice(invoiceId: string | undefined): Promise<string | null> {
  if (!invoiceId) return null;
  const invoice = await getStripe().invoices.retrieve(invoiceId);
  return subscriptionIdFromInvoice(invoice);
}

async function handlePaymentFailed(invoiceId: string | undefined): Promise<void> {
  const subscriptionId = await subscriptionIdForInvoice(invoiceId);
  if (!subscriptionId) return;
  const result = await syncSubscription(subscriptionId);
  if (!result.ok) {
    console.warn(`stripe webhook: invoice.payment_failed — ${result.reason}`);
    return;
  }
  const user = await userExists(result.userId);

  const t = translator(user?.lang);
  await logActivity({
    userId: result.userId,
    userEmail: user?.email ?? "stripe",
    siteId: null,
    action: "billing.payment_failed",
    detail: t("Betalningen för abonnemanget misslyckades", "The subscription payment failed"),
  });

  if (!user || (await countPayerSites(result.userId)) === 0) return;

  // Ta "biljetten" atomiskt så att två samtidiga leveranser inte båda mejlar.
  const claimed = await db
    .update(billingAccounts)
    .set({ paymentFailedMailSentAt: new Date() })
    .where(and(eq(billingAccounts.userId, result.userId), isNull(billingAccounts.paymentFailedMailSentAt)))
    .returning({ userId: billingAccounts.userId });
  if (claimed.length === 0) return;

  const mail = paymentFailedEmail({ name: user.name, url: `${await appUrl()}/admin/abonnemang`, lang: user.lang });
  const sent = await sendMail({ to: user.email, ...mail });
  if (!sent.ok) {
    console.error(`stripe webhook: mejl om misslyckad betalning kunde inte skickas: ${sent.error}`);
    await db
      .update(billingAccounts)
      .set({ paymentFailedMailSentAt: null })
      .where(eq(billingAccounts.userId, result.userId));
  }
}

async function handleCheckoutCompleted(sessionId: string | undefined): Promise<void> {
  if (!sessionId) return;
  const session = await getStripe().checkout.sessions.retrieve(sessionId);
  if (session.mode !== "subscription") return;
  const subscriptionId = idOf(session.subscription);
  if (!subscriptionId) return;
  const hintUserId = session.client_reference_id ?? session.metadata?.userId ?? null;

  // Kunden skapas av oss före kassan, men skulle raden sakna kund-id: koppla nu.
  const customerId = idOf(session.customer);
  if (hintUserId && customerId && (await userExists(hintUserId))) {
    const row = await ensureBillingAccount(hintUserId);
    if (!row.stripeCustomerId) {
      await db
        .update(billingAccounts)
        .set({ stripeCustomerId: customerId, updatedAt: new Date() })
        .where(and(eq(billingAccounts.userId, hintUserId), isNull(billingAccounts.stripeCustomerId)));
    }
  }

  const result = await syncSubscription(subscriptionId, hintUserId);
  if (!result.ok) console.warn(`stripe webhook: checkout.session.completed — ${result.reason}`);
  else if (result.live) await reconcileDuplicates(result.customerId, result.userId);
}

/**
 * Behandlar ett verifierat event. Ur eventet läses bara typ och objektets
 * id — själva objektet hämtas alltid på nytt via API:t (SDK:ns pinnade
 * version), eftersom webhook-destinationens API-version kan skilja sig från
 * SDK:ns och eventets kopia kan vara gammal. Kastar vid fel (→ 500, Stripe försöker
 * igen); okända kopplingar loggas och kvitteras så att Stripe inte försöker
 * i tre dagar i onödan.
 */
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  const objectId = objectIdOf(event);
  switch (event.type) {
    case "checkout.session.completed":
      await handleCheckoutCompleted(objectId);
      return;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      if (!objectId) return;
      const result = await syncSubscription(objectId);
      if (!result.ok) console.warn(`stripe webhook: ${event.type} — ${result.reason}`);
      else if (result.live) await reconcileDuplicates(result.customerId, result.userId);
      return;
    }
    case "invoice.payment_failed":
      await handlePaymentFailed(objectId);
      return;
    case "invoice.paid": {
      const subscriptionId = await subscriptionIdForInvoice(objectId);
      if (!subscriptionId) return;
      const result = await syncSubscription(subscriptionId);
      if (!result.ok) console.warn(`stripe webhook: invoice.paid — ${result.reason}`);
      return;
    }
    default:
      return;
  }
}
