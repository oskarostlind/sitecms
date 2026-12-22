import type { Metadata } from "next";
import { Check } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { PricingCards } from "@/components/public/PricingCards";
import { ByLine, FaqList, RelatedList, TrialCta, UI } from "@/components/public/PublicBits";
import { TRIAL_DAYS, TRIAL_MAX_SITES } from "@/lib/billing/plans";
import { EN_AFTER_TRIAL, EN_ENTITY_DESCRIPTION, EN_INCLUDED, EN_LANGUAGE_NOTE, enFeatureList } from "@/lib/en/facts";
import { EN_PRICING_FAQ, enPricingAnswer } from "@/lib/en/pricing";
import { plainText } from "@/lib/guides/text";
import {
  absoluteUrl,
  aggregateOfferJsonLd,
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  hreflangAlternates,
  personJsonLd,
  SITE_NAME,
  SITE_URL,
} from "@/lib/seo";
import { LAUNCH_DATE, PRICING_MODIFIED } from "@/lib/site-facts";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Pricing: 30 days free, no card",
  description:
    "sitecms pricing: three plans by number of sites, every feature in every plan, prices in SEK. 30 days free without a card, no contract and no VAT on top.",
  alternates: { canonical: "/en/pricing", languages: hreflangAlternates("/priser", "/en/pricing") },
  openGraph: { type: "website", url: "/en/pricing", locale: "en_US", title: "sitecms pricing", description: "Three plans by number of sites. 30 days free, no card." },
};

export default function PricingPage() {
  const t = UI.en;
  return (
    <GuideShell active="priser" locale="en">
      <main>
        <JsonLd
          nodes={[
            {
              "@type": "SoftwareApplication",
              "@id": `${SITE_URL}/en/pricing#software`,
              name: SITE_NAME,
              url: absoluteUrl("/en/pricing"),
              applicationCategory: "BusinessApplication",
              operatingSystem: "Web",
              inLanguage: "en",
              description: EN_ENTITY_DESCRIPTION,
              featureList: enFeatureList(),
              offers: aggregateOfferJsonLd(),
              publisher: { "@id": `${SITE_URL}/#organization` },
            },
            articleJsonLd({
              path: "/en/pricing",
              headline: "sitecms pricing",
              description: enPricingAnswer(),
              published: LAUNCH_DATE,
              modified: PRICING_MODIFIED,
              type: "WebPage",
              lang: "en",
            }),
            personJsonLd,
            faqJsonLd("/en/pricing", EN_PRICING_FAQ, plainText),
            breadcrumbJsonLd([
              { name: "sitecms", path: "/en" },
              { name: "Pricing", path: "/en/pricing" },
            ]),
          ]}
        />
        <SpaceHero planet="corner" innerClassName="pb-14 pt-8 sm:pb-20 sm:pt-10">
          <SpaceBreadcrumbs label={t.crumbs} items={[{ label: "sitecms", href: "/en" }, { label: "Pricing" }]} />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Pricing</p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl sm:leading-[1.05]">
            What does sitecms cost?
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink-muted">{enPricingAnswer()}</p>
          <div className="mt-6">
            <ByLine published={LAUNCH_DATE} modified={PRICING_MODIFIED} lang="en" />
          </div>
          <div className="mt-10">
            <PricingCards lang="en" />
          </div>
          <p className="mt-6 text-sm text-ink-muted">
            Need more than 20 sites?{" "}
            <a className="font-medium text-brand-300 underline underline-offset-2" href="mailto:info@oskarostlind.se">
              Email us
            </a>
            .
          </p>
        </SpaceHero>

        <div className="mx-auto max-w-4xl space-y-14 px-4 pb-16 pt-12 sm:px-6">
          <section id="language" aria-labelledby="language-h" className="scroll-mt-28 rounded-2xl border border-neutral-200 border-l-4 border-l-brand-500 bg-white p-5">
            <h2 id="language-h" className="text-lg font-semibold text-neutral-900">
              Before you start: language and market
            </h2>
            <p className="mt-2 text-[16px] leading-relaxed text-neutral-700">{EN_LANGUAGE_NOTE}</p>
          </section>

          <section id="included" aria-labelledby="included-h" className="scroll-mt-28">
            <h2 id="included-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
              What is included in every plan?
            </h2>
            <p className="mt-2 text-neutral-600">
              The plans differ only in the number of sites. Everything else, including every limit, is the same. See the <a className="font-medium text-brand-700 underline underline-offset-2" href="/en/features">feature list</a> for the details.
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {EN_INCLUDED.map((f) => (
                <li key={f} className="flex gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 text-[15px] text-neutral-700">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" />
                  {f}
                </li>
              ))}
            </ul>
          </section>

          <section id="trial" aria-labelledby="trial-h" className="scroll-mt-28">
            <h2 id="trial-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
              {TRIAL_DAYS} days free, no card. What happens after?
            </h2>
            <div className="mt-3 max-w-3xl space-y-3 text-[16.5px] leading-[1.75] text-neutral-700">
              <p>
                You create an account and get every feature for {TRIAL_DAYS} days, with up to {TRIAL_MAX_SITES} sites. You enter no payment details.
              </p>
              <p>{EN_AFTER_TRIAL} Nothing is deleted, and you can choose a plan whenever you like.</p>
            </div>
          </section>

          <FaqList faq={EN_PRICING_FAQ} title={t.faq} />

          <TrialCta
            title="Try it on a real customer site"
            text={`${TRIAL_DAYS} days, every feature and no card. Connect a site with one command and invite the customer. The panel is in Swedish or English.`}
            primary={{ href: "/signup?lang=en", label: t.trial }}
            secondary={{ href: "/en/docs", label: "Read the docs" }}
          />

          <RelatedList
            title={t.related}
            links={[
              { href: "/en/features", label: "Every feature", note: "Drafts, scheduling, history, languages, content types and roles." },
              { href: "/en/frameworks", label: "Frameworks", note: "Next.js, Astro, Nuxt, SvelteKit and plain JavaScript." },
              { href: "/en/compare", label: "Compare with other CMSs", note: "Honest comparisons, including when others fit better." },
              { href: "/en/what-is-sitecms", label: "What is sitecms?", note: "The key facts in one table." },
              { href: "/en", label: "sitecms in English" },
            ]}
          />
        </div>
      </main>
    </GuideShell>
  );
}
