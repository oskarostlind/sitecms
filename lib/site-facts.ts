import { formatKr, INCLUDED_FEATURES, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "./billing/plans";

/**
 * Fakta om sitecms som återanvänds ordagrant i metadata, JSON-LD, llms.txt,
 * /om, /fakta och npm-README-förslaget. Ändra här, inte i enskilda sidor, så
 * att entitetsbeskrivningen är identisk överallt. Priser kommer alltid från
 * lib/billing/plans.ts.
 */

/** Den enda en-meningsbeskrivningen av sitecms. Använd exakt så. */
export const ENTITY_DESCRIPTION =
  "sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar en Next.js-sajt med npm-paketet sitecms-next.";

export const AUTHOR = {
  name: "Oskar Östlind",
  place: "Luleå",
  email: "info@oskarostlind.se",
} as const;

export const GITHUB_URL = "https://github.com/oskarostlind/sitecms";
export const NPM_URL = "https://www.npmjs.com/package/sitecms-next";

/** Datum för de nya sidorna (YYYY-MM-DD). Uppdatera när innehållet faktiskt ändras. */
export const LAUNCH_DATE = "2026-11-30";

export const NPM_PACKAGE = "sitecms-next";
export const INIT_CMD = "npx sitecms-next init";
/** Från packages/sitecms-next/package.json (peerDependencies). */
export const NEXT_MIN_VERSION = "14.2";

export const TRIAL_PHRASE = `${TRIAL_DAYS} dagar gratis, inget kort`;

export function planPriceLine(plan: (typeof PLANS)[number]): string {
  return `${plan.name} (${plan.maxSites} ${plan.maxSites === 1 ? "sajt" : "sajter"}) ${formatKr(plan.monthly)} i månaden`;
}

/** Alla planer på en rad, från plans.ts. */
export function planSummary(): string {
  return PLANS.map(planPriceLine).join(", ");
}

export const PRICE_NOTE =
  "Priset är hela beloppet: ingen moms tillkommer, eftersom företaget bakom sitecms inte är momsregistrerat. Årsbetalning kostar tio månader i stället för tolv.";

export const AFTER_TRIAL =
  "Betalar du inte när provperioden är slut låses panelen, så att ingen kan redigera. Sajten fortsätter visa det innehåll som sparades senast.";

/** Nyckelfakta för /fakta, llms.txt och llms-full.txt. */
export function keyFacts(): [label: string, value: string][] {
  return [
    ["Vad det är", ENTITY_DESCRIPTION],
    ["För vem", "Småföretag som vill ändra sin hemsida själva, och utvecklare och webbyråer som bygger sajter åt dem."],
    [
      "Pris",
      `${planSummary()}. ${PRICE_NOTE} Provperiod: ${TRIAL_DAYS} dagar gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter.`,
    ],
    ["Efter provperioden", AFTER_TRIAL],
    ["Ingår i alla planer", `${INCLUDED_FEATURES.join("; ")}.`],
    [
      "Teknik",
      `Fungerar med Next.js ${NEXT_MIN_VERSION} eller senare (App Router) via npm-paketet ${NPM_PACKAGE}, som installeras med \`${INIT_CMD}\` och en miljövariabel (CMS_API_KEY). Andra ramverk kan hämta innehållet via REST-API:t. Paketet har licensen MIT.`,
    ],
    [
      "Så redigerar kunden",
      "Strukturerade fält per sida (text, formaterad text och bild med alt-text), inlägg, tjänster med priser, SEO-titel och beskrivning per sida och ett mediabibliotek. Ändringen syns på sajten inom sekunder.",
    ],
    [
      "Vad det inte gör",
      "Ingen hemsidebyggare och ingen sidbyggare med dra och släpp. Inget e-handelssystem. Inga flera språkversioner av samma innehåll. Fungerar inte för WordPress, Wix eller Squarespace. Erbjuds som tjänst och går inte att köra på egen server.",
    ],
    ["Byggt av", `${AUTHOR.name}, ${AUTHOR.place}.`],
    ["Kontakt", AUTHOR.email],
  ];
}
