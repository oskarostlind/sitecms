import { getBillingRow } from "./access";
import { getStripe, stripeConfigured } from "./stripe";

/** Stripe-statusar som fortfarande kan dra pengar. */
const CANCELABLE = new Set(["active", "trialing", "past_due", "unpaid", "paused", "incomplete"]);

/**
 * Avslutar kontots levande Stripe-prenumerationer direkt — anropas innan ett
 * konto raderas, så att ingen fortsätter debiteras för ett konto som inte
 * finns. Utan STRIPE_SECRET_KEY eller utan Stripe-kund: inget att göra.
 * Returnerar ok: false om något anrop misslyckas; då ska raderingen avbrytas.
 */
export async function cancelSubscriptionsForDeletion(userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!stripeConfigured()) return { ok: true };
  try {
    const row = await getBillingRow(userId);
    if (!row?.stripeCustomerId) return { ok: true };
    const stripe = getStripe();
    for await (const sub of stripe.subscriptions.list({ customer: row.stripeCustomerId, status: "all", limit: 100 })) {
      if (!CANCELABLE.has(sub.status)) continue;
      await stripe.subscriptions.cancel(sub.id, {}, { idempotencyKey: `sitecms-delete-${sub.id}` });
    }
    return { ok: true };
  } catch (err) {
    const e = err as { type?: string; message?: string };
    const error = `${e?.type ?? "Error"}: ${e?.message ?? String(err)}`;
    console.error(`cancelSubscriptionsForDeletion: ${error}`);
    return { ok: false, error };
  }
}
