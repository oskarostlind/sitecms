import type { GuideBlock, GuideFaq, GuideSection, GuideSource } from "../guides/types";

export type { GuideBlock, GuideFaq, GuideSection, GuideSource };

export type RelatedLink = { href: string; label: string; note?: string };

/**
 * En fristående innehållssida (hörnstenar, /om, /fakta, "bästa CMS för …").
 * Renderas av components/public/ContentPageView och finns även som markdown
 * i /llms-full.txt. Inline-markup som i guiderna: **fet**, `kod`, [text](url).
 */
export type ContentPage = {
  /** Sökväg utan slash, t.ex. "vad-ar-ett-cms". */
  slug: string;
  /** <title> utan suffix, max 50 tecken. */
  title: string;
  h1: string;
  /** Meta description, 110-160 tecken. */
  description: string;
  /** Eyebrow över rubriken. */
  eyebrow: string;
  /** Fristående svar på sidans huvudfråga, 40-60 ord. Visas överst och är det en AI ska kunna citera. */
  answer: string;
  published: string;
  modified: string;
  sections: GuideSection[];
  faq: GuideFaq[];
  sources?: GuideSource[];
  related: RelatedLink[];
  /** Språk. Standard svenska. Engelska sidor har slug "en/…". */
  lang?: "sv" | "en";
  /** hreflang-par: sökvägar (med inledande /) till svenska och engelska motsvarigheten. */
  pair?: { sv: string; en: string };
  /** JSON-LD-typ för huvudnoden. */
  schema?: "Article" | "AboutPage" | "WebPage";
  cta?: { title: string; text: string; primary: { href: string; label: string }; secondary?: { href: string; label: string } };
};
