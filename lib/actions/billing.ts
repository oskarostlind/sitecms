"use server";

import { redirect } from "next/navigation";
import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts } from "@/lib/db/schema";
import { requireUser } from "@/lib/guard";
import { logActivity } from "@/lib/audit";
import { appUrl } from "@/lib/app-url";
import { BILLING_INTERVALS, getPlan, type BillingInterval } from "@/lib/billing/plans";
import { countPayerSites, ensureBillingAccount, getBillingState } from "@/lib/billing/access";
import {
  automaticTaxEnabled,
  getStripe,
  priceIdForLookupKey,
  portalConfigurationId,
  billingEnforced,
} from "@/lib/billing/stripe";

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

  const customer = await getStripe().customers.create(
    {
      email: user.email,
      name: user.name || undefined,
      preferred_locales: ["sv"],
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

  const [state, owned] = await Promise.all([getBillingState(user.id), countPayerSites(user.id)]);
  if (state.kind === "exempt") redirect(`${PAGE}?error=exempt`);
  if (state.kind === "active" || state.kind === "past_due") redirect(`${PAGE}?error=already-subscribed`);
  // Nedgradering under antalet ägda sajter blockeras i kassan.
  if (plan.maxSites < owned) redirect(`${PAGE}?error=plan-too-small`);

  let url: string | null = null;
  try {
    const customerId = await ensureStripeCustomer(user);
    const priceId = await priceIdForLookupKey(plan.lookupKeys[interval]);
    if (!priceId) {
      console.error(`startCheckout: inget aktivt pris med lookup_key ${plan.lookupKeys[interval]} — kör npm run stripe:setup`);
    } else {
      const base = await appUrl();
      const session = await getStripe().checkout.sessions.create({
        mode: "subscription",
        customer: customerId,
        // Krävs för tax_id_collection med befintlig kund (namnet sparas från kassan)
        // och för att adressen ska sparas på kunden (moms/faktura).
        customer_update: { name: "auto", address: "auto" },
        line_items: [{ price: priceId, quantity: 1 }],
        client_reference_id: user.id,
        metadata: { userId: user.id, plan: plan.id, interval },
        subscription_data: { metadata: { userId: user.id } },
        locale: "sv",
        tax_id_collection: { enabled: true },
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
    detail: `Gick till kassan för ${plan.name} (${interval === "year" ? "årsvis" : "månadsvis"})`,
  });

  redirect(url);
}

/** "Hantera abonnemang" → Stripes kundportal (byta plan, kort, fakturor, avsluta). */
export async function openBillingPortal(): Promise<void> {
  const user = await requireUser();
  if (!billingEnforced()) redirect(`${PAGE}?error=not-enabled`);

  const row = await ensureBillingAccount(user.id);
  if (!row.stripeCustomerId) redirect(`${PAGE}?error=no-customer`);

  let url: string | null = null;
  try {
    const configuration = portalConfigurationId();
    const session = await getStripe().billingPortal.sessions.create({
      customer: row.stripeCustomerId,
      return_url: `${await appUrl()}${PAGE}`,
      locale: "sv",
      ...(configuration ? { configuration } : {}),
    });
    url = session.url;
  } catch (err) {
    console.error(`openBillingPortal misslyckades: ${errorForLog(err)}`);
  }

  if (!url) redirect(`${PAGE}?error=portal-failed`);
  redirect(url);
}
