/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/roller-och-behorigheter",
  title: "Roller och behörigheter: guide för utvecklare",
  h1: "Hur sätter jag upp roller och behörigheter i sitecms?",
  description: "Så sätter du upp roller i sitecms: ägare, redaktör och egna roller med valda behörigheter, och varför en roll utan publiceringsrätt kräver utkastläge.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Ägaren bjuder in medlemmar som ägare, redaktör eller en egen roll. En egen roll består av behörigheter, till exempel vilka sidor och samlingar den får redigera och om den får publicera. Det finns ${LIMITS.permissions} behörigheter och högst ${LIMITS.roles} egna roller per sajt. En roll utan publiceringsrätt behöver utkastläge för att kunna spara.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "behorigheter",
      heading: "Vilka behörigheter finns?",
      blocks: [
        { type: "p", text: `Det finns ${LIMITS.permissions} behörigheter att välja bland: redigera sidor, inlägg, tjänster, SEO och samlingar, hantera media, publicera, se och hantera förfrågningar, se trafik och återställa versioner.` },
      ],
    },
  ],
  faq: [
    { q: "Kan en egen roll ändra inställningarna?", a: "Nej. Inställningar, medlemmar, roller, integration, struktur och abonnemang är alltid ägarens och går inte att dela ut via en egen roll." },
  ],
  related: [
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
