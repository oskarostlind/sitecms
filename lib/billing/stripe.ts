import Stripe from "stripe";
import { e2eBillingEnforced } from "@/lib/e2e";

/**
 * Stripe-klienten — bara för serverkod (server actions, route handlers,
 * scripts). Skapas lat: modulen går att importera utan STRIPE_SECRET_KEY,
 * så bygget och panelen fungerar innan nycklarna finns.
 *
 * API-versionen är pinnad till den som det installerade stripe-paketet är
 * byggt för (Stripe.API_VERSION), så typerna och svaren alltid stämmer.
 * Uppgradera genom att uppdatera paketet — inte genom att ändra här.
 *
 * Paketet `server-only` finns inte i projektet; skyddet nedan gör att ett
 * misstag (import i en klientkomponent) syns direkt i stället för att
 * läcka något — nyckeln finns ändå aldrig i klientbunten.
 */
if (typeof window !== "undefined") {
  throw new Error("lib/billing/stripe.ts får bara importeras från serverkod.");
}

/** Betalning är påslagen (och låsningen aktiv) först när båda hemligheterna finns. */
export function billingEnforced(): boolean {
  // Testläge (lib/e2e.ts): e2e-harnessen slår på låsningen utan Stripe-nycklar.
  if (e2eBillingEnforced()) return true;
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim() && process.env.STRIPE_WEBHOOK_SECRET?.trim());
}

/** Kan vi prata med Stripe (Checkout/portal)? Kräver bara den hemliga nyckeln. */
export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY?.trim());
}

export function automaticTaxEnabled(): boolean {
  return process.env.STRIPE_AUTOMATIC_TAX === "1";
}

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new Error("STRIPE_SECRET_KEY saknas.");
  }
  client = new Stripe(key, {
    apiVersion: Stripe.API_VERSION,
    appInfo: { name: "sitecms" },
    maxNetworkRetries: 2,
  });
  return client;
}

/** Pris-id för en lookup_key (setup-skriptet skapar dem). Null om priset saknas. */
export async function priceIdForLookupKey(lookupKey: string): Promise<string | null> {
  const prices = await getStripe().prices.list({ lookup_keys: [lookupKey], active: true, limit: 1 });
  return prices.data[0]?.id ?? null;
}

/**
 * Portalkonfiguration för sessionen: Stripes standardkonfiguration (inställd
 * i dashboarden) om inte env STRIPE_PORTAL_CONFIGURATION (bpc_…) är satt.
 */
export function portalConfigurationId(): string | null {
  return process.env.STRIPE_PORTAL_CONFIGURATION?.trim() || null;
}
