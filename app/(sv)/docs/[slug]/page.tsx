import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentPageView } from "@/components/public/ContentPageView";
import { pageMetadata } from "@/lib/pages/meta";
import { DOCS_PAGES, getSectionPage, sectionSlugs } from "@/lib/pages";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return sectionSlugs(DOCS_PAGES, "docs").map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getSectionPage(DOCS_PAGES, "docs", (await params).slug);
  return page ? pageMetadata(page) : {};
}

export default async function Page({ params }: Props) {
  const page = getSectionPage(DOCS_PAGES, "docs", (await params).slug);
  if (!page) notFound();
  return (
    <ContentPageView
      page={page}
      trail={[{ label: "sitecms", href: "/" }, { label: "Dokumentation", href: "/docs" }, { label: page.title }]}
    />
  );
}
