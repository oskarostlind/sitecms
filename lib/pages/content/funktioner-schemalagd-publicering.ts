/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/schemalagd-publicering",
  title: "Schemalagd publicering i sitecms",
  h1: "Hur schemalägger jag en publicering i sitecms?",
  description: "Schemalägg ett utkast i sitecms så publiceras det vid vald tid, med några minuters fördröjning. Kräver utkastläge och fungerar upp till ett år fram.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: "I utkastläge kan ett utkast schemaläggas i stället för att publiceras direkt. Kunden väljer datum och klockslag i svensk tid, minst två minuter och högst ett år fram, och utkastet publiceras vid vald tid, med några minuters fördröjning. En schemaläggning går att avbryta så länge utkastet inte har publicerats.",
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar schemaläggningen?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "schemalagd-publicering")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Publiceras schemalagt innehåll om sajten är låst?", a: "Nej. På en låst sajt ligger schemalagda utkast kvar och markeras som väntande tills sajten är upplåst igen." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
  ],
};

export default page;
