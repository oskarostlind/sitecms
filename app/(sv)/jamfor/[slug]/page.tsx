import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareView } from "@/components/public/CompareView";
import { COMPARISONS, getComparison } from "@/lib/compare";
import { US_LIMITS } from "@/lib/compare/us";
import { enCompareFor } from "@/lib/compare/en";
import { hreflangAlternates } from "@/lib/seo";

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
    alternates: {
      canonical: path,
      types: { "text/markdown": `${path}.md` },
      ...(enCompareFor(c.slug) ? { languages: hreflangAlternates(path, `/en/compare/${c.slug}`) } : {}),
    },
    authors: [{ name: "Oskar Östlind", url: "/om" }],
    openGraph: { type: "article", url: path, title: c.h1, description: c.description, publishedTime: c.published, modifiedTime: c.modified },
  };
}

export default async function ComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = getComparison((await params).slug);
  if (!c) notFound();
  return (
    <CompareView
      lang="sv"
      entry={c}
      siblings={COMPARISONS}
      limits={US_LIMITS}
      guard={
        <>
          Påståenden om {c.name} bygger på {c.name}s egna sajt: dokumentation och{" "}
          {c.pricingUrl ? (
            <a className="font-medium text-brand-700 underline" href={c.pricingUrl} rel="noopener" target="_blank">
              prissida
            </a>
          ) : (
            "licens- och installationsinformation"
          )}
          , kontrollerade {c.reviewed}. Vi bygger sitecms själva, så läs sidan med det i åtanke. Ser du något som är fel, mejla info@oskarostlind.se så rättar vi det.
        </>
      }
    />
  );
}
