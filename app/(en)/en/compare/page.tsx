import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { ByLine, DirectAnswer, RelatedList, UI } from "@/components/public/PublicBits";
import { EN_COMPARISONS, latestEnComparisonDate } from "@/lib/compare/en";
import { LIMITS } from "@/lib/site-facts";
import { absoluteUrl, breadcrumbJsonLd, hreflangAlternates, personJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

const NUMBER_WORDS = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"];
const COMPARISON_COUNT = NUMBER_WORDS[EN_COMPARISONS.length] ?? String(EN_COMPARISONS.length);

export const metadata: Metadata = {
  title: "Compare sitecms with other CMSs",
  description:
    "Honest comparisons of sitecms with Sanity, Payload, Strapi, Contentful, Storyblok, Prismic, DatoCMS, Directus, TinaCMS and Decap CMS, and when each fits better.",
  alternates: { canonical: "/en/compare", languages: hreflangAlternates("/jamfor", "/en/compare") },
  openGraph: { locale: "en_US" },
};

export default function CompareIndex() {
  const modified = latestEnComparisonDate();
  const t = UI.en;
  return (
    <GuideShell active="jamfor" locale="en">
      <main>
        <JsonLd
          nodes={[
            {
              "@type": "CollectionPage",
              name: "Compare sitecms with other CMSs",
              url: absoluteUrl("/en/compare"),
              inLanguage: "en",
              dateModified: modified,
              mainEntity: {
                "@type": "ItemList",
                itemListElement: EN_COMPARISONS.map((c, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  url: absoluteUrl(`/en/compare/${c.slug}`),
                  name: c.h1,
                })),
              },
            },
            personJsonLd,
            breadcrumbJsonLd([
              { name: "sitecms", path: "/en" },
              { name: "Compare", path: "/en/compare" },
            ]),
          ]}
        />
        <SpaceHero planet="corner" innerClassName="pb-14 pt-8 sm:pb-20 sm:pt-10">
          <SpaceBreadcrumbs label={t.crumbs} items={[{ label: "sitecms", href: "/en" }, { label: "Compare" }]} />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Comparisons</p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl sm:leading-[1.05]">
            sitecms compared with other CMSs
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
            {COMPARISON_COUNT} honest comparisons. We say plainly when another option is better, for example for relations between content types, GraphQL, self-hosting, large editorial teams or support in English.
          </p>
          <div className="mt-6">
            <ByLine published="2026-11-30" modified={modified} reviewedLabel="Last reviewed" lang="en" />
          </div>
        </SpaceHero>
        <div className="mx-auto max-w-4xl space-y-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          <DirectAnswer label={t.answer}>
            <p>
              sitecms fits small sites built with Next.js, Astro, Nuxt, SvelteKit or plain JavaScript, where the customer changes text, images, news and prices, and where Swedish or English is fine for the panel. Drafts, version history, up to {LIMITS.locales} content languages, simpler custom content types and custom roles are in every plan (see{" "}
              <Link href="/en/features">all features</Link>). For relations between content types, GraphQL, self-hosting, visual page building or support in English, other systems fit better. The Swedish site has{" "}
              <Link href="/jamfor">more comparisons</Link>, including Wix, Webflow and WordPress.
            </p>
          </DirectAnswer>
          <ul className="grid gap-4 sm:grid-cols-2">
            {EN_COMPARISONS.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/en/compare/${c.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-brand-500/50 hover:shadow-[0_12px_32px_-16px_rgba(4,6,15,0.25)]"
                >
                  <span className="font-semibold leading-snug text-neutral-900 group-hover:text-brand-700">sitecms or {c.name}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-neutral-600">{c.summary}</span>
                  <span className="mt-3 text-xs text-neutral-500">Best for: {c.bestFor}</span>
                </Link>
              </li>
            ))}
          </ul>
          <RelatedList
            title={t.related}
            links={[
              { href: "/en/features", label: "Features" },
              { href: "/en/frameworks", label: "Frameworks" },
              { href: "/en/pricing", label: "Pricing" },
              { href: "/en/what-is-sitecms", label: "What is sitecms?" },
              { href: "/en/docs", label: "Documentation" },
            ]}
          />
        </div>
      </main>
    </GuideShell>
  );
}
