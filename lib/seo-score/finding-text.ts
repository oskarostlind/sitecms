/**
 * Fyndens texter på båda språken (docs/PANELSPRAK.md). `seo_scores.findings`
 * lagras på svenska; på engelska byggs texten om från fyndets `id` och `count`
 * när den visas, så att även gamla rader blir översatta.
 */

import { tx, type T, type UiText } from "@/lib/ui-lang";
import type { Finding } from "./types";

export const TITLE_MIN = 30;
export const TITLE_MAX = 60;
export const DESCRIPTION_MIN = 70;
export const DESCRIPTION_MAX = 155;
export const THIN_CONTENT_WORDS = 300;
export const STALE_POSTS_DAYS = 90;

export type FindingText = { title: UiText; detail: UiText };

/** Texten för en regel, eller null för ett okänt id (den lagrade texten visas då). */
export function findingText(id: string, count = 1): FindingText | null {
  const one = count === 1;
  switch (id) {
    case "seo.title.missing":
      return {
        title: tx(
          `${count} ${one ? "sida" : "sidor"} saknar SEO-titel`,
          `${count} ${one ? "page has" : "pages have"} no SEO title`,
        ),
        detail: tx(
          "Titeln är det Google visar som rubrik i sökresultatet.",
          "The title is what Google shows as the heading in search results.",
        ),
      };
    case "seo.title.length":
      return {
        title: tx(
          one ? "1 sida har en SEO-titel med fel längd" : `${count} sidor har SEO-titlar med fel längd`,
          one ? "1 page has an SEO title of the wrong length" : `${count} pages have SEO titles of the wrong length`,
        ),
        detail: tx(
          `Titeln bör vara ${TITLE_MIN}–${TITLE_MAX} tecken så att den inte klipps i Google.`,
          `The title should be ${TITLE_MIN}–${TITLE_MAX} characters so that Google doesn't cut it off.`,
        ),
      };
    case "seo.description.missing":
      return {
        title: tx(
          `${count} ${one ? "sida" : "sidor"} saknar SEO-beskrivning`,
          `${count} ${one ? "page has" : "pages have"} no SEO description`,
        ),
        detail: tx(
          "Beskrivningen är texten under rubriken i Google och avgör om folk klickar.",
          "The description is the text below the heading in Google and decides whether people click.",
        ),
      };
    case "seo.description.length":
      return {
        title: tx(
          one ? "1 sida har en SEO-beskrivning med fel längd" : `${count} sidor har SEO-beskrivningar med fel längd`,
          one ? "1 page has an SEO description of the wrong length" : `${count} pages have SEO descriptions of the wrong length`,
        ),
        detail: tx(
          `Beskrivningen bör vara ${DESCRIPTION_MIN}–${DESCRIPTION_MAX} tecken.`,
          `The description should be ${DESCRIPTION_MIN}–${DESCRIPTION_MAX} characters.`,
        ),
      };
    case "seo.title.duplicate":
      return {
        title: tx(
          one ? "1 sida har samma SEO-titel som en annan sida" : `${count} sidor har samma SEO-titel som andra sidor`,
          one ? "1 page has the same SEO title as another page" : `${count} pages have the same SEO title as other pages`,
        ),
        detail: tx(
          "Varje sida bör ha en egen titel så att Google kan skilja dem åt.",
          "Each page should have its own title so that Google can tell them apart.",
        ),
      };
    case "seo.pages.uncovered":
      return {
        title: tx(
          `${count} ${one ? "sida" : "sidor"} saknar SEO-inställningar`,
          `${count} ${one ? "page has" : "pages have"} no SEO settings`,
        ),
        detail: tx(
          "Sidor utan titel och beskrivning får Googles egna gissningar i sökresultatet.",
          "Pages without a title and description get Google's own guesses in search results.",
        ),
      };
    case "seo.ogimage.missing":
      return {
        title: tx("Startsidan saknar delningsbild (og-bild)", "The home page has no sharing image (OG image)"),
        detail: tx(
          "Bilden visas när sajten delas på sociala medier och i meddelanden.",
          "The image is shown when the site is shared on social media and in messages.",
        ),
      };
    case "images.alt.missing":
      return {
        title: tx(
          `${count} ${one ? "bild" : "bilder"} saknar beskrivning (alt-text)`,
          `${count} ${one ? "image has" : "images have"} no description (alt text)`,
        ),
        detail: tx(
          "Alt-texten hjälper Google att förstå bilden och läses upp för den som inte ser den.",
          "Alt text helps Google understand the image and is read aloud to people who can't see it.",
        ),
      };
    case "posts.cover.alt.missing":
      return {
        title: tx(
          one ? "1 inlägg har en omslagsbild utan alt-text" : `${count} inlägg har omslagsbilder utan alt-text`,
          one ? "1 post has a cover image without alt text" : `${count} posts have cover images without alt text`,
        ),
        detail: tx(
          "Beskriv vad omslagsbilden visar så att den räknas i bildsök.",
          "Describe what the cover image shows so that it counts in image search.",
        ),
      };
    case "content.thin":
      return {
        title: tx(
          `${count} ${one ? "sida" : "sidor"} har lite text (under ${THIN_CONTENT_WORDS} ord)`,
          `${count} ${one ? "page has" : "pages have"} little text (under ${THIN_CONTENT_WORDS} words)`,
        ),
        detail: tx(
          "Sidor med mer beskrivande text rankar bättre och svarar på fler sökningar.",
          "Pages with more descriptive text rank better and answer more searches.",
        ),
      };
    case "posts.none":
      return {
        title: tx("Sajten har inga inlägg ännu", "The site has no posts yet"),
        detail: tx(
          "Nyheter och projekt ger Google nytt innehåll att indexera.",
          "News and projects give Google new content to index.",
        ),
      };
    case "posts.stale":
      return {
        title: tx(
          `Inget inlägg publicerat de senaste ${STALE_POSTS_DAYS} dagarna`,
          `No post published in the last ${STALE_POSTS_DAYS} days`,
        ),
        detail: tx(
          "Regelbundna inlägg visar Google att sajten lever.",
          "Regular posts show Google that the site is active.",
        ),
      };
    default:
      return null;
  }
}

/** Fyndet på panelens språk. Svenska lämnas exakt som det är lagrat. */
export function localizeFinding(finding: Finding, t: T): Finding {
  if (t.lang === "sv") return finding;
  const text = findingText(finding.id, finding.count);
  if (!text) return finding;
  return { ...finding, title: t(text.title), ...(finding.detail ? { detail: t(text.detail) } : {}) };
}
