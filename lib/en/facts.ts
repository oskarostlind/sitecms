import { HOBBY, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import { AUTHOR, FRAMEWORKS, LIMITS, RELEASE_FEATURES } from "../site-facts";

/**
 * Engelska fakta om sitecms. Samma sanning som lib/site-facts.ts, på engelska.
 * Belopp kommer alltid ur lib/billing/plans.ts, aldrig hårdkodade.
 */

export const EN_ENTITY_DESCRIPTION =
  "sitecms is a Swedish headless CMS where business owners edit the text, images, news, services and prices on their website themselves, and where the developer connects the site with an npm package for Next.js, Astro, Nuxt, SvelteKit or plain JavaScript.";

/** The frameworks in English: same order and keys as FRAMEWORKS in lib/site-facts.ts. */
export const EN_FRAMEWORK_NAMES: Record<(typeof FRAMEWORKS)[number]["key"], string> = {
  nextjs: "Next.js",
  astro: "Astro",
  nuxt: "Nuxt",
  sveltekit: "SvelteKit",
  js: "Plain JavaScript",
};

/** What each package needs, in English (the Swedish text is FRAMEWORKS[].requires). */
export const EN_FRAMEWORK_REQUIRES: Record<(typeof FRAMEWORKS)[number]["key"], string> = {
  nextjs: "Next.js 14.2 or later with the App Router",
  astro: "Astro 5 or later",
  nuxt: "Nuxt 4",
  sveltekit: "SvelteKit 2 or 3 with Svelte 5",
  js: "No framework needed",
};

/** "Next.js, Astro, Nuxt, SvelteKit or plain JavaScript" */
export function enFrameworkList(): string {
  const names = FRAMEWORKS.map((f) => (f.key === "js" ? "plain JavaScript" : EN_FRAMEWORK_NAMES[f.key]));
  return `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

/** English names for the release 1.0 features, keyed like RELEASE_FEATURES. */
const EN_FEATURE_NAMES: Record<string, string> = {
  utkast: "Drafts and publishing",
  schemalagt: "Scheduled publishing",
  historik: "Version history",
  sprak: "Multiple languages",
  samlingar: "Custom content types",
  roller: "Roles and permissions",
  ramverk: "More frameworks",
};

/**
 * `featureList` for the inline SoftwareApplication JSON-LD on the English pages:
 * the same features, in the same order, as SOFTWARE_FEATURE_LIST in lib/seo.ts
 * (scripts/check-public.ts compares the lengths).
 */
export function enFeatureList(): string[] {
  return [
    "Edit text, images, posts, services and prices",
    ...RELEASE_FEATURES.map((f) => EN_FEATURE_NAMES[f.key] ?? f.name),
    "Live preview",
    "Quote requests with attachments",
    "SEO score and cookie-free visitor statistics",
    `npm packages for ${FRAMEWORKS.map((f) => (f.key === "js" ? "plain JavaScript" : EN_FRAMEWORK_NAMES[f.key])).join(", ")}`,
    "Open REST API",
  ];
}

/** "SEK 1,490". */
export function sek(amount: number): string {
  return `SEK ${amount.toLocaleString("en-US")}`;
}

const sites = (n: number) => `${n} ${n === 1 ? "site" : "sites"}`;

export function enPlanLine(plan: (typeof PLANS)[number]): string {
  return `${plan.name} (${sites(plan.maxSites)}) ${sek(plan.monthly)} per month`;
}

export function enPlanSummary(): string {
  return PLANS.map(enPlanLine).join(", ");
}

export const EN_PRICE_NOTE =
  "The price is the full amount: no VAT is added, because the company behind sitecms is not VAT-registered. Annual billing costs ten months instead of twelve.";

export const EN_TRIAL = `${TRIAL_DAYS} days free, no card`;

export const EN_AFTER_TRIAL =
  `When the trial ends you continue for free on ${HOBBY.name} if you have one site and are its only member, with every feature. With more sites or members you choose a plan, otherwise the panel is locked so nobody can edit. The website keeps showing the content that was saved last.`;

export const EN_INCLUDED: readonly string[] = [
  "Text, images, posts, services and prices",
  "Live preview",
  "Drafts, scheduled publishing and version history",
  `Up to ${LIMITS.locales} languages per site`,
  "Custom content types and custom roles",
  "Quote requests with attachments",
  "SEO score and cookie-free visitor statistics",
  "Unlimited editors",
  "npm packages for Next.js, Astro, Nuxt, SvelteKit and plain JavaScript, and an open API",
];

/**
 * What sitecms does not do: the one English list, mirroring US_LIMITS in
 * lib/compare/us.ts item by item. Used on the English pages, the English
 * comparisons (as US_LIMITS_EN) and /en/llms.txt.
 */
export const EN_LIMITS: readonly string[] = [
  "Offered only as a service and cannot be run on your own server. The npm packages are MIT-licensed, the panel and the API are not.",
  "Not a website builder and no drag-and-drop page builder: the editor fills in fields and the developer owns the layout. Not an e-commerce system, and it does not work for WordPress, Wix or Squarespace sites.",
  `No relations between content types and no GraphQL API. Custom content types have fixed limits: ${LIMITS.collections} collections, ${LIMITS.fields} fields and ${LIMITS.entries.toLocaleString("en-GB")} entries per collection.`,
  `Support, the full documentation and the guides are in Swedish only. The panel is in Swedish and English only. Multiple languages (up to ${LIMITS.locales}) apply to the content, routing and hreflang on the site are built by the developer, and select option labels are not translated.`,
  "Only pages can be previewed on the customer's site, not posts or entries in custom content types. Scheduled publishing happens within a minute or so of the chosen time, not to the second.",
  "No multi-step approval workflow. A role without the right to publish can save drafts and request publishing, and that is all.",
  `A young product with one developer behind it, without large customer cases or certifications to lean on. The ${FRAMEWORKS.filter((f) => f.key !== "nextjs" && f.key !== "js").map((f) => f.name).join(", ").replace(/, ([^,]+)$/, " and $1")} packages are new (version ${FRAMEWORKS.find((f) => f.key === "astro")?.version ?? "0.1.0"}).`,
];
/** The honest part, stated up front on every English page that needs it. */
export const EN_LANGUAGE_NOTE =
  "The editing panel, sign-up, login and account emails are in Swedish and English: Swedish is the default and each user picks the language. Support, the full documentation, the guides, CLI messages, content and quote API errors and the receipt email to a site's visitor are in Swedish only. Prices are in Swedish kronor (SEK). sitecms is built for small Swedish business websites, so check that this fits before you start a trial.";

export function enKeyFacts(): [label: string, value: string][] {
  return [
    ["What it is", EN_ENTITY_DESCRIPTION],
    ["Who it is for", "Small businesses that want to change their website themselves, and the developers and agencies who build sites for them."],
    [
      "Pricing",
      `${enPlanSummary()}. ${EN_PRICE_NOTE} Trial: ${TRIAL_DAYS} days free without a card, with up to ${TRIAL_MAX_SITES} sites.`,
    ],
    ["After the trial", EN_AFTER_TRIAL],
    ["Included in every plan", `${EN_INCLUDED.join("; ")}.`],
    [
      "Technology",
      `The developer connects the site with an npm package: ${FRAMEWORKS.filter((f) => f.key !== "js")
        .map((f) => `${f.pkg} (${EN_FRAMEWORK_REQUIRES[f.key]})`)
        .join(", ")}, or the core package sitecms-js for plain JavaScript, which the others are built on. Each package is set up with one command, for example \`npx sitecms-next init\`, and one environment variable (CMS_API_KEY). The content can also be read over the REST API. The packages are MIT-licensed.`,
    ],
    [
      "How the customer edits",
      "Structured fields per page (text, rich text and images with alt text), posts, services with prices, SEO title and description per page, custom content types the developer has declared, and a media library. A change shows on the site within seconds of the customer saving, or of publishing if the site uses draft mode. Drafts can be scheduled, and earlier versions can be restored.",
    ],
    [
      "Limits",
      `Up to ${LIMITS.locales} languages per site, ${LIMITS.collections} custom content types with up to ${LIMITS.fields} fields and ${LIMITS.entries.toLocaleString("en-US")} entries each, ${LIMITS.roles} custom roles built from ${LIMITS.permissions} permissions, and a version history of the ${LIMITS.revisionCount} latest versions plus everything from the last ${LIMITS.revisionDays} days. The limits are the same in every plan.`,
    ],
    [
      "What it does not do",
      "It is not a website builder and has no drag-and-drop page builder. It is not an e-commerce system. There is no GraphQL API and there are no relations between content types. Support is only in Swedish. It does not work for WordPress, Wix or Squarespace. It is offered as a hosted service and cannot be run on your own server.",
    ],
    ["Language", EN_LANGUAGE_NOTE],
    ["Built by", `${AUTHOR.name}, ${AUTHOR.place}, Sweden.`],
    ["Contact", AUTHOR.email],
  ];
}
