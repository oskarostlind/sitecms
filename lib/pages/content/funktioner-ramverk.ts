/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { FRAMEWORKS } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/ramverk",
  title: "Ramverk som fungerar med sitecms",
  h1: "Vilka ramverk fungerar med sitecms?",
  description: "sitecms har egna npm-paket för Next.js, Astro, Nuxt och SvelteKit, och kärnpaketet sitecms-js för ren JavaScript. Varje paket kopplas med ett kommando.",
  eyebrow: "Funktioner",
  schema: "Article",
  pair: { sv: "/funktioner/ramverk", en: "/en/frameworks" },
  answer: `sitecms har ett npm-paket per ramverk: ${FRAMEWORKS.map((f) => `${f.pkg} för ${f.key === "js" ? "ren JavaScript" : f.name}`).join(", ")}. Varje paket ger en typad klient och kopplas med ett kommando, till exempel \`npx sitecms-astro init\`, och miljövariabeln CMS_API_KEY.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "paket",
      heading: "Vilket paket ska jag använda?",
      blocks: [
        { type: "table", head: ["Ramverk", "Paket", "Krav", "Koppla med"], rows: FRAMEWORKS.map((f) => [f.name, `\`${f.pkg}\``, f.requires, `\`${f.init}\``]) },
      ],
    },
  ],
  faq: [
    { q: "Fungerar sitecms utan ramverk?", a: "Ja. Kärnpaketet sitecms-js är en klient utan beroenden som de andra paketen bygger på, och REST-API:t går att anropa direkt från servern." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/docs", label: "Dokumentation" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i Next.js" },
  ],
};

export default page;
