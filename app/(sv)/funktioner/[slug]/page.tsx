import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentPageView } from "@/components/public/ContentPageView";
import { pageMetadata } from "@/lib/pages/meta";
import { FEATURE_PAGES, getSectionPage, sectionSlugs } from "@/lib/pages";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return sectionSlugs(FEATURE_PAGES, "funktioner").map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getSectionPage(FEATURE_PAGES, "funktioner", (await params).slug);
  return page ? pageMetadata(page) : {};
}

export default async function Page({ params }: Props) {
  const page = getSectionPage(FEATURE_PAGES, "funktioner", (await params).slug);
  if (!page) notFound();
  return (
    <ContentPageView
      page={page}
      trail={[{ label: "sitecms", href: "/" }, { label: "Funktioner", href: "/funktioner" }, { label: page.title }]}
    />
  );
}
