/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/hamta-egna-innehallstyper-api",
  title: "Hämta egna innehållstyper via API:t",
  h1: "Hur hämtar jag egna innehållstyper från sitecms?",
  description: "Så hämtar du poster i egna innehållstyper (samlingar) från sitecms: deklarationen i sitecms.config, getEntries och getEntry och REST-API:ts collections-routes.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: "Samlingarna deklareras i sitecms.config och skapas i panelen när sync körs. Kundsajten hämtar publicerade poster med getEntries(samling) och en enskild post med getEntry(samling, slug eller id), eller direkt från REST-API:ts routes under /collections. Bara publicerade poster lämnas ut.",
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "api",
      heading: "Vilka routes finns?",
      blocks: [
        { type: "ul", items: ["`GET /api/v1/site/collections`: alla samlingar.", "`GET /api/v1/site/collections/<nyckel>`: publicerade poster, med `limit` och `offset`.", "`GET /api/v1/site/collections/<nyckel>/<slug eller id>`: en post, 404 om den inte finns."] },
      ],
    },
  ],
  faq: [
    { q: "Hur många poster hämtas åt gången?", a: "Standard är 100 poster per anrop och högst 200. Använd offset för att bläddra." },
  ],
  related: [
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
