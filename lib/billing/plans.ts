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

function plan(id: PlanId, name: string, tagline: string, maxSites: number, monthly: number, highlighted = false): Plan {
  return {
    id,
    name,
    tagline,
    maxSites,
    monthly,
    yearly: monthly * 10,
    lookupKeys: { month: `sitecms_${id}_month`, year: `sitecms_${id}_year` },
    highlighted,
  };
}

export const PLANS: readonly Plan[] = [
  plan("solo", "Solo", "En sajt – företagaren eller utvecklaren med en kund.", 1, 149),
  plan("studio", "Studio", "Upp till fem sajter – frilansaren med flera kunder.", 5, 499, true),
  plan("byra", "Byrå", "Upp till tjugo sajter – byrån som sköter många.", 20, 1490),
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
export const INCLUDED_FEATURES: readonly string[] = [
  "Texter, bilder, inlägg, tjänster och priser",
  "Egna innehållstyper (samlingar), till exempel medarbetare och referenser",
  "Utkast och publicering, schemalagd publicering och versionshistorik",
  `Flera språk, upp till ${MAX_LOCALES} per sajt`,
  "Egna roller med valbara behörigheter och obegränsat antal redaktörer",
  "Live-förhandsgranskning av sidor",
  "Offertförfrågningar med bilagor",
  "SEO-poäng och cookiefri besöksstatistik",
  "npm-paket för Next.js, Astro, Nuxt, SvelteKit och ren JavaScript, och öppet API",
];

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

/** "1 490 kr" — svensk tusentalsavgränsning med hårt blanksteg. */
export function formatKr(amount: number): string {
  return `${amount.toLocaleString("sv-SE").replace(/\s/g, " ")} kr`;
}
