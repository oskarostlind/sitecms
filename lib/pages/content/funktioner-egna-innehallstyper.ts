/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/egna-innehallstyper",
  title: "Egna innehållstyper i sitecms",
  h1: "Kan jag skapa egna innehållstyper i sitecms?",
  description: "Utvecklaren deklarerar egna innehållstyper i sitecms, till exempel medarbetare eller referenser, och kunden fyller i posterna i panelen. Fältgränser ur koden.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Ja. Utvecklaren deklarerar samlingar i sitecms.config, till exempel medarbetare, referenser eller projekt, med fält av typerna text, formaterad text, bild, nummer, ja/nej, datum, val och länk. Kunden skapar, sorterar och publicerar posterna i panelen. Gränserna är ${LIMITS.collections} samlingar per sajt, ${LIMITS.fields} fält per samling och ${LIMITS.entries} poster per samling.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar egna innehållstyper?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "egna-innehallstyper")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Kan en innehållstyp länka till en annan?", a: "Nej, det finns inga relationer mellan innehållstyper i sitecms. Ett länkfält kan peka på en sökväg på sajten." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
