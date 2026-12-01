/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/utkast-och-forhandsgranskning",
  title: "Utkast och förhandsgranskning för utvecklare",
  h1: "Hur fungerar utkast och förhandsgranskning för utvecklaren?",
  description: "Vad utkastläget i sitecms betyder för kundsajten: API:t lämnar bara ut publicerat innehåll, förhandsgranskningen visar utkastet och webhooken går vid publicering.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: "Med utkastläge sparas kundens ändringar som utkast. Innehålls-API:t lämnar fortfarande bara ut det publicerade, och revalidate-webhooken skickas när något publiceras. Live-förhandsgranskningen i panelen visar utkastet ovanpå det publicerade. Kundsajten behöver inga ändringar för utkastläget. Inlägg kan inte förhandsgranskas på kundsajten.",
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Vad behöver jag göra på kundsajten?",
      blocks: [
        { type: "p", text: "Ingenting utöver den vanliga kopplingen. Revalidate-routen och förhandsgranskningen som init skapar fungerar på samma sätt med och utan utkastläge." },
      ],
    },
  ],
  faq: [
    { q: "Når utkast någonsin den publika sajten?", a: "Nej. Utkast lämnas bara ut till förhandsgranskningen i panelen, som kräver en kortlivad token. Det vanliga API-svaret innehåller bara publicerat innehåll." },
  ],
  related: [
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
    { href: "/docs/live-forhandsgranskning-nextjs", label: "Live-förhandsgranskning i Next.js" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
