import type { ContentPage } from "./types";
import vadArEttCms from "./content/vad-ar-ett-cms";
import forForetag from "./content/for-foretag";
import forUtvecklare from "./content/for-utvecklare";
import om from "./content/om";
import fakta from "./content/fakta";
import bastaNextjs from "./content/basta-cms-for-nextjs";
import bastaSmaforetag from "./content/basta-cms-for-smaforetag";
import forByraer from "./content/for-byraer";
import bytaWordpress from "./content/byta-wordpress-till-nextjs";
import bytaSanity from "./content/byta-sanity-till-sitecms";
import bytaHardkodad from "./content/byta-hardkodad-nextjs-till-redigerbar";
import docsLaggaTill from "./content/docs-lagga-till-cms-i-nextjs";
import docsRevalidera from "./content/docs-revalidera-innehall-utan-deploy";
import docsPreview from "./content/docs-live-forhandsgranskning-nextjs";
import docsOffert from "./content/docs-offertforfragningar-kontaktformular-nextjs";
import docsAnalytics from "./content/docs-cookiefri-besoksstatistik-nextjs";
import docsSeo from "./content/docs-seo-falt-fran-cms-generatemetadata";
import { INDUSTRY_PAGES } from "./content/branscher";

/** Sidor under /byta/<slug>. */
export const BYTA_PAGES: ContentPage[] = [bytaWordpress, bytaSanity, bytaHardkodad];
/** Tekniska hur-gör-man-sidor under /docs/<slug>, bredvid själva dokumentationen på /docs. */
export const DOCS_PAGES: ContentPage[] = [docsLaggaTill, docsRevalidera, docsPreview, docsOffert, docsAnalytics, docsSeo];
/** Branschsidor under /for/<slug>. */
export const FOR_PAGES: ContentPage[] = INDUSTRY_PAGES;

export const PAGES: ContentPage[] = [
  vadArEttCms,
  forForetag,
  forUtvecklare,
  forByraer,
  bastaNextjs,
  bastaSmaforetag,
  om,
  fakta,
  ...FOR_PAGES,
  ...BYTA_PAGES,
  ...DOCS_PAGES,
];

/** Slug utan prefix, t.ex. "byta/sanity-till-sitecms" → "sanity-till-sitecms". */
export function sectionSlugs(pages: ContentPage[], prefix: string): string[] {
  return pages.map((p) => p.slug.slice(prefix.length + 1));
}

export function getSectionPage(pages: ContentPage[], prefix: string, slug: string): ContentPage | null {
  return pages.find((p) => p.slug === `${prefix}/${slug}`) ?? null;
}

export function getPage(slug: string): ContentPage {
  const p = PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Okänd sida: ${slug}`);
  return p;
}
