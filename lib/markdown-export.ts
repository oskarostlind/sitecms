import { COMPARISONS } from "./compare";
import { US_LIMITS } from "./compare/us";
import type { CompareEntry } from "./compare/types";
import { GLOSSARY } from "./glossary";
import type { Guide, GuideBlock, GuideFaq, GuideSection } from "./guides/types";
import { AUDIENCE_LABELS } from "./guides/types";
import { formatKr, HOBBY, INCLUDED_FEATURES, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "./billing/plans";
import { PRICING_FAQ, pricingAnswer } from "./pricing-content";
import type { ContentPage } from "./pages/types";
import { AFTER_TRIAL, AUTHOR, ENTITY_DESCRIPTION, keyFacts, PRICE_NOTE } from "./site-facts";
import { absoluteUrl } from "./seo";

/** Gör interna länkar absoluta så att texten fungerar utanför sajten. */
export function md(text: string): string {
  return text.replace(/\]\((\/[^)\s]*)\)/g, (_, p) => `](${absoluteUrl(p)})`);
}

const cell = (t: string) => md(t).replace(/\|/g, "\\|").replace(/\n/g, " ");

export function blockMd(b: GuideBlock): string {
  switch (b.type) {
    case "p":
      return md(b.text);
    case "h3":
      return `### ${md(b.text)}`;
    case "ul":
      return b.items.map((i) => `- ${md(i)}`).join("\n");
    case "ol":
      return b.items.map((i, n) => `${n + 1}. ${md(i)}`).join("\n");
    case "table":
      return [
        b.caption ? `*${md(b.caption)}*\n` : "",
        `| ${b.head.map(cell).join(" | ")} |`,
        `| ${b.head.map(() => "---").join(" | ")} |`,
        ...b.rows.map((r) => `| ${r.map(cell).join(" | ")} |`),
      ]
        .filter(Boolean)
        .join("\n");
    case "tip":
    case "warning":
      return `> **${b.title ?? (b.type === "tip" ? "Tips" : "Varning")}:** ${md(b.text)}`;
    case "code":
      return "```" + b.lang + "\n" + b.code + "\n```";
  }
}

export function sectionsMd(sections: GuideSection[]): string {
  return sections.map((s) => `## ${s.heading}\n\n${s.blocks.map(blockMd).join("\n\n")}`).join("\n\n");
}

export function faqMd(faq: GuideFaq[], heading = "Vanliga frågor"): string {
  if (!faq.length) return "";
  return `## ${heading}\n\n${faq.map((f) => `### ${f.q}\n\n${md(f.a)}`).join("\n\n")}`;
}

export function sourcesMd(sources?: { title: string; url: string }[]): string {
  return sources?.length ? `## Källor\n\n${sources.map((s) => `- [${s.title}](${s.url})`).join("\n")}` : "";
}

export const join = (...parts: string[]) => parts.filter(Boolean).join("\n\n") + "\n";

export function guideToMarkdown(g: Guide): string {
  return join(
    `# ${g.h1}`,
    `*${AUDIENCE_LABELS[g.audience]}. Av ${AUTHOR.name}. Publicerad ${g.published}, uppdaterad ${g.modified}. Källa: ${absoluteUrl(`/guider/${g.slug}`)}*`,
    g.intro.map(md).join("\n\n"),
    g.summary?.length ? `## Kort svar\n\n${g.summary.map((s) => `- ${md(s)}`).join("\n")}` : "",
    sectionsMd(g.sections),
    faqMd(g.faq),
    sourcesMd(g.sources),
  );
}

export function compareToMarkdown(c: CompareEntry): string {
  return join(
    `# ${c.h1}`,
    `*Av ${AUTHOR.name}. Senast granskad ${c.reviewed}. Källa: ${absoluteUrl(`/jamfor/${c.slug}`)}*`,
    md(c.answer),
    `## Jämförelsetabell\n\n${blockMd({
      type: "table",
      head: ["", c.name, "sitecms"],
      rows: c.rows.map((r) => [r.aspect, r.them, r.us]),
    })}`,
    `## Välj ${c.name} om\n\n${c.chooseThem.map((i) => `- ${md(i)}`).join("\n")}`,
    `## Välj sitecms om\n\n${c.chooseUs.map((i) => `- ${md(i)}`).join("\n")}`,
    `## Vad sitecms inte gör\n\n${US_LIMITS.map((i) => `- ${i}`).join("\n")}`,
    sectionsMd(c.sections),
    faqMd(c.faq),
    sourcesMd([...c.sources, ...(c.pricingUrl ? [{ title: `${c.name}: prissida`, url: c.pricingUrl }] : [])]),
  );
}

export function pageToMarkdown(p: ContentPage): string {
  return join(
    `# ${p.h1}`,
    `*Av ${AUTHOR.name}. Publicerad ${p.published}, uppdaterad ${p.modified}. Källa: ${absoluteUrl(`/${p.slug}`)}*`,
    md(p.answer),
    sectionsMd(p.sections),
    faqMd(p.faq),
    sourcesMd(p.sources),
  );
}

export function pricingToMarkdown(): string {
  return join(
    "# Priser för sitecms",
    `*Källa: ${absoluteUrl("/priser")}*`,
    pricingAnswer(),
    `| Plan | Antal sajter | Per månad | Per år |\n| --- | --- | --- | --- |\n| ${HOBBY.name} (bara en medlem) | ${HOBBY.maxSites} | 0 kr | 0 kr |\n${PLANS.map((p) => `| ${p.name} | ${p.maxSites} | ${formatKr(p.monthly)} | ${formatKr(p.yearly)} |`).join("\n")}`,
    PRICE_NOTE,
    `## Ingår i alla planer\n\n${INCLUDED_FEATURES.map((f) => `- ${f}`).join("\n")}`,
    `## ${TRIAL_DAYS} dagar gratis, inget kort\n\nAlla funktioner i ${TRIAL_DAYS} dagar, upp till ${TRIAL_MAX_SITES} sajter, utan kort. ${AFTER_TRIAL}`,
    faqMd(PRICING_FAQ),
  );
}

export function glossaryToMarkdown(): string {
  return join("# Ordlista om CMS och hemsidor", GLOSSARY.map((t) => `- **${t.term}**: ${md(t.definition)}`).join("\n"));
}

export function factsToMarkdown(): string {
  return join(
    "# Fakta om sitecms",
    `*Källa: ${absoluteUrl("/fakta")}*`,
    `| Egenskap | Fakta |\n| --- | --- |\n${keyFacts().map(([a, b]) => `| ${a} | ${cell(b)} |`).join("\n")}`,
  );
}

export function comparisonIndexMarkdown(): string {
  return join(
    "# Jämförelser: sitecms mot andra CMS",
    COMPARISONS.map((c) => `- [${c.name}](${absoluteUrl(`/jamfor/${c.slug}`)}): ${c.summary}`).join("\n"),
  );
}

export const ENTITY = ENTITY_DESCRIPTION;

export function markdownResponse(body: string, canonicalPath: string): Response {
  return new Response(body, {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
      link: `<${absoluteUrl(canonicalPath)}>; rel="canonical"`,
      "x-content-type-options": "nosniff",
    },
  });
}
