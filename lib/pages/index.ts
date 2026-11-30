import type { ContentPage } from "./types";
import vadArEttCms from "./content/vad-ar-ett-cms";
import forForetag from "./content/for-foretag";
import forUtvecklare from "./content/for-utvecklare";
import om from "./content/om";
import fakta from "./content/fakta";
import bastaNextjs from "./content/basta-cms-for-nextjs";
import bastaSmaforetag from "./content/basta-cms-for-smaforetag";

export const PAGES: ContentPage[] = [vadArEttCms, forForetag, forUtvecklare, bastaNextjs, bastaSmaforetag, om, fakta];

export function getPage(slug: string): ContentPage {
  const p = PAGES.find((x) => x.slug === slug);
  if (!p) throw new Error(`Okänd sida: ${slug}`);
  return p;
}
