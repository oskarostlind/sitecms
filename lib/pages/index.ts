import type { ContentPage } from "./types";
import vadArEttCms from "./content/vad-ar-ett-cms";
import forForetag from "./content/for-foretag";
import forUtvecklare from "./content/for-utvecklare";
import om from "./content/om";
import fakta from "./content/fakta";
import bastaNextjs from "./content/basta-cms-for-nextjs";
import bastaSmaforetag from "./content/basta-cms-for-smaforetag";
import bastaAstro from "./content/basta-cms-for-astro";
import bastaNuxt from "./content/basta-cms-for-nuxt";
import bastaSvelteKit from "./content/basta-cms-for-sveltekit";
import forIndex from "./content/for-index";
import forByraer from "./content/for-byraer";
import hobbyprojekt from "./content/cms-for-hobbyprojekt";
import bytaWordpress from "./content/byta-wordpress-till-nextjs";
import bytaSanity from "./content/byta-sanity-till-sitecms";
import bytaHardkodad from "./content/byta-hardkodad-nextjs-till-redigerbar";
import docsLaggaTill from "./content/docs-lagga-till-cms-i-nextjs";
import docsRevalidera from "./content/docs-revalidera-innehall-utan-deploy";
import docsPreview from "./content/docs-live-forhandsgranskning-nextjs";
import docsOffert from "./content/docs-offertforfragningar-kontaktformular-nextjs";
import docsAnalytics from "./content/docs-cookiefri-besoksstatistik-nextjs";
import docsSeo from "./content/docs-seo-falt-fran-cms-generatemetadata";
import docsAstro from "./content/docs-lagga-till-cms-i-astro";
import docsNuxt from "./content/docs-lagga-till-cms-i-nuxt";
import docsSvelteKit from "./content/docs-lagga-till-cms-i-sveltekit";
import docsJavascript from "./content/docs-lagga-till-cms-med-javascript";
import docsCollections from "./content/docs-hamta-egna-innehallstyper-api";
import docsLocale from "./content/docs-flera-sprak-locale-api";
import docsDrafts from "./content/docs-utkast-och-forhandsgranskning";
import docsRoles from "./content/docs-roller-och-behorigheter";
import funktioner from "./content/funktioner-index";
import funkUtkast from "./content/funktioner-utkast-och-publicering";
import funkSchema from "./content/funktioner-schemalagd-publicering";
import funkHistorik from "./content/funktioner-versionshistorik";
import funkSprak from "./content/funktioner-flera-sprak";
import funkInnehallstyper from "./content/funktioner-egna-innehallstyper";
import funkRoller from "./content/funktioner-roller-och-behorigheter";
import funkRamverk from "./content/funktioner-ramverk";
import { INDUSTRY_PAGES } from "./content/branscher";

/** Sidor under /byta/<slug>. */
export const BYTA_PAGES: ContentPage[] = [bytaWordpress, bytaSanity, bytaHardkodad];
/** Datum då indexsidan /byta senast ändrades i sak (sidan och sitemap). */
export const BYTA_INDEX_MODIFIED = "2026-12-21";
/** Tekniska hur-gör-man-sidor under /docs/<slug>, bredvid själva dokumentationen på /docs. */
export const DOCS_PAGES: ContentPage[] = [
  docsLaggaTill,
  docsAstro,
  docsNuxt,
  docsSvelteKit,
  docsJavascript,
  docsRevalidera,
  docsPreview,
  docsDrafts,
  docsCollections,
  docsLocale,
  docsRoles,
  docsOffert,
  docsAnalytics,
  docsSeo,
];
/** Indexsidan /funktioner. */
export const FEATURES_INDEX: ContentPage = funktioner;
/** Funktionssidor under /funktioner/<slug>, i samma ordning som RELEASE_FEATURES i lib/site-facts.ts. */
export const FEATURE_PAGES: ContentPage[] = [funkUtkast, funkSchema, funkHistorik, funkSprak, funkInnehallstyper, funkRoller, funkRamverk];
/** Indexsidan /for (branschöversikt). */
export const FOR_INDEX: ContentPage = forIndex;
/** Branschsidor under /for/<slug>. */
export const FOR_PAGES: ContentPage[] = INDUSTRY_PAGES;
/** "Bästa CMS för <ramverk>": egna routes, en per ramverk (app/(sv)/basta-cms-for-*). */
export const FRAMEWORK_PAGES: ContentPage[] = [bastaNextjs, bastaAstro, bastaNuxt, bastaSvelteKit];

export const PAGES: ContentPage[] = [
  vadArEttCms,
  forForetag,
  forUtvecklare,
  forByraer,
  ...FRAMEWORK_PAGES,
  bastaSmaforetag,
  hobbyprojekt,
  om,
  fakta,
  FEATURES_INDEX,
  ...FEATURE_PAGES,
  FOR_INDEX,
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
