import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { ByLine, DirectAnswer, RelatedList } from "@/components/public/PublicBits";
import { BYTA_PAGES } from "@/lib/pages";
import { absoluteUrl, breadcrumbJsonLd, personJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Byta till ett CMS för Next.js",
  description:
    "Guider för dig som vill byta till Next.js och sitecms: från WordPress, från Sanity eller från en sajt med hårdkodade texter. Utan löfte om automatisk import.",
  alternates: { canonical: "/byta" },
};

export default function BytaIndex() {
  const modified = BYTA_PAGES.map((p) => p.modified).sort().at(-1) ?? "2026-11-30";
  return (
    <main>
      <JsonLd
        nodes={[
          {
            "@type": "CollectionPage",
            name: "Byta till ett CMS för Next.js",
            url: absoluteUrl("/byta"),
            inLanguage: "sv-SE",
            dateModified: modified,
            mainEntity: {
              "@type": "ItemList",
              itemListElement: BYTA_PAGES.map((p, i) => ({
                "@type": "ListItem",
                position: i + 1,
                url: absoluteUrl(`/${p.slug}`),
                name: p.h1,
              })),
            },
          },
          personJsonLd,
          breadcrumbJsonLd([
            { name: "sitecms", path: "/" },
            { name: "Byta", path: "/byta" },
          ]),
        ]}
      />
      <SpaceHero planet="corner" innerClassName="pb-14 pt-8 sm:pb-20 sm:pt-10">
        <SpaceBreadcrumbs items={[{ label: "sitecms", href: "/" }, { label: "Byta" }]} />
        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Byta CMS</p>
        <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl sm:leading-[1.05]">
          Byta till Next.js och sitecms
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-ink-muted">
          Steg för steg, utan löfte om automatisk import. Du flyttar innehållet för hand, och guiderna visar vad som behöver hända och i vilken ordning.
        </p>
        <div className="mt-6">
          <ByLine published="2026-11-30" modified={modified} />
        </div>
      </SpaceHero>
      <div className="mx-auto max-w-4xl space-y-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
        <DirectAnswer label="Kort svar">
          <p>
            Det finns ingen import som flyttar en sajt åt dig. Du bygger sidorna i Next.js, deklarerar fälten i en konfigurationsfil, kopplar sajten med ett kommando och lägger in innehållet. Guiderna utgår från Next.js, men stegen är desamma med paketen för Astro, Nuxt och SvelteKit, se{" "}
            <Link href="/funktioner/ramverk">ramverk</Link>. Välj var du kommer ifrån nedan. Är du osäker på om du ska byta alls, läs{" "}
            <Link href="/jamfor">jämförelserna</Link>.
          </p>
        </DirectAnswer>
        <ul className="grid gap-4 sm:grid-cols-2">
          {BYTA_PAGES.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/${p.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-brand-500/50 hover:shadow-[0_12px_32px_-16px_rgba(4,6,15,0.25)]"
              >
                <span className="font-semibold leading-snug text-neutral-900 group-hover:text-brand-700">{p.h1}</span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-neutral-600">{p.description}</span>
              </Link>
            </li>
          ))}
        </ul>
        <RelatedList
          links={[
            { href: "/jamfor", label: "Jämför sitecms med andra CMS" },
            { href: "/funktioner", label: "Funktioner i sitecms" },
            { href: "/docs", label: "Dokumentation" },
            { href: "/priser", label: "Priser" },
          ]}
        />
      </div>
    </main>
  );
}
