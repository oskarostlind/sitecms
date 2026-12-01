import { ArrowRight } from "lucide-react";
import { RichText } from "@/components/guides/RichText";
import { prose } from "@/components/guides/GuideArticle";
import { jsonLdScript, SITE_URL, type JsonLd as Node } from "@/lib/seo";
import type { GlossaryTerm } from "@/lib/glossary";

/** Illustration i ren HTML: utvecklare, sitecms, kundens sajt. Text finns i DOM:en för crawlers. */
export function CmsFlowDiagram() {
  const box = "flex-1 rounded-2xl border border-neutral-200 bg-white p-4 text-center shadow-[0_1px_2px_rgba(4,6,15,0.04)]";
  return (
    <figure aria-label="Så hänger utvecklaren, CMS:et och sajten ihop" className="rounded-2xl border border-neutral-200 bg-neutral-100/60 p-4 sm:p-6">
      <ol className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
        <li className={box}>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">1. Utvecklaren</p>
          <p className="mt-1 text-sm text-neutral-700">Bygger sajten och kopplar den en gång.</p>
        </li>
        <li aria-hidden className="flex justify-center text-neutral-400 sm:px-1">
          <ArrowRight className="size-5 rotate-90 sm:rotate-0" />
        </li>
        <li className={box}>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">2. CMS:et</p>
          <p className="mt-1 text-sm text-neutral-700">Här ändrar du texter, bilder och priser.</p>
        </li>
        <li aria-hidden className="flex justify-center text-neutral-400 sm:px-1">
          <ArrowRight className="size-5 rotate-90 sm:rotate-0" />
        </li>
        <li className={box}>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">3. Din sajt</p>
          <p className="mt-1 text-sm text-neutral-700">Hämtar det nya innehållet och visar det.</p>
        </li>
      </ol>
      <figcaption className="mt-3 text-center text-xs text-neutral-500">Du ändrar i steg 2. Steg 3 uppdateras av sig själv.</figcaption>
    </figure>
  );
}

export function GlossaryList({ terms, headingLevel = 3 }: { terms: GlossaryTerm[]; headingLevel?: 2 | 3 }) {
  const H = headingLevel === 2 ? "h2" : "h3";
  return (
    <dl className="grid gap-4 sm:grid-cols-2">
      {terms.map((t) => (
        <div
          key={t.id}
          id={t.id}
          className="scroll-mt-28 rounded-2xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(4,6,15,0.04)]"
        >
          <dt>
            <H className="text-base font-semibold text-neutral-900">{t.term}</H>
          </dt>
          <dd className={`mt-1 ${prose} text-[15px]`}>
            <RichText text={t.definition} />
            {t.more ? (
              <>
                {" "}
                <a href={t.more.href}>{t.more.label}</a>
              </>
            ) : null}
            {t.guide ? (
              <>
                {" "}
                <a href={t.guide.href}>{t.guide.label}</a>
              </>
            ) : null}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** DefinedTermSet med en DefinedTerm per term. */
export function glossaryJsonLd(terms: GlossaryTerm[], path: string, name = "Ordlista om CMS och hemsidor"): Node {
  const url = `${SITE_URL}${path}`;
  return {
    "@type": "DefinedTermSet",
    "@id": `${url}#termset`,
    name,
    inLanguage: "sv-SE",
    url,
    hasDefinedTerm: terms.map((t) => ({
      "@type": "DefinedTerm",
      "@id": `${url}#${t.id}`,
      name: t.term,
      description: t.definition.replace(/\*\*/g, ""),
      inDefinedTermSet: `${url}#termset`,
      url: `${url}#${t.id}`,
    })),
  };
}

export { jsonLdScript };
