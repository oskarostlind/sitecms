/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/roller-och-behorigheter",
  title: "Roller och behörigheter i sitecms",
  h1: "Hur fungerar roller och behörigheter i sitecms?",
  description: "I sitecms finns ägare, redaktörer och egna roller. Ägaren väljer vad varje roll får göra, till exempel bara skriva inlägg och spara utkast utan att publicera.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Varje sajt har ägare och redaktörer. Ägaren kan dessutom skapa upp till ${LIMITS.roles} egna roller per sajt och välja bland ${LIMITS.permissions} behörigheter, till exempel vilka sidor rollen får redigera och om den får publicera. En roll utan publiceringsrätt sparar utkast och begär publicering. Inställningar, medlemmar och abonnemang är alltid ägarens.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar egna roller?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "roller-och-behorigheter")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Vad får en redaktör göra?", a: "En redaktör får redigera och publicera allt innehåll, se förfrågningar och trafik och återställa versioner. Inställningar, medlemmar, roller och abonnemang är ägarens." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/for-byraer", label: "För byråer" },
  ],
};

export default page;
