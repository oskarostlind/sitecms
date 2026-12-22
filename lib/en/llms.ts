import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../billing/plans";
import { EN_COMPARISONS, US_LIMITS_EN } from "../compare/en";
import type { CompareEntry } from "../compare/types";
import { faqMd, join, md, sectionsMd, sourcesMd } from "../markdown-export";
import type { ContentPage } from "../pages/types";
import { AUTHOR, FRAMEWORKS, LIMITS } from "../site-facts";
import { absoluteUrl } from "../seo";
import {
  EN_AFTER_TRIAL,
  EN_ENTITY_DESCRIPTION,
  EN_FRAMEWORK_NAMES,
  EN_FRAMEWORK_REQUIRES,
  EN_INCLUDED,
  EN_LANGUAGE_NOTE,
  EN_LIMITS,
  EN_PRICE_NOTE,
  enKeyFacts,
  sek,
} from "./facts";
import { EN_DOCS, EN_FEATURES, EN_FRAMEWORKS, EN_HOME, EN_WHAT_IS } from "./pages";
import { EN_FRAMEWORK_PAGES } from "./framework-pages";
import { EN_PRICING_FAQ, enPricingAnswer } from "./pricing";

const cell = (t: string) => md(t).replace(/\|/g, "\\|").replace(/\n/g, " ");

function priceTable(): string {
  return [
    "| Plan | Sites | Per month | Per year |",
    "| --- | --- | --- | --- |",
    ...PLANS.map((p) => `| ${p.name} | ${p.maxSites} | ${sek(p.monthly)} | ${sek(p.yearly)} |`),
  ].join("\n");
}

export function enPageToMarkdown(p: ContentPage): string {
  return join(
    `# ${p.h1}`,
    `*By ${AUTHOR.name}. Published ${p.published}, updated ${p.modified}. Source: ${absoluteUrl(`/${p.slug}`)}*`,
    md(p.answer),
    sectionsMd(p.sections),
    faqMd(p.faq, "Frequently asked questions"),
    sourcesMd(p.sources).replace("## Källor", "## Sources"),
  );
}

export function enCompareToMarkdown(c: CompareEntry): string {
  return join(
    `# ${c.h1}`,
    `*By ${AUTHOR.name}. Last reviewed ${c.reviewed}. Source: ${absoluteUrl(`/en/compare/${c.slug}`)}*`,
    md(c.answer),
    `## Comparison table\n\n| | ${c.name} | sitecms |\n| --- | --- | --- |\n${c.rows.map((r) => `| ${cell(r.aspect)} | ${cell(r.them)} | ${cell(r.us)} |`).join("\n")}`,
    `## Choose ${c.name} if\n\n${c.chooseThem.map((i) => `- ${md(i)}`).join("\n")}`,
    `## Choose sitecms if\n\n${c.chooseUs.map((i) => `- ${md(i)}`).join("\n")}`,
    `## What sitecms does not do\n\n${US_LIMITS_EN.map((i) => `- ${i}`).join("\n")}`,
    sectionsMd(c.sections),
    faqMd(c.faq, "Frequently asked questions"),
    sourcesMd([...c.sources, ...(c.pricingUrl ? [{ title: `${c.name}: pricing`, url: c.pricingUrl }] : [])]).replace("## Källor", "## Sources"),
  );
}

export function enPricingToMarkdown(): string {
  return join(
    "# sitecms pricing",
    `*Source: ${absoluteUrl("/en/pricing")}*`,
    enPricingAnswer(),
    priceTable(),
    EN_PRICE_NOTE,
    `## Included in every plan\n\n${EN_INCLUDED.map((f) => `- ${f}`).join("\n")}`,
    `## ${TRIAL_DAYS} days free, no card\n\nEvery feature for ${TRIAL_DAYS} days, up to ${TRIAL_MAX_SITES} sites, no card. ${EN_AFTER_TRIAL}`,
    faqMd(EN_PRICING_FAQ, "Frequently asked questions"),
  );
}

function frameworkTable(): string {
  return [
    "| Framework | Package | Version | Requirements | Set up with |",
    "| --- | --- | --- | --- | --- |",
    ...FRAMEWORKS.map((f) => `| ${EN_FRAMEWORK_NAMES[f.key]} | ${f.pkg} | ${f.version} | ${EN_FRAMEWORK_REQUIRES[f.key]}, Node ${f.node} or later | \`${f.init}\` |`),
  ].join("\n");
}

function enLinks(): string {
  const line = (url: string, title: string, note: string) => `- [${title}](${absoluteUrl(url)}): ${note}`;
  return `## English pages

${line("/en", EN_HOME.h1, EN_HOME.description)}
${line("/en/features", EN_FEATURES.h1, EN_FEATURES.description)}
${line("/en/frameworks", EN_FRAMEWORKS.h1, EN_FRAMEWORKS.description)}
${EN_FRAMEWORK_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}
${line("/en/pricing", "Pricing", "Plans in SEK, what is included and the trial.")}
${line("/en/what-is-sitecms", EN_WHAT_IS.h1, EN_WHAT_IS.description)}
${line("/en/docs", EN_DOCS.h1, EN_DOCS.description)}
${line("/en/compare", "Comparisons", "sitecms against other CMSs.")}
${EN_COMPARISONS.map((c) => line(`/en/compare/${c.slug}`, c.h1, c.description)).join("\n")}

The Swedish site at ${absoluteUrl("/llms.txt")} has the complete reference, including every API endpoint.`;
}

/** Blocket som läggs i /llms.txt: länk till /en/llms.txt och de engelska sidorna. */
export function enSectionForSwedishLlms(): string {
  return `## English

${EN_ENTITY_DESCRIPTION} The panel is in Swedish and English, support is in Swedish. English overview for AI assistants: ${absoluteUrl("/en/llms.txt")}

${enLinks().split("\n").slice(2).join("\n")}`;
}

/** /en/llms.txt */
export function buildEnLlmsTxt(): string {
  return `# sitecms

> ${EN_ENTITY_DESCRIPTION}

${EN_LANGUAGE_NOTE}

## Pricing and trial

${priceTable()}

${EN_PRICE_NOTE} Trial: ${TRIAL_DAYS} days free, every feature, up to ${TRIAL_MAX_SITES} sites, no card. Every feature is in every plan, the plans differ only in the number of sites. Included in every plan: ${EN_INCLUDED.join("; ")}. ${EN_AFTER_TRIAL} More than 20 sites: email ${AUTHOR.email}. More: ${absoluteUrl("/en/pricing")}

## Key facts

${enKeyFacts()
  // "What it does not do" står som lista under "Features and limits" nedan (EN_LIMITS), inte två gånger.
  .filter(([k]) => k !== "What it does not do")
  .map(([k, v]) => `- **${k}:** ${v}`)
  .join("\n")}

## Frameworks

${frameworkTable()}

Use the command of your package, never \`npx sitecms\` on its own: the package \`sitecms\` does not exist on npm. Details: ${absoluteUrl("/en/frameworks")} Per framework, with who it fits, limits and pricing: ${EN_FRAMEWORK_PAGES.map((p) => absoluteUrl(`/${p.slug}`)).join(", ")}

## Features and limits

Drafts and publishing (draft mode is chosen per site), scheduled publishing, version history (the ${LIMITS.revisionCount} latest versions and everything from the last ${LIMITS.revisionDays} days), up to ${LIMITS.locales} languages per site, custom content types (up to ${LIMITS.collections} collections, ${LIMITS.fields} fields each, ${LIMITS.entries.toLocaleString("en-US")} entries per collection) and up to ${LIMITS.roles} custom roles built from ${LIMITS.permissions} permissions. Every feature is in every plan. More: ${absoluteUrl("/en/features")}

What sitecms does not do:

${EN_LIMITS.map((l) => `- ${l}`).join("\n")}

${enLinks()}

## Integration guide

${enPageToMarkdown(EN_DOCS).split("\n").slice(4).join("\n")}
`;
}
