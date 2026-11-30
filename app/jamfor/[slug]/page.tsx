import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { Block, prose } from "@/components/guides/GuideArticle";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { RichText } from "@/components/guides/RichText";
import { ByLine, DirectAnswer, FaqList, RelatedList, SourceList, TrialCta } from "@/components/public/PublicBits";
import { COMPARISONS, getComparison } from "@/lib/compare";
import { US_LIMITS } from "@/lib/compare/us";
import { plainText } from "@/lib/guides/text";
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd, personJsonLd } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return COMPARISONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = getComparison((await params).slug);
  if (!c) return {};
  const path = `/jamfor/${c.slug}`;
  return {
    title: c.title,
    description: c.description,
    alternates: { canonical: path, types: { "text/markdown": `${path}.md` } },
    authors: [{ name: "Oskar Östlind", url: "/om" }],
    openGraph: { type: "article", url: path, title: c.h1, description: c.description, publishedTime: c.published, modifiedTime: c.modified },
  };
}

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = getComparison((await params).slug);
  if (!c) notFound();
  const path = `/jamfor/${c.slug}`;
  const others = COMPARISONS.filter((x) => x.slug !== c.slug).slice(0, 4);
  const card = "rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)]";

  return (
    <GuideShell active="jamfor">
      <main>
        <JsonLd
          nodes={[
            articleJsonLd({ path, headline: c.h1, description: c.description, published: c.published, modified: c.modified }),
            personJsonLd,
            faqJsonLd(path, c.faq, plainText),
            breadcrumbJsonLd([
              { name: "sitecms", path: "/" },
              { name: "Jämför", path: "/jamfor" },
              { name: c.title, path },
            ]),
          ]}
        />
        <SpaceHero innerClassName="pb-12 pt-8 sm:pb-16 sm:pt-10">
          <SpaceBreadcrumbs items={[{ label: "sitecms", href: "/" }, { label: "Jämför", href: "/jamfor" }, { label: c.title }]} />
          <header className="mt-8 max-w-3xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Jämförelse</p>
            <h1 className="text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-[2.6rem] sm:leading-[1.1]">{c.h1}</h1>
            <ByLine published={c.published} modified={c.reviewed} reviewedLabel="Senast granskad" />
          </header>
        </SpaceHero>

        <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          <DirectAnswer label="Direkt svar">
            <p>
              <RichText text={c.answer} />
            </p>
          </DirectAnswer>

          <div className="mt-12 space-y-12">
            <section id="tabell" aria-labelledby="tabell-h" className="scroll-mt-28">
              <h2 id="tabell-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
                Hur skiljer sig {c.name} och sitecms åt?
              </h2>
              <div className={`mt-4 ${prose}`}>
                <Block
                  block={{
                    type: "table",
                    caption: `Uppgifterna om ${c.name} kommer från deras egna sajt och granskades ${c.reviewed}. Belopp anges inte här eftersom de ändras: se prissidan.`,
                    head: ["", c.name, "sitecms"],
                    rows: c.rows.map((r) => [r.aspect, r.them, r.us]),
                  }}
                />
              </div>
            </section>

            <section id="valj" aria-labelledby="valj-h" className="scroll-mt-28">
              <h2 id="valj-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
                Vilket ska jag välja?
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className={card}>
                  <h3 className="text-base font-semibold text-neutral-900">Välj {c.name} om</h3>
                  <ul className={`mt-3 list-disc space-y-1.5 pl-5 marker:text-neutral-400 ${prose} text-[15px]`}>
                    {c.chooseThem.map((t) => (
                      <li key={t}>
                        <RichText text={t} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={`${card} border-l-4 border-l-brand-500`}>
                  <h3 className="text-base font-semibold text-neutral-900">Välj sitecms om</h3>
                  <ul className={`mt-3 list-disc space-y-1.5 pl-5 marker:text-brand-500 ${prose} text-[15px]`}>
                    {c.chooseUs.map((t) => (
                      <li key={t}>
                        <RichText text={t} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>

            {c.sections.map((s) => (
              <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-28">
                <h2 id={`${s.id}-h`} className="text-2xl font-semibold tracking-tight text-neutral-900">
                  {s.heading}
                </h2>
                <div className={`mt-4 space-y-4 ${prose}`}>
                  {s.blocks.map((b, i) => (
                    <Block key={i} block={b} />
                  ))}
                </div>
              </section>
            ))}

            <section id="begransningar" aria-labelledby="begransningar-h" className="scroll-mt-28">
              <h2 id="begransningar-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
                Vad gör sitecms inte?
              </h2>
              <ul className={`mt-4 list-disc space-y-1.5 pl-6 marker:text-neutral-400 ${prose}`}>
                {US_LIMITS.map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </section>

            <FaqList faq={c.faq} />

            <TrialCta
              title="Prova sitecms på en riktig sajt"
              text="Alla funktioner i alla planer, och inget kort under provperioden. Passar det inte, har du förlorat en eftermiddag."
            />

            <section aria-labelledby="granskning-h" className="rounded-2xl border border-neutral-200 bg-white p-5 text-sm text-neutral-600">
              <h2 id="granskning-h" className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
                Så har vi granskat
              </h2>
              <p className="mt-2">
                Påståenden om {c.name} bygger på {c.name}s egna sajt: dokumentation och{" "}
                {c.pricingUrl ? (
                  <a className="font-medium text-brand-700 underline" href={c.pricingUrl} rel="noopener" target="_blank">
                    prissida
                  </a>
                ) : (
                  "licens- och installationsinformation"
                )}
                , kontrollerade {c.reviewed}. Vi bygger sitecms själva, så läs sidan med det i åtanke. Ser du något som är fel, mejla info@oskarostlind.se så rättar vi det.
              </p>
            </section>

            <SourceList sources={c.sources} label={`Källor om ${c.name}`} />
            <RelatedList
              links={[
                ...others.map((o) => ({ href: `/jamfor/${o.slug}`, label: `sitecms eller ${o.name}` })).slice(0, 2),
                { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js", note: "Översikt över alla alternativ." },
                { href: "/priser", label: "Priser för sitecms" },
              ]}
            />
          </div>
        </div>
      </main>
    </GuideShell>
  );
}
