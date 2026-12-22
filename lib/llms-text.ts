import { DEFAULT_CMS_URL } from "@/lib/integration-snippets";
import { INTEGRATION_DOCS } from "@/lib/llms-integration";
import { COMPARISONS } from "@/lib/compare";
import { GUIDES } from "@/lib/guides";
import { BYTA_PAGES, DOCS_PAGES, FEATURE_PAGES, FEATURES_INDEX, FOR_INDEX, FOR_PAGES, FRAMEWORK_PAGES, PAGES } from "@/lib/pages";
import { EN_COMPARISONS } from "@/lib/compare/en";
import { EN_PAGES } from "@/lib/en/pages";
import { enCompareToMarkdown, enPageToMarkdown, enPricingToMarkdown, enSectionForSwedishLlms } from "@/lib/en/llms";
import { formatKr, INCLUDED_FEATURES, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "@/lib/billing/plans";
import { AFTER_TRIAL, AUTHOR, ENTITY_DESCRIPTION, FRAMEWORKS, keyFacts, LAUNCH_DATE, PRICE_NOTE } from "@/lib/site-facts";
import { absoluteUrl } from "@/lib/seo";
import {
  comparisonIndexMarkdown,
  compareToMarkdown,
  factsToMarkdown,
  glossaryToMarkdown,
  guideToMarkdown,
  pageToMarkdown,
  pricingToMarkdown,
} from "@/lib/markdown-export";

/**
 * Texten bakom /llms.txt och /llms-full.txt. Integrationsdelen kommer från
 * lib/integration-snippets.ts (samma källa som panelen och /docs), priser
 * från lib/billing/plans.ts.
 */
/** integrationen beskriven för AI-assistenter (ChatGPT, Cursor,
 * Claude …) enligt llms.txt-konventionen. Statisk text, samma källa
 * (lib/integration-snippets.ts) som panelen och /docs.
 */


const INTEGRATION_INTRO = `Utvecklaren deklarerar vilka texter, bilder och innehållstyper som ska gå att redigera, kunden ändrar dem själv i en enkel panel på ${DEFAULT_CMS_URL}, och sajten visar ändringen inom några sekunder utan ny deploy när kunden sparar, eller publicerar om sajten har utkastläge. Integrationen kräver ett kommando (${FRAMEWORKS.map((f) => `\`${f.init}\``).join(", ")}) och en miljövariabel (\`CMS_API_KEY\`).`;

function priceTable(): string {
  return [
    "| Plan | Antal sajter | Per månad | Per år |",
    "| --- | --- | --- | --- |",
    ...PLANS.map((p) => `| ${p.name} | ${p.maxSites} | ${formatKr(p.monthly)} | ${formatKr(p.yearly)} |`),
  ].join("\n");
}

function pricingSection(): string {
  return `## Priser och provperiod

${priceTable()}

${PRICE_NOTE} Provperiod: ${TRIAL_DAYS} dagar gratis, alla funktioner, upp till ${TRIAL_MAX_SITES} sajter, utan kort. Alla funktioner ingår i alla planer, planerna skiljer sig bara i antal sajter. Ingår i alla planer: ${INCLUDED_FEATURES.join("; ")}. ${AFTER_TRIAL} Fler än 20 sajter: mejla ${AUTHOR.email}. Mer: ${absoluteUrl("/priser")}`;
}

function factsSection(): string {
  return `## Nyckelfakta

${keyFacts()
  .map(([k, v]) => `- **${k}:** ${v}`)
  .join("\n")}

Mer: ${absoluteUrl("/fakta")} och ${absoluteUrl("/om")}`;
}

function linkList(): string {
  const page = (slug: string) => PAGES.find((p) => p.slug === slug)!;
  const line = (url: string, title: string, note: string) => `- [${title}](${absoluteUrl(url)}): ${note}`;
  return `## Sidor på sitecms.se

Läs gärna Markdown-varianterna (lägg till .md efter adressen för guider och jämförelser). Allt samlat i en fil: ${absoluteUrl("/llms-full.txt")}

### Grunderna
${["vad-ar-ett-cms", "for-foretag", "for-utvecklare"].map((s) => line(`/${s}`, page(s).h1, page(s).description)).join("\n")}
${line("/ordlista", "Ordlista", "Korta definitioner av CMS, headless CMS, API, deploy, redaktör, utkast, versionshistorik, hreflang, samling, roll och SEO.")}

### Pris
${line("/priser", "Priser", "Planer, vad som ingår, provperioden och vanliga frågor.")}
${line("/fakta", "Fakta om sitecms", "Nyckelfakta i en tabell.")}

### Jämförelser
${line("/jamfor", "Alla jämförelser", "sitecms mot andra CMS.")}
${COMPARISONS.map((c) => line(`/jamfor/${c.slug}`, c.h1, c.description)).join("\n")}
${line("/basta-cms-for-smaforetag", page("basta-cms-for-smaforetag").h1, page("basta-cms-for-smaforetag").description)}

### Välja CMS per ramverk
${FRAMEWORK_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}
${line("/cms-for-hobbyprojekt", page("cms-for-hobbyprojekt").h1, page("cms-for-hobbyprojekt").description)}

### För olika branscher och byråer
${line("/for", FOR_INDEX.h1, FOR_INDEX.description)}
${line("/for-byraer", page("for-byraer").h1, page("for-byraer").description)}
${FOR_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Byta till Next.js och sitecms
${line("/byta", "Alla guider för att byta", "Från WordPress, från Sanity och från hårdkodade texter.")}
${BYTA_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Funktioner
${line("/funktioner", FEATURES_INDEX.h1, FEATURES_INDEX.description)}
${FEATURE_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Dokumentation och tekniska steg-för-steg
${line("/docs", "Utvecklardokumentation", "Kom igång, paketen per ramverk, schema-format, API-referens och webhook.")}
${DOCS_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Guider
${GUIDES.map((g) => line(`/guider/${g.slug}`, g.h1, g.description)).join("\n")}

### Om
${line("/om", "Om sitecms", `Byggs av ${AUTHOR.name}, ${AUTHOR.place}. Kontakt ${AUTHOR.email}.`)}

${enSectionForSwedishLlms()}`;
}

/** /llms.txt */
export function buildLlmsTxt(): string {
  return `# sitecms

> ${ENTITY_DESCRIPTION}

${INTEGRATION_INTRO}

${pricingSection()}

${factsSection()}

${linkList()}

## Integration för AI-assistenter

${INTEGRATION_DOCS}
`;
}

export { pricingSection, factsSection, linkList };

/** /llms-full.txt: allt innehåll som ren Markdown i en fil. */
export function buildLlmsFull(): string {
  const parts = [
    `# sitecms: allt innehåll i en fil\n\n> ${ENTITY_DESCRIPTION}\n\nUppdaterad ${LAUNCH_DATE}. Källa: ${absoluteUrl("/")}`,
    factsToMarkdown(),
    pricingToMarkdown(),
    ...PAGES.filter((p) => !["fakta"].includes(p.slug)).map(pageToMarkdown),
    glossaryToMarkdown(),
    comparisonIndexMarkdown(),
    ...COMPARISONS.map(compareToMarkdown),
    ...GUIDES.map(guideToMarkdown),
    `# Utvecklardokumentation\n\n${INTEGRATION_DOCS}`,
    `# English\n\nThe pages below are the English versions of the site. The panel is in Swedish and English, support is in Swedish.`,
    enPricingToMarkdown(),
    ...EN_PAGES.map(enPageToMarkdown),
    ...EN_COMPARISONS.map(enCompareToMarkdown),
  ];
  return parts.join("\n\n---\n\n");
}
