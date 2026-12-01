import { JsonLd } from "@/components/JsonLd";
import { Block, prose } from "@/components/guides/GuideArticle";
import { RichText } from "@/components/guides/RichText";
import { SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { plainText } from "@/lib/guides/text";
import type { ContentPage } from "@/lib/pages/types";
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd, type JsonLd as Node, personJsonLd } from "@/lib/seo";
import { ByLine, DirectAnswer, FaqList, RelatedList, SourceList, TrialCta, UI } from "./PublicBits";

export function pagePath(page: ContentPage): string {
  return `/${page.slug}`;
}

/** Generell sida med direkt svar, avsnitt, FAQ, källor och relaterade länkar. */
export function ContentPageView({
  page,
  before,
  after,
  extraNodes = [],
  trail,
}: {
  page: ContentPage;
  /** Visas mellan svaret och avsnitten (t.ex. en illustration). */
  before?: React.ReactNode;
  /** Visas efter avsnitten, före FAQ. */
  after?: React.ReactNode;
  extraNodes?: Node[];
  trail?: { label: string; href?: string }[];
}) {
  const path = pagePath(page);
  const lang = page.lang ?? "sv";
  const t = UI[lang];
  const crumbs = trail ?? [{ label: "sitecms", href: lang === "en" ? "/en" : "/" }, { label: page.title }];
  return (
    <main>
      <JsonLd
        nodes={[
          articleJsonLd({
            path,
            headline: page.h1,
            description: page.description,
            published: page.published,
            modified: page.modified,
            type: page.schema,
            lang,
          }),
          personJsonLd,
          ...(page.faq.length ? [faqJsonLd(path, page.faq, plainText)] : []),
          breadcrumbJsonLd(
            crumbs.map((c, i) => ({ name: c.label, path: c.href ?? (i === crumbs.length - 1 ? path : lang === "en" ? "/en" : "/") })),
          ),
          ...extraNodes,
        ]}
      />
      <SpaceHero innerClassName="pb-12 pt-8 sm:pb-16 sm:pt-10">
        <SpaceBreadcrumbs items={crumbs} label={t.crumbs} />
        <header className="mt-8 max-w-3xl space-y-5">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">{page.eyebrow}</p>
          <h1 className="text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-[2.6rem] sm:leading-[1.1]">
            {page.h1}
          </h1>
          <ByLine published={page.published} modified={page.modified} lang={lang} />
        </header>
      </SpaceHero>

      <div className="mx-auto max-w-3xl px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
        <DirectAnswer label={t.answer}>
          <p>
            <RichText text={page.answer} />
          </p>
        </DirectAnswer>
        {before ? <div className="mt-10">{before}</div> : null}
        <div className="mt-10 space-y-12">
          {page.sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-h`} className="scroll-mt-28">
              <h2 id={`${section.id}-h`} className="text-balance text-2xl font-semibold tracking-tight text-neutral-900">
                {section.heading}
              </h2>
              <div className={`mt-4 space-y-4 ${prose}`}>
                {section.blocks.map((block, i) => (
                  <Block key={i} block={block} />
                ))}
              </div>
            </section>
          ))}
          {after}
          <FaqList faq={page.faq} title={t.faq} />
          {page.cta ? (
            <TrialCta title={page.cta.title} text={page.cta.text} primary={page.cta.primary} secondary={page.cta.secondary} />
          ) : null}
          <SourceList sources={page.sources} label={t.sources} />
          <RelatedList links={page.related} title={t.related} />
        </div>
      </div>
    </main>
  );
}
