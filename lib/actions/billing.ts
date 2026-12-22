"use server";

import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts } from "@/lib/db/schema";
import { requireUser } from "@/lib/guard";
import { logActivity } from "@/lib/audit";
import { appUrl } from "@/lib/app-url";
import { BILLING_INTERVALS, getPlan, type BillingInterval } from "@/lib/billing/plans";
import { countPayerSites, ensureBillingAccount, getBillingState, hasLiveSubscription } from "@/lib/billing/access";
import {
  automaticTaxEnabled,
  getStripe,
  priceIdForLookupKey,
  portalConfigurationId,
  billingEnforced,
} from "@/lib/billing/stripe";
import { getT } from "@/lib/ui-lang-server";

const PAGE = "/admin/abonnemang";

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function errorForLog(err: unknown): string {
  // Stripe-fel innehåller aldrig nyckeln, men skriv bara typ + meddelande.
  if (err && typeof err === "object" && "type" in err && "message" in err) {
    return `${String((err as { type: unknown }).type)}: ${String((err as { message: unknown }).message)}`;
  }
  return err instanceof Error ? err.message : String(err);
}

/** Kontots Stripe-kund — skapas första gången och återanvänds sedan. */
async function ensureStripeCustomer(user: { id: string; email: string; name: string }): Promise<string> {
  const row = await ensureBillingAccount(user.id);
  if (row.stripeCustomerId) return row.stripeCustomerId;

  const t = await getT();
  const customer = await getStripe().customers.create(
    {
      email: user.email,
      name: user.name || undefined,
      preferred_locales: [t("sv", "en-GB")],
      metadata: { userId: user.id },
    },
    // Två snabba klick ska inte ge två kunder.
    { idempotencyKey: `sitecms-customer-${user.id}` },
  );

  await db
    .update(billingAccounts)
    .set({ stripeCustomerId: customer.id, updatedAt: new Date() })
    .where(and(eq(billingAccounts.userId, user.id), isNull(billingAccounts.stripeCustomerId)));

  const fresh = await ensureBillingAccount(user.id);
  return fresh.stripeCustomerId ?? customer.id;
}

/**
 * Expirerar kundens öppna Checkout-sessioner, så att en gammal flik inte kan
 * slutföras efter den nya och ge två prenumerationer.
 */
async function expireOpenCheckoutSessions(customerId: string): Promise<void> {
  const stripe = getStripe();
  for await (const session of stripe.checkout.sessions.list({ customer: customerId, status: "open", limit: 100 })) {
    try {
      await stripe.checkout.sessions.expire(session.id);
    } catch (err) {
      // Kan redan ha slutförts eller gått ut under tiden — då finns inget att stänga.
      console.warn(`startCheckout: kunde inte expirera en öppen kassa: ${errorForLog(err)}`);
    }
  }
}

/**
 * "Välj plan" på abonnemangssidan → Stripe Checkout (mode subscription).
 * Ingen Stripe-trial: provperioden sköts i appen. Har kontot redan ett
 * levande abonnemang skickas det till portalen i stället (planbyte görs där),
 * så att ingen råkar få två prenumerationer.
 */
export async function startCheckout(formData: FormData): Promise<void> {
  const user = await requireUser();
  if (!billingEnforced()) redirect(`${PAGE}?error=not-enabled`);
  if (user.role === "admin") redirect(`${PAGE}?error=exempt`);

  const plan = getPlan(readString(formData, "plan"));
  const intervalInput = readString(formData, "interval");
  const interval: BillingInterval | null = (BILLING_INTERVALS as readonly string[]).includes(intervalInput)
    ? (intervalInput as BillingInterval)
    : null;
  if (!plan || !interval) redirect(`${PAGE}?error=invalid-plan`);

  const owned = await countPayerSites(user.id);
  const state = await getBillingState(user.id, new Date(), owned);
  if (state.kind === "exempt") redirect(`${PAGE}?error=exempt`);
  if (hasLiveSubscription(state)) redirect(`${PAGE}?error=already-subscribed`);
  // Nedgradering under antalet ägda sajter blockeras i kassan.
  if (plan.maxSites < owned) redirect(`${PAGE}?error=plan-too-small`);

  const t = await getT();
  let url: string | null = null;
  try {
    const customerId = await ensureStripeCustomer(user);
    await expireOpenCheckoutSessions(customerId);
    const priceId = await priceIdForLookupKey(plan.lookupKeys[interval]);
    if (!priceId) {
      console.error(`startCheckout: inget aktivt pris med lookup_key ${plan.lookupKeys[interval]} — kör npm run stripe:setup`);
    } else {
      const base = await appUrl();
      const session = await getStripe().checkout.sessions.create({
        mode: "subscription",
        customer: customerId,
        // Namn och adress från kassan sparas på kunden (kvitto/faktura). name=auto
        // krävs dessutom för tax_id_collection med befintlig kund.
        customer_update: { name: "auto", address: "auto" },
        line_items: [{ price: priceId, quantity: 1 }],
        client_reference_id: user.id,
        metadata: { userId: user.id, plan: plan.id, interval },
        subscription_data: { metadata: { userId: user.id } },
        locale: t("sv", "en-GB") as "sv" | "en-GB",
        // Företaget är inte momsregistrerat: ingen moms och inga momsnummer.
        // STRIPE_AUTOMATIC_TAX=1 slår på båda den dag det ändras (docs/BILLING.md "Moms").
        tax_id_collection: { enabled: automaticTaxEnabled() },
        billing_address_collection: "required",
        automatic_tax: { enabled: automaticTaxEnabled() },
        allow_promotion_codes: true,
        success_url: `${base}${PAGE}?success=1`,
        cancel_url: `${base}${PAGE}?canceled=1`,
      });
      url = session.url;
    }
  } catch (err) {
    console.error(`startCheckout misslyckades: ${errorForLog(err)}`);
  }

  if (!url) redirect(`${PAGE}?error=checkout-failed`);

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId: null,
    action: "billing.checkout_started",
    detail:
      interval === "year"
        ? t(`Gick till kassan för ${plan.name} (årsvis)`, `Went to checkout for ${plan.name} (annual)`)
        : t(`Gick till kassan för ${plan.name} (månadsvis)`, `Went to checkout for ${plan.name} (monthly)`),
  });

  redirect(url);
}

/** "Hantera abonnemang" → Stripes kundportal (byta plan, kort, fakturor, avsluta). */
export async function openBillingPortal(): Promise<void> {
  const user = await requireUser();
  if (!billingEnforced()) redirect(`${PAGE}?error=not-enabled`);

  const row = await ensureBillingAccount(user.id);
  if (!row.stripeCustomerId) redirect(`${PAGE}?error=no-customer`);

  const t = await getT();
  let url: string | null = null;
  try {
    const configuration = portalConfigurationId();
    const session = await getStripe().billingPortal.sessions.create({
      customer: row.stripeCustomerId,
      return_url: `${await appUrl()}${PAGE}`,
      locale: t("sv", "en-GB") as "sv" | "en-GB",
      ...(configuration ? { configuration } : {}),
    });
    url = session.url;
  } catch (err) {
    console.error(`openBillingPortal misslyckades: ${errorForLog(err)}`);
  }

  if (!url) redirect(`${PAGE}?error=portal-failed`);
  redirect(url);
}
