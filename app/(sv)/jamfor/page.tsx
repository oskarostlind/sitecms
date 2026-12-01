import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { ByLine, DirectAnswer, RelatedList } from "@/components/public/PublicBits";
import { COMPARISONS, latestComparisonDate } from "@/lib/compare";
import { LIMITS } from "@/lib/site-facts";
import { absoluteUrl, breadcrumbJsonLd, hreflangAlternates, personJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Jämför sitecms med andra CMS",
  description:
    "Ärliga jämförelser mellan sitecms och bland annat WordPress, Sanity, Payload, Strapi, Wix, Webflow och Prismic. Med när varje alternativ passar bäst.",
  alternates: { canonical: "/jamfor", languages: hreflangAlternates("/jamfor", "/en/compare") },
};

export default function JamforIndex() {
  const modified = latestComparisonDate();
  return (
    <GuideShell active="jamfor">
      <main>
        <JsonLd
          nodes={[
            {
              "@type": "CollectionPage",
              name: "Jämför sitecms med andra CMS",
              url: absoluteUrl("/jamfor"),
              inLanguage: "sv-SE",
              dateModified: modified,
              mainEntity: {
                "@type": "ItemList",
                itemListElement: COMPARISONS.map((c, i) => ({
                  "@type": "ListItem",
                  position: i + 1,
                  url: absoluteUrl(`/jamfor/${c.slug}`),
                  name: c.h1,
                })),
              },
            },
            personJsonLd,
            breadcrumbJsonLd([
              { name: "sitecms", path: "/" },
              { name: "Jämför", path: "/jamfor" },
            ]),
          ]}
        />
        <SpaceHero planet="corner" innerClassName="pb-14 pt-8 sm:pb-20 sm:pt-10">
          <SpaceBreadcrumbs items={[{ label: "sitecms", href: "/" }, { label: "Jämför" }]} />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Jämförelser</p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl sm:leading-[1.05]">
            sitecms jämfört med andra CMS
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
            {COMPARISONS.length} ärliga jämförelser. Vi säger rakt ut när ett annat alternativ är bättre, till exempel för relationer mellan innehållstyper, GraphQL, egen drift, stora redaktioner eller visuell sidbyggnad.
          </p>
          <div className="mt-6">
            <ByLine published="2026-11-30" modified={modified} reviewedLabel="Senast granskad" />
          </div>
        </SpaceHero>
        <div className="mx-auto max-w-4xl space-y-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          <DirectAnswer label="Kort svar">
            <p>
              sitecms passar små sajter byggda i Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript, där kunden ändrar texter, bilder, nyheter och priser. Utkast, versionshistorik, upp till {LIMITS.locales} språk, enklare egna innehållstyper och egna roller ingår i alla planer (se{" "}
              <Link href="/funktioner">alla funktioner</Link>). För relationer mellan innehållstyper, GraphQL, egen drift, visuell sidbyggnad eller en panel på engelska passar andra system bättre. Hemsidebyggare som Wix, Squarespace, Webflow och Framer är en annan sorts verktyg, och jämförelserna förklarar skillnaden. Välj nedan för en jämförelse punkt för punkt, eller läs{" "}
              <Link href="/basta-cms-for-nextjs">översikten av CMS för Next.js</Link>.
            </p>
          </DirectAnswer>
          <ul className="grid gap-4 sm:grid-cols-2">
            {COMPARISONS.map((c) => (
              <li key={c.slug}>
                <Link
                  href={`/jamfor/${c.slug}`}
                  className="group flex h-full flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-brand-500/50 hover:shadow-[0_12px_32px_-16px_rgba(4,6,15,0.25)]"
                >
                  <span className="font-semibold leading-snug text-neutral-900 group-hover:text-brand-700">sitecms eller {c.name}</span>
                  <span className="mt-2 flex-1 text-sm leading-relaxed text-neutral-600">{c.summary}</span>
                  <span className="mt-3 text-xs text-neutral-500">Passar bäst: {c.bestFor}</span>
                </Link>
              </li>
            ))}
          </ul>
          <RelatedList
            links={[
              { href: "/funktioner", label: "Funktioner i sitecms" },
              { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js" },
              { href: "/basta-cms-for-smaforetag", label: "Bästa CMS för småföretag" },
              { href: "/priser", label: "Priser" },
              { href: "/guider/cms-for-nextjs-sa-valjer-du", label: "CMS för Next.js: så väljer du" },
            ]}
          />
        </div>
      </main>
    </GuideShell>
  );
}
