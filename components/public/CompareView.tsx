import { JsonLd } from "@/components/JsonLd";
import { Block, prose } from "@/components/guides/GuideArticle";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { RichText } from "@/components/guides/RichText";
import { ByLine, DirectAnswer, FaqList, RelatedList, SourceList, TrialCta, UI, type Lang } from "@/components/public/PublicBits";
import { TRIAL_DAYS } from "@/lib/billing/plans";
import type { CompareEntry } from "@/lib/compare/types";
import { plainText } from "@/lib/guides/text";
import { articleJsonLd, breadcrumbJsonLd, faqJsonLd, personJsonLd } from "@/lib/seo";

const T = {
  sv: {
    base: "/jamfor",
    home: "/",
    indexLabel: "Jämför",
    eyebrow: "Jämförelse",
    answer: "Direkt svar",
    reviewed: "Senast granskad",
    tableH: (n: string) => `Hur skiljer sig ${n} och sitecms åt?`,
    caption: (n: string, d: string) =>
      `Uppgifterna om ${n} kommer från deras egna sajt och granskades ${d}. Belopp anges inte här eftersom de ändras: se prissidan.`,
    chooseH: "Vilket ska jag välja?",
    chooseThem: (n: string) => `Välj ${n} om`,
    chooseUs: "Välj sitecms om",
    limitsH: "Vad gör sitecms inte?",
    ctaTitle: "Prova sitecms på en riktig sajt",
    ctaText: "Alla funktioner i alla planer, och inget kort under provperioden. Passar det inte, har du förlorat en eftermiddag.",
    howH: "Så har vi granskat",
    sourcesLabel: (n: string) => `Källor om ${n}`,
    related: (n: string) => `sitecms eller ${n}`,
    overview: { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js", note: "Översikt över alla alternativ." },
    pricing: { href: "/priser", label: "Priser för sitecms" },
    features: { href: "/funktioner", label: "Funktioner i sitecms" },
  },
  en: {
    base: "/en/compare",
    home: "/en",
    indexLabel: "Compare",
    eyebrow: "Comparison",
    answer: "Direct answer",
    reviewed: "Last reviewed",
    tableH: (n: string) => `How do ${n} and sitecms differ?`,
    caption: (n: string, d: string) =>
      `The facts about ${n} come from ${n}'s own site and were reviewed ${d}. Amounts are not given here because they change: see their pricing page.`,
    chooseH: "Which should I choose?",
    chooseThem: (n: string) => `Choose ${n} if`,
    chooseUs: "Choose sitecms if",
    limitsH: "What does sitecms not do?",
    ctaTitle: "Try sitecms on a real site",
    ctaText: `All features in every plan, and no card during the ${TRIAL_DAYS}-day trial. Note that the panel and support are in Swedish.`,
    howH: "How we reviewed this",
    sourcesLabel: (n: string) => `Sources about ${n}`,
    related: (n: string) => `sitecms or ${n}`,
    overview: { href: "/en/compare", label: "All comparisons", note: "sitecms against other CMSs." },
    pricing: { href: "/en/pricing", label: "sitecms pricing" },
    features: { href: "/en/features", label: "sitecms features" },
  },
} as const;

/**
 * Jämförelsesida, delad av /jamfor/[slug] (sv) och /en/compare/[slug] (en).
 * `siblings` är de andra jämförelserna i samma språk.
 */
export function CompareView({
  lang,
  entry: c,
  siblings,
  limits,
  guard,
}: {
  lang: Lang;
  entry: CompareEntry;
  siblings: CompareEntry[];
  limits: readonly string[];
  /** Raden om hur granskningen gjordes, med länk till prissidan där den finns. */
  guard?: React.ReactNode;
}) {
  const t = T[lang];
  const ui = UI[lang];
  const path = `${t.base}/${c.slug}`;
  const others = siblings.filter((x) => x.slug !== c.slug).slice(0, 4);
  const card = "rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)]";

  return (
    <GuideShell active="jamfor" locale={lang}>
      <main>
        <JsonLd
          nodes={[
            articleJsonLd({ path, headline: c.h1, description: c.description, published: c.published, modified: c.modified, lang }),
            personJsonLd,
            faqJsonLd(path, c.faq, plainText),
            breadcrumbJsonLd([
              { name: "sitecms", path: t.home },
              { name: t.indexLabel, path: t.base },
              { name: c.title, path },
            ]),
          ]}
        />
        <SpaceHero innerClassName="pb-12 pt-8 sm:pb-16 sm:pt-10">
          <SpaceBreadcrumbs
            label={ui.crumbs}
            items={[{ label: "sitecms", href: t.home }, { label: t.indexLabel, href: t.base }, { label: c.title }]}
          />
          <header className="mt-8 max-w-3xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">{t.eyebrow}</p>
            <h1 className="text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-[2.6rem] sm:leading-[1.1]">{c.h1}</h1>
            <ByLine published={c.published} modified={c.reviewed} reviewedLabel={t.reviewed} lang={lang} />
          </header>
        </SpaceHero>

        <div className="mx-auto max-w-4xl px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          <DirectAnswer label={t.answer}>
            <p>
              <RichText text={c.answer} />
            </p>
          </DirectAnswer>

          <div className="mt-12 space-y-12">
            <section id="tabell" aria-labelledby="tabell-h" className="scroll-mt-28">
              <h2 id="tabell-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
                {t.tableH(c.name)}
              </h2>
              <div className={`mt-4 ${prose}`}>
                <Block
                  block={{
                    type: "table",
                    caption: t.caption(c.name, c.reviewed),
                    head: ["", c.name, "sitecms"],
                    rows: c.rows.map((r) => [r.aspect, r.them, r.us]),
                  }}
                />
              </div>
            </section>

            <section id="valj" aria-labelledby="valj-h" className="scroll-mt-28">
              <h2 id="valj-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
                {t.chooseH}
              </h2>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className={card}>
                  <h3 className="text-base font-semibold text-neutral-900">{t.chooseThem(c.name)}</h3>
                  <ul className={`mt-3 list-disc space-y-1.5 pl-5 marker:text-neutral-400 ${prose} text-[15px]`}>
                    {c.chooseThem.map((x) => (
                      <li key={x}>
                        <RichText text={x} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={`${card} border-l-4 border-l-brand-500`}>
                  <h3 className="text-base font-semibold text-neutral-900">{t.chooseUs}</h3>
                  <ul className={`mt-3 list-disc space-y-1.5 pl-5 marker:text-brand-500 ${prose} text-[15px]`}>
                    {c.chooseUs.map((x) => (
                      <li key={x}>
                        <RichText text={x} />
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
                {t.limitsH}
              </h2>
              <ul className={`mt-4 list-disc space-y-1.5 pl-6 marker:text-neutral-400 ${prose}`}>
                {limits.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            </section>

            <FaqList faq={c.faq} title={ui.faq} />

            <TrialCta
              title={t.ctaTitle}
              text={t.ctaText}
              primary={{ href: lang === "en" ? "/signup?lang=en" : "/signup", label: ui.trial }}
              secondary={{ href: t.pricing.href, label: ui.prices }}
            />

            <section aria-labelledby="granskning-h" className="rounded-2xl border border-neutral-200 bg-white p-5 text-sm text-neutral-600">
              <h2 id="granskning-h" className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
                {t.howH}
              </h2>
              <p className="mt-2">{guard}</p>
            </section>

            <SourceList sources={c.sources} label={t.sourcesLabel(c.name)} />
            <RelatedList
              title={ui.related}
              links={[
                ...others.map((o) => ({ href: `${t.base}/${o.slug}`, label: t.related(o.name) })).slice(0, 2),
                t.overview,
                t.features,
                t.pricing,
              ]}
            />
          </div>
        </div>
      </main>
    </GuideShell>
  );
}
