/**
 * Planer och priser — enda källan. Används av prissidan (/priser), panelens
 * abonnemangssida, Stripe-uppsättningen (scripts/stripe-setup.ts) och låsningen.
 * Ingen "server-only"-kod här: filen importeras även av publika sidor.
 *
 * Priser i hela kronor — det kunden betalar. Ingen moms tas ut (företaget är
 * inte momsregistrerat, docs/BILLING.md "Moms"). Årspris = 10 × månadspris.
 * Kontrakt: docs/BILLING.md.
 */
import { MAX_LOCALES } from "../i18n/locales";
import { tx, type UiLang, type UiText } from "../ui-lang";

export const TRIAL_DAYS = 30;

export const PLAN_IDS = ["solo", "studio", "byra"] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export const BILLING_INTERVALS = ["month", "year"] as const;
export type BillingInterval = (typeof BILLING_INTERVALS)[number];

export type Plan = {
  id: PlanId;
  name: string;
  /** En rad om vem planen är till för. */
  tagline: string;
  taglineEn: string;
  /** Högsta antal sajter kontot får äga. */
  maxSites: number;
  /** kr/mån vid månadsbetalning. */
  monthly: number;
  /** kr/år vid årsbetalning. */
  yearly: number;
  /** Stripe lookup_key per intervall — priset slås upp med den, inga pris-id:n i env. */
  lookupKeys: Record<BillingInterval, string>;
  highlighted?: boolean;
};

function plan(id: PlanId, name: string, [tagline, taglineEn]: UiText, maxSites: number, monthly: number, highlighted = false): Plan {
  return {
    id,
    name,
    tagline,
    taglineEn,
    maxSites,
    monthly,
    yearly: monthly * 10,
    lookupKeys: { month: `sitecms_${id}_month`, year: `sitecms_${id}_year` },
    highlighted,
  };
}

export const PLANS: readonly Plan[] = [
  plan("solo", "Solo", tx("En sajt – företagaren eller utvecklaren med en kund.", "One site – the business owner, or the developer with one client."), 1, 149),
  plan("studio", "Studio", tx("Upp till fem sajter – frilansaren med flera kunder.", "Up to five sites – the freelancer with several clients."), 5, 499, true),
  // ui-lang-ok: planens namn är detsamma på engelska.
  plan("byra", "Byrå", tx("Upp till tjugo sajter – byrån som sköter många.", "Up to twenty sites – the agency looking after many."), 20, 1490),
];

/**
 * Gratisnivån efter provperioden (docs/BILLING.md "Hobby"): alla funktioner, en
 * sajt, och kontot är ensamt på den. Ingen Stripe-plan och ingen rad i databasen,
 * utan ett härlett tillstånd (lib/billing/rules.ts hobbyOrLocked).
 */
export const HOBBY = { name: "Hobby", maxSites: 1 } as const;

/** Under provperioden får kontot allt, upp till Byrå-planens antal sajter. */
export const TRIAL_MAX_SITES = 20;

/** Allt ingår i alla planer — planerna skiljer sig bara i antal sajter. */
export const INCLUDED_FEATURE_TEXTS: readonly UiText[] = [
  tx("Texter, bilder, inlägg, tjänster och priser", "Text, images, posts, services and prices"),
  tx("Egna innehållstyper (samlingar), till exempel medarbetare och referenser", "Custom content types (collections), such as staff and references"),
  tx("Utkast och publicering, schemalagd publicering och versionshistorik", "Drafts and publishing, scheduled publishing and version history"),
  tx(`Flera språk, upp till ${MAX_LOCALES} per sajt`, `Multiple languages, up to ${MAX_LOCALES} per site`),
  tx("Egna roller med valbara behörigheter och obegränsat antal redaktörer", "Custom roles with selectable permissions and unlimited editors"),
  tx("Live-förhandsgranskning av sidor", "Live preview of pages"),
  tx("Offertförfrågningar med bilagor", "Quote requests with attachments"),
  tx("SEO-poäng och cookiefri besöksstatistik", "SEO score and cookie-free visitor statistics"),
  tx(
    "npm-paket för Next.js, Astro, Nuxt, SvelteKit och ren JavaScript, och öppet API",
    "npm packages for Next.js, Astro, Nuxt, SvelteKit and plain JavaScript, and an open API",
  ),
];

/** Svenska listan, för de publika sidorna. */
export const INCLUDED_FEATURES: readonly string[] = INCLUDED_FEATURE_TEXTS.map(([sv]) => sv);

export function getPlan(id: string | null | undefined): Plan | null {
  return PLANS.find((p) => p.id === id) ?? null;
}

export function planByLookupKey(key: string | null | undefined): { plan: Plan; interval: BillingInterval } | null {
  for (const p of PLANS) {
    for (const interval of BILLING_INTERVALS) {
      if (p.lookupKeys[interval] === key) return { plan: p, interval };
    }
  }
  return null;
}

/** "1 490 kr" — svensk tusentalsavgränsning med hårt blanksteg. På engelska "SEK 1,490". */
export function formatKr(amount: number, lang: UiLang = "sv"): string {
  if (lang === "en") return `SEK ${amount.toLocaleString("en-GB")}`;
  return `${amount.toLocaleString("sv-SE").replace(/\s/g, " ")} kr`;
}
