import { AUTHOR, ENTITY_DESCRIPTION, FRAMEWORKS, GITHUB_URL, NPM_URL, RELEASE_DATE } from "../../site-facts";
import { TRIAL_DAYS } from "../../billing/plans";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "om",
  title: "Om sitecms och vem som bygger det",
  h1: "Vem står bakom sitecms?",
  description:
    "sitecms byggs av Oskar Östlind i Luleå. Läs vad produkten är och inte är, hur du når oss, var koden finns och vilken licens npm-paketet har.",
  eyebrow: "Om sitecms",
  schema: "AboutPage",
  answer: `sitecms byggs av ${AUTHOR.name}, utvecklare i ${AUTHOR.place}. ${ENTITY_DESCRIPTION} Du når oss på ${AUTHOR.email}.`,
  published: "2026-11-30",
  modified: RELEASE_DATE,
  sections: [
    {
      id: "vem",
      heading: "Vem bygger sitecms?",
      blocks: [
        {
          type: "p",
          text: `${AUTHOR.name} bygger och driver sitecms från ${AUTHOR.place}. Produkten byggs av en enskild utvecklare, vilket är bra att veta om du överväger att lägga en kunds sajt på den: du pratar direkt med den som bygger den.`,
        },
        {
          type: "p",
          text: "Målet med produkten är att företagaren ska kunna ändra sin hemsida själv, utan att be utvecklaren om hjälp för varje liten ändring.",
        },
      ],
    },
    {
      id: "vad-det-ar",
      heading: "Vad är sitecms?",
      blocks: [
        { type: "p", text: ENTITY_DESCRIPTION },
        {
          type: "p",
          text: `Kunden redigerar i en panel med strukturerade fält. Utvecklaren kopplar sajten med ett kommando. Utkast, schemalagd publicering, versionshistorik, flera språk, egna innehållstyper och egna roller ingår i alla planer, och funktionerna beskrivs på [funktionssidan](/funktioner). Det är gratis att prova i ${TRIAL_DAYS} dagar, och priserna finns på [prissidan](/priser). Alla nyckelfakta samlas på [fakta-sidan](/fakta).`,
        },
      ],
    },
    {
      id: "vad-det-inte-ar",
      heading: "Vad är sitecms inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "Ingen hemsidebyggare: du bygger inte sajten i sitecms.",
            "Inget tillägg till WordPress, Wix eller Squarespace.",
            "Inget e-handelssystem.",
            "Ingen sidbyggare med dra och släpp.",
            "Inget GraphQL-API och inga relationer mellan innehållstyper.",
            "Ingen programvara du kör på egen server: sitecms erbjuds som tjänst.",
          ],
        },
      ],
    },
    {
      id: "kontakt",
      heading: "Hur når jag er?",
      blocks: [
        {
          type: "p",
          text: `Mejla ${AUTHOR.email}. Det gäller frågor om produkten, fler än tjugo sajter, fakturor och fel du hittat.`,
        },
      ],
    },
    {
      id: "kod",
      heading: "Var finns koden?",
      blocks: [
        {
          type: "p",
          text: `Paketen (${FRAMEWORKS.map((f) => f.pkg).join(", ")}) ligger på npm under MIT-licens, till exempel [sitecms-next](${NPM_URL}), och källkoden finns i [GitHub-repot](${GITHUB_URL}). Själva tjänsten, panelen och API:t, körs av oss och går inte att köra på egen server.`,
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är sitecms ett företag eller ett hobbyprojekt?",
      a: "Det är en kommersiell produkt som byggs och drivs av Oskar Östlind. Det har ett betalt abonnemang efter en gratis provperiod. Vi uppger inga uppgifter om organisationen som vi inte kan belägga.",
    },
    {
      q: "Var kan jag se sajter som använder sitecms?",
      a: "Några sajter som använder sitecms beskrivs med sina egna ord på [startsidan](/#kundcase).",
    },
    {
      q: "Hur kontaktar jag er?",
      a: `Mejla ${AUTHOR.email}.`,
    },
  ],
  related: [
    { href: "/fakta", label: "Fakta om sitecms", note: "Nyckelfakta i en tabell." },
    { href: "/funktioner", label: "Funktioner" },
    { href: "/priser", label: "Priser" },
    { href: "/docs", label: "Dokumentation" },
    { href: "/jamfor", label: "Jämförelser med andra CMS" },
  ],
};

export default page;
