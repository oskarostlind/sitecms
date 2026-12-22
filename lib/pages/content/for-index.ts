import { TRIAL_DAYS } from "../../billing/plans";
import { frameworkList, LIMITS, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

/**
 * Indexsidan /for: översikt över branschsidorna (/for/<slug>) och ingångarna
 * för företag, utvecklare och byråer. Korten renderas av app/(sv)/for/page.tsx.
 */
const page: ContentPage = {
  slug: "for",
  title: "sitecms för olika branscher",
  h1: "Vilka branscher passar sitecms för?",
  description:
    "sitecms per bransch: byggföretag, hantverkare, redovisningsbyråer, frisörer och restauranger, med typiska ändringar, fält och vad det inte gör.",
  eyebrow: "Branscher",
  schema: "WebPage",
  answer: `sitecms passar småföretag vars hemsida är byggd i kod och där ägaren vill ändra innehållet själv: byggföretag och hantverkare som byter tjänster och bilder, redovisningsbyråer med medarbetare, frisörer med prislistor och restauranger med meny och öppettider. Varje branschsida visar typiska ändringar, förslag på fält och vad sitecms inte gör.`,
  published: "2026-12-01",
  modified: "2026-12-22",
  sections: [
    {
      id: "gemensamt",
      heading: "Vad har branscherna gemensamt?",
      blocks: [
        {
          type: "p",
          text: `Sajten är byggd av en utvecklare i ${frameworkList()}, och det som ändras ofta ligger i fält som företaget fyller i själv: texter, bilder, nyheter, tjänster med priser och SEO. Listor som medarbetare, referensprojekt eller en meny blir [egna innehållstyper](/funktioner/egna-innehallstyper), högst ${LIMITS.collections} per sajt. Fungerar inte för sajter i WordPress, Wix eller Squarespace.`,
        },
        {
          type: "table",
          caption: "Vad som brukar ändras, per bransch",
          head: ["Bransch", "Ändras oftast", "Funktion som brukar behövas"],
          rows: [
            ["[Byggföretag](/for/byggforetag)", "Tjänster, referensprojekt, bilder", "Egna innehållstyper för projekt"],
            ["[Hantverkare](/for/hantverkare)", "Priser, öppettider, bilder", "Tjänster och priser"],
            ["[Redovisningsbyrå](/for/redovisningsbyra)", "Tjänster, medarbetare, nyheter", "Egna innehållstyper och roller"],
            ["[Frisör och skönhet](/for/frisor-och-skonhet)", "Prislista, öppettider, personal", "Tjänster och priser"],
            ["[Restaurang och café](/for/restaurang)", "Meny, öppettider, nyheter", `Flera språk (upp till ${LIMITS.locales})`],
          ],
        },
      ],
    },
    {
      id: "vem",
      heading: "Vilken sida ska jag läsa?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Du äger företaget och vill ändra hemsidan själv:** [sitecms för företag](/for-foretag).",
            "**Du bygger sajter åt kunder:** [sitecms för utvecklare](/for-utvecklare) och [CMS åt kunden i Astro, Nuxt eller SvelteKit](/guider/valja-cms-at-kund-astro-nuxt-sveltekit).",
            "**Du är en byrå med flera kundsajter:** [sitecms för byråer](/for-byraer).",
            "**Flera anställda ska redigera:** [låta flera anställda redigera hemsidan](/guider/lata-flera-redigera-hemsidan).",
          ],
        },
      ],
    },
    {
      id: "passar-inte",
      heading: "När passar sitecms inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "När du vill bygga sidor själv med dra och släpp. Då passar en hemsidebyggare bättre, se [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare).",
            "När sajten är en webbutik. sitecms är inget e-handelssystem.",
            "När sajten redan körs i WordPress, Wix eller Squarespace.",
            "När panelen måste finnas på något annat språk än svenska eller engelska.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Finns det en sida för min bransch?",
      a: "Det finns sidor för byggföretag, hantverkare, redovisningsbyråer, frisörer och skönhetssalonger samt restauranger och kaféer. Passar ingen av dem, läs [sitecms för företag](/for-foretag): det som ändras är ofta detsamma.",
    },
    {
      q: "Kostar sitecms olika för olika branscher?",
      a: `Nej. Priset beror bara på hur många sajter kontot har, och alla funktioner ingår i alla planer. ${TRIAL_PHRASE}.`,
    },
    {
      q: "Behöver vi en ny hemsida för att använda sitecms?",
      a: "Inte om sajten redan är byggd i kod. Utvecklaren kopplar den befintliga sajten och flyttar texterna till fält. Är sajten byggd i WordPress, Wix eller Squarespace fungerar sitecms inte.",
    },
    {
      q: "Finns det kundcase?",
      a: "Ett: JJ Bygg & Entreprenad i Boden och Luleå, som beskrivs på startsidan och på sidan för byggföretag. Övriga branschsidor säger öppet att kundcase saknas än.",
    },
  ],
  related: [
    { href: "/for-foretag", label: "sitecms för företag" },
    { href: "/for-utvecklare", label: "sitecms för utvecklare" },
    { href: "/for-byraer", label: "sitecms för byråer" },
    { href: "/funktioner", label: "Alla funktioner" },
    { href: "/priser", label: "Priser" },
  ],
  cta: {
    title: "Prova på din egen sajt",
    text: `${TRIAL_PHRASE}. Alla funktioner ingår i alla planer.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
