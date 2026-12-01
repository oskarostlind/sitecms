/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { FRAMEWORKS } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/lagga-till-cms-i-sveltekit",
  title: "Lägga till ett CMS i SvelteKit med sitecms",
  h1: "Hur lägger jag till ett CMS i en SvelteKit-sajt?",
  description: "Så kopplar du en SvelteKit-sajt till sitecms med npm-paketet sitecms-sveltekit: ett kommando, en miljövariabel och fält som kunden redigerar i panelen.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Installera npm-paketet \`${FRAMEWORKS.find((f) => f.key === "sveltekit")!.pkg}\` (${FRAMEWORKS.find((f) => f.key === "sveltekit")!.requires}) och kör \`${FRAMEWORKS.find((f) => f.key === "sveltekit")!.init}\` i projektets rot. Kommandot sparar API-nyckeln i miljövariabeln CMS_API_KEY och lägger till det som behövs för att hämta innehållet. Lägg sedan samma nyckel hos webbhotellet och deploya. Paketets README har alla steg.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "kom-igang",
      heading: "Hur kommer jag igång?",
      blocks: [
        { type: "code", lang: "bash", code: FRAMEWORKS.find((f) => f.key === "sveltekit")!.init },
      ],
    },
  ],
  faq: [
    { q: "Vilken version av SvelteKit krävs?", a: FRAMEWORKS.find((f) => f.key === "sveltekit")!.requires + "." },
  ],
  related: [
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
