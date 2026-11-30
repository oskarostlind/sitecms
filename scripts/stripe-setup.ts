/**
 * npm run stripe:setup — kontrollerar/kompletterar sitecms i Stripe (docs/BILLING.md).
 *
 * Idempotent och försiktigt — det rättar aldrig något som redan finns:
 *   1. För varje plan och intervall slås priset upp på sin lookup_key
 *      (sitecms_{solo|studio|byra}_{month|year}, lib/billing/plans.ts).
 *      Finns det: hoppas över. Avviker belopp/valuta/intervall/tax_behavior
 *      från plans.ts rapporteras det (ingen ändring, ingen flyttad lookup_key).
 *   2. Saknas ett pris skapas det (SEK, tax_behavior: exclusive) på planens
 *      produkt — produkten återanvänds från planens andra pris, annars hittas
 *      den på metadata/namn, annars skapas den ("sitecms <Plan>").
 *   3. Portalkonfiguration skapas/uppdateras BARA med flaggan --portal.
 *      Utan flaggan används Stripes standardkonfiguration (dashboarden), eller
 *      env STRIPE_PORTAL_CONFIGURATION i panelen.
 *
 * Läser STRIPE_SECRET_KEY från miljön (eller .env.local). Skriver aldrig ut nyckeln.
 * Avslutas med kod 2 om avvikelser hittades.
 */
import { config } from "dotenv";
import Stripe from "stripe";
import { BILLING_INTERVALS, PLANS, type BillingInterval, type Plan } from "../lib/billing/plans";

config({ path: ".env.local" });

const APP = "sitecms";
/** Stripe Tax: "Software as a service (SaaS) - business use". */
const SAAS_TAX_CODE = "txcd_10103001";

const flags = new Set(process.argv.slice(2));
const deviations: string[] = [];

function baseUrl(): string {
  return (process.env.APP_URL?.trim() || "https://sitecms.se").replace(/\/+$/, "");
}

function productIdOf(price: Stripe.Price): string {
  return typeof price.product === "string" ? price.product : price.product.id;
}

async function findPrice(stripe: Stripe, lookupKey: string): Promise<Stripe.Price | null> {
  const prices = await stripe.prices.list({ lookup_keys: [lookupKey], limit: 1 });
  return prices.data[0] ?? null;
}

function checkPrice(plan: Plan, interval: BillingInterval, price: Stripe.Price): void {
  const key = plan.lookupKeys[interval];
  const expected = (interval === "year" ? plan.yearly : plan.monthly) * 100;
  const issues: string[] = [];
  if (!price.active) issues.push("priset är arkiverat (inaktivt)");
  if (price.currency !== "sek") issues.push(`valuta ${price.currency} (väntat sek)`);
  if (price.unit_amount !== expected) issues.push(`belopp ${(price.unit_amount ?? 0) / 100} kr (väntat ${expected / 100} kr)`);
  if (price.recurring?.interval !== interval || (price.recurring?.interval_count ?? 1) !== 1) {
    issues.push(`intervall ${price.recurring?.interval_count ?? "?"} ${price.recurring?.interval ?? "engång"} (väntat 1 ${interval})`);
  }
  if (price.tax_behavior !== "exclusive") {
    issues.push(`tax_behavior ${price.tax_behavior ?? "unspecified"} (väntat exclusive — spelar roll med STRIPE_AUTOMATIC_TAX=1)`);
  }
  if (issues.length) {
    deviations.push(`${key}: ${issues.join("; ")}`);
    console.log(`  pris ${key}: finns (${price.id}) — AVVIKER: ${issues.join("; ")}`);
  } else {
    console.log(`  pris ${key}: finns (${price.id}, ${expected / 100} kr) — ok`);
  }
}

async function findOrCreateProduct(stripe: Stripe, plan: Plan, knownProductId: string | null): Promise<string> {
  if (knownProductId) return knownProductId;
  const name = `sitecms ${plan.name}`;
  for await (const product of stripe.products.list({ active: true, limit: 100 })) {
    if ((product.metadata?.app === APP && product.metadata?.plan === plan.id) || product.name === name) {
      console.log(`  produkt ${plan.id}: finns (${product.id})`);
      return product.id;
    }
  }
  const created = await stripe.products.create({
    name,
    description: plan.tagline,
    tax_code: SAAS_TAX_CODE,
    metadata: { app: APP, plan: plan.id },
  });
  console.log(`  produkt ${plan.id}: skapad (${created.id})`);
  return created.id;
}

async function ensurePortal(stripe: Stripe, products: { product: string; prices: string[] }[]): Promise<void> {
  const params = {
    business_profile: {
      headline: "sitecms – hantera ditt abonnemang",
      privacy_policy_url: `${baseUrl()}/integritet`,
    },
    default_return_url: `${baseUrl()}/admin/abonnemang`,
    features: {
      customer_update: { enabled: true, allowed_updates: ["email", "name", "address", "tax_id"] },
      invoice_history: { enabled: true },
      payment_method_update: { enabled: true },
      subscription_cancel: {
        enabled: true,
        mode: "at_period_end",
        proration_behavior: "none",
        cancellation_reason: {
          enabled: true,
          options: ["too_expensive", "missing_features", "switched_service", "unused", "other"],
        },
      },
      subscription_update: {
        enabled: true,
        default_allowed_updates: ["price", "promotion_code"],
        proration_behavior: "create_prorations",
        products,
      },
    },
    metadata: { app: APP },
  } satisfies Stripe.BillingPortal.ConfigurationCreateParams;

  let existing: Stripe.BillingPortal.Configuration | null = null;
  for await (const configuration of stripe.billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (configuration.metadata?.app === APP) {
      existing = configuration;
      break;
    }
  }
  if (existing) {
    await stripe.billingPortal.configurations.update(existing.id, params);
    console.log(`  portal: uppdaterad (${existing.id}) — sätt STRIPE_PORTAL_CONFIGURATION=${existing.id} för att använda den`);
  } else {
    const created = await stripe.billingPortal.configurations.create({ ...params, name: "sitecms" });
    console.log(`  portal: skapad (${created.id}) — sätt STRIPE_PORTAL_CONFIGURATION=${created.id} för att använda den`);
  }
}

async function main() {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    console.error("STRIPE_SECRET_KEY saknas (miljövariabel eller .env.local).");
    process.exit(1);
  }
  const mode = key.startsWith("sk_live_") || key.startsWith("rk_live_") ? "LIVE" : "test";
  const stripe = new Stripe(key, { apiVersion: Stripe.API_VERSION, appInfo: { name: "sitecms-setup" } });

  console.log(`[stripe:setup] ${mode}-läge, API-version ${Stripe.API_VERSION}`);
  const portalProducts: { product: string; prices: string[] }[] = [];

  for (const plan of PLANS) {
    const found = new Map<BillingInterval, Stripe.Price>();
    for (const interval of BILLING_INTERVALS) {
      const price = await findPrice(stripe, plan.lookupKeys[interval]);
      if (price) {
        found.set(interval, price);
        checkPrice(plan, interval, price);
      }
    }

    const productIds = new Set([...found.values()].map(productIdOf));
    if (productIds.size > 1) {
      deviations.push(`${plan.id}: priserna ligger på olika produkter (${[...productIds].join(", ")})`);
    }
    let productId: string | null = [...productIds][0] ?? null;

    for (const interval of BILLING_INTERVALS) {
      if (found.has(interval)) continue;
      productId = await findOrCreateProduct(stripe, plan, productId);
      const lookupKey = plan.lookupKeys[interval];
      const unitAmount = (interval === "year" ? plan.yearly : plan.monthly) * 100;
      const created = await stripe.prices.create({
        product: productId,
        currency: "sek",
        unit_amount: unitAmount,
        recurring: { interval, interval_count: 1 },
        tax_behavior: "exclusive",
        lookup_key: lookupKey,
        nickname: `${plan.name} ${interval === "year" ? "årsvis" : "månadsvis"}`,
        metadata: { app: APP, plan: plan.id, interval },
      });
      found.set(interval, created);
      console.log(`  pris ${lookupKey}: skapat (${created.id}, ${unitAmount / 100} kr)`);
    }

    if (productId) {
      portalProducts.push({ product: productId, prices: BILLING_INTERVALS.map((i) => found.get(i)!.id) });
    }
  }

  if (flags.has("--portal")) {
    await ensurePortal(stripe, portalProducts);
  } else {
    console.log("  portal: rörs inte (Stripes standardkonfiguration används; kör med --portal för att skapa en egen)");
  }

  console.log(
    `Webhook: ${baseUrl()}/api/stripe/webhook — events: checkout.session.completed, customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.payment_failed, invoice.paid`,
  );
  if (deviations.length) {
    console.log(`[stripe:setup] klart med ${deviations.length} avvikelse(r) — inget har ändrats på befintliga priser:`);
    for (const d of deviations) console.log(`  • ${d}`);
    process.exit(2);
  }
  console.log("[stripe:setup] klart — inga avvikelser.");
}

main().catch((err: unknown) => {
  // Stripe-fel innehåller aldrig nyckeln; skriv bara typ och meddelande.
  const e = err as { type?: string; message?: string };
  console.error(`[stripe:setup] misslyckades: ${e?.type ?? "Error"}: ${e?.message ?? String(err)}`);
  process.exit(1);
});
