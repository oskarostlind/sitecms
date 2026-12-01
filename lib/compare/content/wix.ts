import type { CompareEntry } from "../types";
import { frameworkList } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "wix",
  name: "Wix",
  title: "sitecms eller Wix",
  h1: "sitecms eller Wix: hemsidebyggare eller CMS för en Next.js-sajt?",
  description:
    "Wix eller sitecms? Skillnaden mellan en hemsidebyggare där allt ligger i Wix och ett CMS för en sajt byggd i kod: prismodell, redigering och när Wix passar.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Wix om du vill bygga, hosta och redigera hela sajten själv i en visuell editor, utan utvecklare. Välj sitecms om sajten är byggd i kod av en utvecklare, till exempel i Next.js eller Astro, och kunden bara ska ändra texter, bilder, nyheter och priser. De löser olika problem: Wix är en hemsidebyggare, sitecms är ett CMS för en sajt som redan finns i kod.",
  summary:
    "Hemsidebyggare där sajten byggs, hostas och redigeras i Wix. Det finns också Wix Headless, där en egen frontend använder Wix API:er.",
  pricingModel:
    "Gratis att bygga. En Premium-plan behövs för egen domän och för att ta bort Wix-märkningen, i fyra nivåer där de högre ger mer lagring, fler medarbetare och mer e-handel.",
  bestFor: "Den som vill bygga och driva sin hemsida själv, ofta med e-handel eller bokningar, utan utvecklare.",
  officialUrl: "https://www.wix.com/",
  pricingUrl: "https://www.wix.com/upgrade/website",
  rows: [
    {
      aspect: "Vad det är",
      them: "Hemsidebyggare. Du skapar sajten i Wix med AI eller dra-och-släpp, och den hostas av Wix. Wix Headless är en separat väg där du bygger en egen frontend mot Wix API:er.",
      us: `${US.codeSite} sitecms är ingen hemsidebyggare och fungerar inte för Wix-sajter.`,
    },
    {
      aspect: "Prismodell",
      them: "Du kan skapa en sajt gratis. För egen domän och utan Wix-märkning krävs en Premium-plan, i fyra nivåer (Light, Core, Business, Business Elite) där de högre ger mer lagring, fler medarbetare och mer e-handel. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hosting",
      them: "Wix hostar sajten.",
      us: "Du hostar sajten själv (till exempel på Vercel). sitecms hostar bara panelen och API:et.",
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Visuell dra-och-släpp-editor där man kan ändra både innehåll och utseende.",
      us: US.edit,
    },
    {
      aspect: "Egen kod och ramverk",
      them: "Wix Headless låter en egen frontend använda Wix affärsfunktioner som e-handel, bokningar, evenemang, medlemskap, CMS och blogg via API. I det Wix-hostade spåret är Astro rekommenderat, och i det egenhostade kan du ta valfritt ramverk.",
      us: US.frameworks,
    },
    {
      aspect: "E-handel och bokningar",
      them: "Finns i Wix: betalningar och e-handel från Core och uppåt, med mer avancerad e-handel på de högre nivåerna.",
      us: "Ingår inte. sitecms är inget e-handelssystem.",
    },
  ],
  chooseThem: [
    "Du har ingen utvecklare och vill bygga och driva sajten själv i en visuell editor.",
    "Du vill ha e-handel, bokningar eller medlemskap färdigt i samma system.",
    "Du vill ändra utseendet själv utan att röra kod.",
    "Du vill börja gratis och betala först när du kopplar en egen domän.",
  ],
  chooseUs: [
    "Sajten är byggd i kod av en utvecklare och ska inte flyttas till en byggare.",
    "Kunden ska ändra texter, bilder, nyheter och priser, men inte layouten.",
    "Du vill ha full kontroll över koden och en förutsägbar kostnad per sajt, med obegränsat antal redaktörer.",
  ],
  sections: [
    {
      id: "flytta-fran-wix",
      heading: "Kan jag flytta en Wix-sajt till sitecms?",
      blocks: [
        {
          type: "p",
          text: "Det finns ingen automatisk import. Att byta betyder att sajten byggs om i kod, till exempel i Next.js eller Astro: en utvecklare bygger sidorna, deklarerar vilka fält kunden ska kunna ändra och skriver in innehållet. Hur det går till steg för steg beskrivs i [Från hårdkodad Next.js-sajt till redigerbar](/byta/hardkodad-nextjs-till-redigerbar). Läs också [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) för att avgöra vilken väg som passar.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Wix gratis?",
      a: "Du kan skapa en sajt utan kostnad. För att koppla en egen domän och ta bort Wix-märkningen behövs en Premium-plan enligt Wix prissida.",
    },
    {
      q: "Kan jag använda Wix tillsammans med Next.js?",
      a: "Ja, genom Wix Headless: du bygger en egen frontend och hämtar Wix funktioner, till exempel e-handel eller blogg, via API. Då använder du Wix som backend och bygger själv det besökarna ser.",
    },
    {
      q: "Kan jag använda sitecms på min Wix-sajt?",
      a: `Nej. sitecms fungerar bara för sajter byggda i kod, med ${frameworkList()}.`,
    },
    {
      q: "Vad är skillnaden mellan en hemsidebyggare och ett CMS?",
      a: "En hemsidebyggare ger dig verktyg för att bygga och hosta hela sajten. Ett headless CMS hanterar bara innehållet, och en utvecklare bygger sajten som visar det. Guiden om [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) går igenom valet.",
    },
  ],
  sources: [
    { title: "Wix – Premium-planer", url: "https://www.wix.com/upgrade/website" },
    { title: "Wix Developers – About Wix Headless", url: "https://dev.wix.com/docs/go-headless" },
  ],
};

export default entry;
