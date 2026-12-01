/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner",
  title: "Funktioner i sitecms",
  h1: "Vad kan sitecms? Alla funktioner",
  description: "Funktionerna i sitecms: utkast och publicering, schemaläggning, versionshistorik, flera språk, egna innehållstyper, egna roller och fem ramverk.",
  eyebrow: "Funktioner",
  schema: "WebPage",
  pair: { sv: "/funktioner", en: "/en/features" },
  answer: `sitecms låter kunden redigera texter, bilder, inlägg, tjänster och SEO på sin hemsida. Release 1.0 lägger till ${RELEASE_FEATURES.map((f) => f.name.toLowerCase()).join(", ")}. Alla funktioner ingår i alla planer, och planerna skiljer sig bara i hur många sajter kontot får ha.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "nya-i-1-0",
      heading: "Vilka funktioner kom i release 1.0?",
      blocks: [
        { type: "ul", items: RELEASE_FEATURES.map((f) => `[${f.name}](/funktioner/${f.slug}): ${f.summary}`) },
      ],
    },
  ],
  faq: [
    { q: "Kostar de nya funktionerna extra?", a: "Nej. Alla funktioner ingår i alla planer. Planerna skiljer sig bara i antal sajter." },
  ],
  related: [
    { href: "/priser", label: "Priser" },
    { href: "/docs", label: "Dokumentation" },
    { href: "/fakta", label: "Fakta om sitecms" },
  ],
};

export default page;
