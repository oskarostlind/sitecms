import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ContentPageView } from "@/components/public/ContentPageView";
import { pageMetadata } from "@/lib/pages/meta";
import { FOR_PAGES, getSectionPage, sectionSlugs } from "@/lib/pages";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return sectionSlugs(FOR_PAGES, "for").map((slug) => ({ slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = getSectionPage(FOR_PAGES, "for", (await params).slug);
  return page ? pageMetadata(page) : {};
}

export default async function Page({ params }: Props) {
  const page = getSectionPage(FOR_PAGES, "for", (await params).slug);
  if (!page) notFound();
  return (
    <ContentPageView
      page={page}
      trail={[{ label: "sitecms", href: "/" }, { label: "Branscher", href: "/for" }, { label: page.title }]}
    />
  );
}
