/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/utkast-och-publicering",
  title: "Utkast och publicering i sitecms",
  h1: "Hur fungerar utkast och publicering i sitecms?",
  description: "Med utkastläge sparar kunden ändringar som utkast och publicerar när hen är klar. Läget väljs per sajt: nya sajter har det på, befintliga av.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: "Med utkastläge sparas ändringar som utkast och syns på sajten först när någon klickar på Publicera. Utkastläget väljs per sajt av ägaren under Inställningar: nya sajter har det påslaget och befintliga avslaget. Utan utkastläge syns ändringen på sajten inom sekunder när kunden sparar, precis som tidigare.",
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar utkastläget?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "utkast-och-publicering")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Kan jag stänga av utkastläget?", a: "Ja. Ägaren slår av och på utkastläget under Inställningar. Finns det utkast kvar när läget slås av väljer ägaren att publicera eller förkasta dem." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering" },
    { href: "/funktioner/versionshistorik", label: "Versionshistorik" },
  ],
};

export default page;
