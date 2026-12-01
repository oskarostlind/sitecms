import type { CompareEntry } from "../types";
import { frameworkList } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "squarespace",
  name: "Squarespace",
  title: "sitecms eller Squarespace",
  h1: "sitecms eller Squarespace: byggare eller CMS för en Next.js-sajt?",
  description:
    "Squarespace eller sitecms? En hemsidebyggare med hosting mot ett CMS för en sajt byggd i kod: prismodell, redigering och när Squarespace passar bättre.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Squarespace om du vill bygga och publicera hela sajten själv med färdiga mallar och en dra-och-släpp-editor, utan utvecklare. Välj sitecms om sajten är byggd i kod, till exempel i Next.js eller Astro, och kunden bara ska ändra texter, bilder, nyheter och priser. Squarespace är en hemsidebyggare med hosting, sitecms är ett CMS för en sajt som redan finns i kod.",
  summary: "Hemsidebyggare där mallar, editor och hosting ingår i abonnemanget, med en plan per sajt.",
  pricingModel:
    "Ett abonnemang per sajt i fyra nivåer (Basic, Core, Plus, Advanced), där de högre ger mer handels- och marknadsföringsfunktioner. Varje sajt börjar med 14 dagars gratis provperiod, och betalar du årsvis ingår en egen domän första året.",
  bestFor: "Småföretag och kreatörer som vill bygga en snygg sajt, ofta med butik eller bokningar, utan utvecklare.",
  officialUrl: "https://www.squarespace.com/",
  pricingUrl: "https://www.squarespace.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Hemsidebyggare. Alla planer innehåller säker hosting, SSL, designmallar och en dra-och-släpp-editor.",
      us: `${US.codeSite} sitecms är ingen hemsidebyggare och fungerar inte för Squarespace-sajter.`,
    },
    {
      aspect: "Prismodell",
      them: "Ett abonnemang per sajt i fyra nivåer. Varje sajt får 14 dagars gratis provperiod utan kort, och årsbetalning ger en egen domän första året. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hosting och bandbredd",
      them: "Hostingen ingår i alla planer, utan tak på bandbredd eller lagring enligt deras prissida.",
      us: "Du hostar sajten själv. sitecms hostar bara panelen och API:et.",
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Dra-och-släpp-editor där man kan ändra både innehåll och utseende utifrån mallarna.",
      us: US.edit,
    },
    {
      aspect: "Handel",
      them: "Försäljning ingår redan på lägsta nivån, medan avancerade rabatter, automatiska skatter och frakt kommer från nästa nivå. Lägsta nivån tar en transaktionsavgift på webbutiksförsäljning som de högre nivåerna inte har.",
      us: "Ingår inte. sitecms är inget e-handelssystem.",
    },
    {
      aspect: "Egen kod och ramverk",
      them: "Sajten byggs och publiceras i Squarespace.",
      us: US.frameworks,
    },
  ],
  chooseThem: [
    "Du har ingen utvecklare och vill komma igång snabbt med färdiga mallar.",
    "Du vill ha hosting, SSL och editor i ett abonnemang utan att sätta upp något.",
    "Du säljer produkter eller tjänster och vill ha butiken i samma system som sajten.",
    "Utseendet är viktigare än att koden är din egen.",
  ],
  chooseUs: [
    "Sajten är byggd i kod av en utvecklare och ska inte flyttas till en byggare.",
    "Kunden ska ändra texter, bilder, nyheter och priser, men inte layouten.",
    "Du vill ha egen hosting och kodkontroll, och ett pris per sajt som inte ändras med antalet redaktörer.",
  ],
  sections: [
    {
      id: "byta",
      heading: "Kan jag flytta en Squarespace-sajt till sitecms?",
      blocks: [
        {
          type: "p",
          text: "Inte automatiskt. Det finns ingen import från Squarespace till sitecms. En utvecklare bygger sajten i kod, till exempel i Next.js eller Astro, deklarerar fälten och lägger in innehållet. Stegen finns i [Från hårdkodad Next.js-sajt till redigerbar](/byta/hardkodad-nextjs-till-redigerbar), och [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) hjälper dig avgöra om bytet är värt det.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Finns det en gratis Squarespace?",
      a: "Varje ny sajt får 14 dagars gratis provperiod utan kort. Därefter krävs ett betalt abonnemang enligt Squarespace prissida.",
    },
    {
      q: "Följer hosting med i Squarespace?",
      a: "Ja. Hosting, SSL och editor ingår i alla planer, och prissidan anger att det inte finns tak för bandbredd eller lagring.",
    },
    {
      q: "Kan jag använda sitecms på en Squarespace-sajt?",
      a: `Nej. sitecms fungerar bara för sajter byggda i kod, med ${frameworkList()}.`,
    },
    {
      q: "Är Squarespace bättre än sitecms?",
      a: "De passar olika behov. Utan utvecklare och med behov av mallar, hosting och butik är Squarespace ofta rätt. Med en befintlig sajt byggd i kod är sitecms ett CMS för den, medan Squarespace skulle kräva att du bygger om sajten.",
    },
  ],
  sources: [{ title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" }],
};

export default entry;
