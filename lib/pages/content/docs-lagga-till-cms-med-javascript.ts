/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { FRAMEWORKS } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/lagga-till-cms-med-javascript",
  title: "Lägga till ett CMS med ren JavaScript",
  h1: "Hur hämtar jag innehåll från sitecms utan ramverk?",
  description: "Så hämtar du innehåll från sitecms med kärnpaketet sitecms-js: en typad klient utan beroenden, för sajter utan Next.js, Astro, Nuxt eller SvelteKit.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kärnpaketet \`sitecms-js\` är en typad klient utan beroenden som de andra paketen bygger på. Kör \`${FRAMEWORKS.find((f) => f.key === "js")!.init}\` i projektets rot, lägg API-nyckeln i miljövariabeln CMS_API_KEY och hämta innehållet på servern med \`createSitecms()\` och \`getContent()\`. Nyckeln ska aldrig skickas till webbläsaren.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "kom-igang",
      heading: "Hur kommer jag igång?",
      blocks: [
        { type: "code", lang: "bash", code: FRAMEWORKS.find((f) => f.key === "js")!.init },
      ],
    },
  ],
  faq: [
    { q: "Kan jag anropa API:t direkt?", a: "Ja. REST-API:t tar emot headern x-api-key och svarar med JSON. Anropa det bara från servern, så att nyckeln inte syns i webbläsaren." },
  ],
  related: [
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
