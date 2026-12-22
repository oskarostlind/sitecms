import { formatKr, HOBBY, INCLUDED_FEATURES, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "./billing/plans";
import { COLLECTION_FIELD_TYPES, COLLECTION_LIMITS } from "./collections/types";
import { REVISION_KEEP_COUNT, REVISION_KEEP_DAYS } from "./content/model";
import { MAX_LOCALES } from "./i18n/locales";
import { PERMISSION_KEYS, PERMISSION_LIMITS } from "./permissions";

/**
 * Fakta om sitecms som återanvänds ordagrant i metadata, JSON-LD, llms.txt,
 * /om, /fakta och npm-README-förslaget. Ändra här, inte i enskilda sidor, så
 * att entitetsbeskrivningen är identisk överallt. Priser kommer alltid från
 * lib/billing/plans.ts.
 */

/** Den enda en-meningsbeskrivningen av sitecms. Använd exakt så. */
export const ENTITY_DESCRIPTION =
  "sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar sajten med ett npm-paket för Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.";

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

/** Datum då dokumentationen på /docs senast ändrades i sak (sitemap och /docs). */
export const DOCS_MODIFIED = "2026-12-01";

/** Datum då priserna och nivåerna senast ändrades (sitemap, /priser och /en/pricing). */
export const PRICING_MODIFIED = "2026-12-22";

/** Release 1.0: datum för texterna om de nya funktionerna. */
export const RELEASE_DATE = "2026-12-01";

export type Framework = {
  key: "nextjs" | "astro" | "nuxt" | "sveltekit" | "js";
  /** Namnet som visas, t.ex. "Next.js". */
  name: string;
  /** npm-paketet. */
  pkg: string;
  /** Paketets version i release 1.0 (packages/<pkg>/package.json). */
  version: string;
  /** Kommandot som kopplar projektet. Skriv aldrig `npx sitecms` utan suffix. */
  init: string;
  /** Ramverksversion som krävs (peerDependencies). */
  requires: string;
  /** Lägsta Node-version (engines i paketets package.json), t.ex. "18.17". */
  node: string;
  /** `engines.node` ordagrant ur paketets package.json (scripts/check-public.ts jämför). */
  engines: string;
};

/**
 * Ramverken som har ett eget paket i release 1.0. Versioner och krav är
 * avskrivna från packages/<pkg>/package.json (scripts/check-public.ts
 * kontrollerar att de stämmer).
 */
export const FRAMEWORKS: readonly Framework[] = [
  { key: "nextjs", name: "Next.js", pkg: "sitecms-next", version: "0.7.1", init: "npx sitecms-next init", requires: "Next.js 14.2 eller senare med App Router", node: "18.17", engines: ">=18.17" },
  { key: "astro", name: "Astro", pkg: "sitecms-astro", version: "0.1.1", init: "npx sitecms-astro init", requires: "Astro 5 eller senare", node: "18.17.1", engines: "^18.17.1 || ^20.3.0 || >=22.0.0" },
  { key: "nuxt", name: "Nuxt", pkg: "sitecms-nuxt", version: "0.1.1", init: "npx sitecms-nuxt init", requires: "Nuxt 4", node: "20.19", engines: "^20.19.0 || >=22.12.0" },
  { key: "sveltekit", name: "SvelteKit", pkg: "sitecms-sveltekit", version: "0.1.1", init: "npx sitecms-sveltekit init", requires: "SvelteKit 2 eller 3 med Svelte 5", node: "18.17", engines: ">=18.17" },
  { key: "js", name: "Ren JavaScript", pkg: "sitecms-js", version: "0.1.1", init: "npx sitecms-js init", requires: "Inget ramverk, Node 18.17 eller senare", node: "18.17", engines: ">=18.17" },
];

/** "Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript" */
export function frameworkList(conjunction = "eller"): string {
  const names = FRAMEWORKS.map((f) => (f.key === "js" ? "ren JavaScript" : f.name));
  return `${names.slice(0, -1).join(", ")} ${conjunction} ${names.at(-1)}`;
}

/**
 * Gränser i release 1.0, direkt ur koden (ändras de där ändras texterna).
 * Alla funktioner och gränser är desamma i alla planer.
 */
export const LIMITS = {
  /** Språk per sajt (lib/i18n/locales.ts). */
  locales: MAX_LOCALES,
  /** Samlingar per sajt, fält per samling, poster per samling (lib/collections/types.ts). */
  collections: COLLECTION_LIMITS.collections,
  fields: COLLECTION_LIMITS.fields,
  entries: COLLECTION_LIMITS.entries,
  /** Egna roller per sajt och antal behörigheter att välja bland (lib/permissions). */
  roles: PERMISSION_LIMITS.maxRolesPerSite,
  permissions: PERMISSION_KEYS.length,
  /** Versionshistorik: de 50 senaste och allt yngre än 90 dagar per innehåll (lib/content/model.ts). */
  revisionCount: REVISION_KEEP_COUNT,
  revisionDays: REVISION_KEEP_DAYS,
} as const;

/** Fälttyper i egna innehållstyper (samlingar). */
export const COLLECTION_FIELD_TYPE_KEYS: readonly string[] = COLLECTION_FIELD_TYPES;

export type ReleaseFeature = {
  key: string;
  /** Sidan under /funktioner/<slug>. */
  slug: string;
  name: string;
  /** En mening, sann och utan överdrift. Används i listor, llms.txt och /fakta. */
  summary: string;
};

/** De nya funktionerna i release 1.0, i den ordning de presenteras. Ingår i alla planer. */
export const RELEASE_FEATURES: readonly ReleaseFeature[] = [
  {
    key: "utkast",
    slug: "utkast-och-publicering",
    name: "Utkast och publicering",
    summary:
      "Med utkastläge sparas ändringar som utkast och syns på sajten först när någon publicerar dem. Utkastläget väljs per sajt: nya sajter har det på, befintliga av.",
  },
  {
    key: "schemalagt",
    slug: "schemalagd-publicering",
    name: "Schemalagd publicering",
    summary: "Ett utkast kan publiceras vid vald tid, upp till ett år fram.",
  },
  {
    key: "historik",
    slug: "versionshistorik",
    name: "Versionshistorik",
    summary: `Varje publicering sparas som en version som går att jämföra och återställa. De ${REVISION_KEEP_COUNT} senaste versionerna och alla från de senaste ${REVISION_KEEP_DAYS} dagarna sparas.`,
  },
  {
    key: "sprak",
    slug: "flera-sprak",
    name: "Flera språk",
    summary: `Upp till ${MAX_LOCALES} språk per sajt. Texter översätts fält för fält, och API:t lämnar ut ett språk med ?locale= och faller tillbaka på standardspråket där en översättning saknas.`,
  },
  {
    key: "samlingar",
    slug: "egna-innehallstyper",
    name: "Egna innehållstyper",
    summary: `Utvecklaren deklarerar egna samlingar, till exempel medarbetare eller referenser, med upp till ${COLLECTION_LIMITS.fields} fält var. Högst ${COLLECTION_LIMITS.collections} samlingar och ${COLLECTION_LIMITS.entries} poster per samling.`,
  },
  {
    key: "roller",
    slug: "roller-och-behorigheter",
    name: "Roller och behörigheter",
    summary: `Utöver ägare och redaktör kan ägaren skapa upp till ${PERMISSION_LIMITS.maxRolesPerSite} egna roller per sajt av ${PERMISSION_KEYS.length} behörigheter, till exempel en roll som bara får skriva inlägg och spara utkast.`,
  },
  {
    key: "ramverk",
    slug: "ramverk",
    name: "Fler ramverk",
    summary: "Egna npm-paket för Next.js, Astro, Nuxt och SvelteKit, och kärnpaketet sitecms-js för ren JavaScript.",
  },
];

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
  `När provperioden är slut fortsätter du gratis på ${HOBBY.name} om du har en sajt och är ensam på den, med alla funktioner. Har du fler sajter eller medlemmar väljer du en plan, annars låses panelen så att ingen kan redigera. Sajten fortsätter visa det innehåll som sparades senast.`;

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
      `Utvecklaren kopplar sajten med ett npm-paket: ${FRAMEWORKS.filter((f) => f.key !== "js").map((f) => `${f.pkg} (${f.requires})`).join(", ")} eller kärnpaketet sitecms-js för ren JavaScript, som de andra bygger på. Varje paket kopplas med ett kommando, till exempel \`${INIT_CMD}\`, och en miljövariabel (CMS_API_KEY). Innehållet hämtas också via REST-API:t. Paketen har licensen MIT.`,
    ],
    [
      "Så redigerar kunden",
      "Strukturerade fält per sida (text, formaterad text och bild med alt-text), inlägg, tjänster med priser, SEO-titel och beskrivning per sida, egna innehållstyper som utvecklaren har deklarerat och ett mediabibliotek. Ändringen syns på sajten inom sekunder när kunden sparar, eller publicerar om sajten har utkastläge. Utkast kan schemaläggas och tidigare versioner återställas.",
    ],
    [
      "Vad det inte gör",
      "Ingen hemsidebyggare och ingen sidbyggare med dra och släpp. Inget e-handelssystem. Inget GraphQL-API och inga relationer mellan innehållstyper. Supporten finns bara på svenska. Fungerar inte för WordPress, Wix eller Squarespace. Erbjuds som tjänst och går inte att köra på egen server.",
    ],
    ["Byggt av", `${AUTHOR.name}, ${AUTHOR.place}.`],
    ["Kontakt", AUTHOR.email],
  ];
}
