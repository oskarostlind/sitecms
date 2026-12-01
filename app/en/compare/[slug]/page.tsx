import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompareView } from "@/components/public/CompareView";
import { EN_COMPARISONS, enCompareFor, US_LIMITS_EN } from "@/lib/compare/en";
import { hreflangAlternates } from "@/lib/seo";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return EN_COMPARISONS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = enCompareFor((await params).slug);
  if (!c) return {};
  const path = `/en/compare/${c.slug}`;
  return {
    title: c.title,
    description: c.description,
    alternates: { canonical: path, languages: hreflangAlternates(`/jamfor/${c.slug}`, path) },
    authors: [{ name: "Oskar Östlind", url: "/om" }],
    openGraph: { type: "article", url: path, locale: "en_US", title: c.h1, description: c.description, publishedTime: c.published, modifiedTime: c.modified },
  };
}

export default async function EnglishComparePage({ params }: { params: Promise<{ slug: string }> }) {
  const c = enCompareFor((await params).slug);
  if (!c) notFound();
  return (
    <CompareView
      lang="en"
      entry={c}
      siblings={EN_COMPARISONS}
      limits={US_LIMITS_EN}
      guard={
        <>
          Claims about {c.name} are based on {c.name}&apos;s own site: documentation and{" "}
          {c.pricingUrl ? (
            <a className="font-medium text-brand-700 underline" href={c.pricingUrl} rel="noopener" target="_blank">
              pricing page
            </a>
          ) : (
            "licence and installation information"
          )}
          , checked {c.reviewed}. We build sitecms ourselves, so read this page with that in mind. If you see something wrong, email info@oskarostlind.se and we will correct it.
        </>
      }
    />
  );
}
