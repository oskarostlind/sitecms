/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import { LIMITS, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/versionshistorik",
  title: "Versionshistorik i sitecms",
  h1: "Hur fungerar versionshistoriken i sitecms?",
  description: "Versionshistoriken i sitecms sparar varje publicerad version av en sida, ett inlägg eller en post. Jämför fält för fält och återställ en äldre version.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Varje gång en sida, ett inlägg, tjänsterna, en SEO-rad eller en post sparas live eller publiceras blir det en version. Under Historik ser kunden vem som ändrade och när, jämför versionen fält för fält med det som gäller nu och kan återställa den. De ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna sparas.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar versionshistoriken?",
      blocks: [
        { type: "p", text: RELEASE_FEATURES.find((f) => f.slug === "versionshistorik")!.summary },
      ],
    },
  ],
  faq: [
    { q: "Vad händer när jag återställer en version?", a: "Har sajten utkastläge blir den återställda versionen ett utkast som du publicerar. Annars publiceras den direkt och sparas som en ny version i historiken." },
  ],
  related: [
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
  ],
};

export default page;
