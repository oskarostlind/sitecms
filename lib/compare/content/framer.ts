import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "framer",
  name: "Framer",
  title: "sitecms eller Framer",
  h1: "sitecms eller Framer: designverktyg med CMS eller CMS för Next.js?",
  description:
    "Framer eller sitecms? Skillnaden mellan en webbplatsbyggare där du designar och publicerar i Framer och ett CMS för en sajt byggd i Next.js. Prismodell och när Framer passar.",
  published: "2026-11-30",
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Välj Framer om du vill designa och publicera sajten visuellt i ett verktyg som har hosting och CMS inbyggt. Välj sitecms om sajten är byggd i Next.js av en utvecklare och kunden bara ska ändra texter, bilder, nyheter och priser. Framer är ett designverktyg med publicering, sitecms är ett CMS för en sajt som ligger i kod.",
  summary:
    "Webbplatsbyggare med en redigerbar designyta, där hosting, CMS, analys och SEO enligt Framer själva redan ingår.",
  pricingModel:
    "Planer per sajt (gratis, Basic, Pro och Enterprise) med stigande gränser, bland annat för CMS-samlingar och poster. Redaktörer debiteras per plats, medan ägaren och läsare är gratis. Egen domän kräver en betald plan.",
  bestFor: "Designers och småföretag som vill bygga och publicera en designdriven sajt utan utvecklare.",
  officialUrl: "https://www.framer.com/",
  pricingUrl: "https://www.framer.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Webbplatsbyggare med en redigerbar designyta. Enligt Framer ingår hosting, CMS, analys och SEO så att du kan publicera utan separat bygge.",
      us: "CMS för sajter som är byggda i kod med Next.js. sitecms är ingen byggare och fungerar inte för Framer-sajter.",
    },
    {
      aspect: "Prismodell",
      them: "Planer per sajt: en gratisplan med Framer-adress, Basic och Pro med fasta månadspriser och stigande gränser, samt Enterprise. Redaktörer debiteras per plats. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Egen domän",
      them: "Kräver en betald plan. Basic och Pro innehåller en egen domän.",
      us: "Du äger sajtens domän och hosting själv. sitecms påverkar inte domänen.",
    },
    {
      aspect: "CMS-gränser",
      them: "Antalet CMS-samlingar och poster följer planen, och fler kan köpas som tillägg upp till ett tak.",
      us: "Inga gränser på antal sidor, inlägg eller redaktörer. Planerna begränsar bara antal sajter.",
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Innehåll och design redigeras i Framer, där tillagda redaktörer debiteras per plats.",
      us: US.edit,
    },
    {
      aspect: "Flera språk",
      them: "Framers startsida visar en Locales-panel för språkversioner.",
      us: US.i18n,
    },
    {
      aspect: "Next.js",
      them: "Sajten byggs och publiceras i Framer.",
      us: US.nextjs,
    },
  ],
  chooseThem: [
    "Du eller en designer vill bygga sajten visuellt och släppa den snabbt.",
    "Du vill ha hosting, CMS och publicering i samma verktyg.",
    "Sajten behöver språkversioner.",
    "Utseendet och rörelse i designen är viktigare än att koden är din egen.",
  ],
  chooseUs: [
    "Sajten är byggd i Next.js av en utvecklare och ska ligga kvar i kod.",
    "Kunden ska ändra texter, bilder, nyheter och priser, men inte layouten.",
    "Du vill ha ett fast pris per sajt utan avgift per redaktör.",
  ],
  sections: [],
  faq: [
    {
      q: "Är Framer gratis?",
      a: "Det finns en gratisplan som ger en Framer-adress. För att koppla en egen domän behövs en betald plan enligt Framers prissida.",
    },
    {
      q: "Kostar redaktörer extra i Framer?",
      a: "Enligt prissidan debiteras redaktörer per plats, medan arbetsytans ägare och läsare är gratis. I sitecms är antalet redaktörer obegränsat.",
    },
    {
      q: "Kan jag använda sitecms på en Framer-sajt?",
      a: "Nej. sitecms är till för sajter byggda i kod, i första hand Next.js med App Router.",
    },
    {
      q: "Hur flyttar jag från Framer till en Next.js-sajt med sitecms?",
      a: "Det finns ingen automatisk import. Sajten byggs om i Next.js och innehållet läggs in i panelen. Stegen beskrivs i [Från hårdkodad Next.js-sajt till redigerbar](/byta/hardkodad-nextjs-till-redigerbar).",
    },
  ],
  sources: [
    { title: "Framer – Pricing", url: "https://www.framer.com/pricing" },
    { title: "Framer", url: "https://www.framer.com/" },
  ],
};

export default entry;
