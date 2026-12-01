/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/flera-sprak",
  title: "Flera språk i sitecms",
  h1: "Kan en sajt ha flera språk i sitecms?",
  description: "En sajt i sitecms kan ha upp till tio språk. Kunden översätter fält för fält och API:t lämnar ut valt språk med ?locale= och en reserv på standardspråket.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Ja. Ägaren lägger till upp till ${LIMITS.locales} språk per sajt under Inställningar. Kunden översätter texterna fält för fält med standardspråkets text bredvid, och kundsajten hämtar ett språk med parametern ?locale=. Saknas en översättning används standardspråkets text. Routing och hreflang på kundsajten bygger utvecklaren själv.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar flera språk?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "flera-sprak")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Översätts bilder och siffror?", a: "Nej. Bilder, nummer, datum, val och ordning delas mellan språken. Det som översätts är texter och alt-texter." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
