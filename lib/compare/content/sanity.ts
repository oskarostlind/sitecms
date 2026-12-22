import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "sanity",
  name: "Sanity",
  title: "Sanity CMS eller sitecms? Jämförelse",
  h1: "Sanity CMS eller sitecms: ärlig jämförelse för små sajter",
  description:
    "Letar du efter ett alternativ till Sanity CMS? Prismodell, redigering, visuell förhandsvisning och flera språk, och när Sanity är det starkare valet.",
  published: "2026-11-30",
  modified: "2026-12-22",
  reviewed: "2026-12-01",
  answer:
    "Välj Sanity om du behöver en flexibel innehållsmodell med relationer, frågespråket GROQ eller klicka-i-sidan-redigering på en större sajt. Välj sitecms om du vill ha en färdig panel för texter, bilder, nyheter, priser och enklare egna innehållstyper på en liten sajt, med utkast, historik och flera språk till fast pris per sajt. Sanity kan nästan allt, men du bygger mer själv.",
  summary:
    "Headless CMS som hanteras som tjänst. Redigeringsmiljön, Sanity Studio, är en React-app som du anpassar i kod och kan bädda in i din Next.js-app.",
  pricingModel:
    "Plan per konto med pris per användarplats, plus användningsbaserad debitering över gränserna på betalplanen. Det finns en gratisplan med tak.",
  bestFor: "Team som vill modellera innehåll fritt i kod, hämta det med GROQ och bygga sin egen redigeringsmiljö och visuella redigering.",
  officialUrl: "https://www.sanity.io/",
  pricingUrl: "https://www.sanity.io/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Headless CMS som tjänst. Studion är en React-app som du konfigurerar i kod.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Gratisplan med tak på bland annat användare och dokument. Betalplanen räknas per användarplats och har användningsbaserade tillägg. Se deras prissida för aktuella belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Sanity Studio med fält som utvecklaren definierar i kod. Går att bädda in som en route i Next.js.",
      us: US.edit,
    },
    {
      aspect: "Utkast och versionshistorik",
      them: "Dokument har ett utkast och en publicerad version. Historiken sparas olika länge beroende på plan: 3 dagar på gratisplanen, 90 dagar på Growth och 365 dagar eller efter avtal på Enterprise.",
      us: `${US.drafts} ${US.history}`,
    },
    {
      aspect: "Förhandsvisning",
      them: "Presentation-verktyget visar sajten i en iframe, med live-uppdatering och klicka-för-att-redigera-överlägg via draft mode.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Dokumenterad integration för App Router, inklusive visuell redigering.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Stöds genom att strukturera språkdata i dokumenten, antingen per fält eller per dokument. Plugins finns för båda.",
      us: US.i18n,
    },
    {
      aspect: "Flexibilitet",
      them: "Mycket hög. Du modellerar egna innehållstyper och hämtar dem med frågespråket GROQ.",
      us: US.model,
    },
  ],
  chooseThem: [
    "Du behöver relationer mellan innehållstyper, eller fler samlingar, fält och poster än sitecms gränser.",
    "Du vill hämta innehållet med ett frågespråk (GROQ) i stället för ett REST-API.",
    "Redaktörerna ska klicka direkt i sidan och se ändringen live, och du är beredd att sätta upp det.",
    "Flera team eller många redaktörer arbetar i samma innehåll, och ni behöver ett system byggt för stora redaktioner.",
    "Du vill bygga en egen redigeringsmiljö i React.",
    "Redaktörerna behöver ett gränssnitt på något annat språk än svenska eller engelska.",
  ],
  chooseUs: [
    "Sajten är liten och kunden behöver ändra texter, bilder, nyheter och priser.",
    "Du vill ha en färdig panel utan att modellera scheman och bygga en studio.",
    "Du vill ha utkast, versionshistorik och flera språk i alla planer, utan att historiken blir kortare på en billigare plan.",
    "Du vill ha ett fast pris per sajt i stället för pris per användarplats och användning.",
    "Kunden är inte tekniskt kunnig och du vill att fälten ska vara så få och tydliga som möjligt.",
  ],
  sections: [
    {
      id: "arbetsinsats",
      heading: "Hur mycket jobb är det att komma igång?",
      blocks: [
        {
          type: "p",
          text: "Med Sanity bygger du innehållsmodellen och studion i kod, vilket ger stor frihet men tar tid. Med sitecms deklarerar du fälten i en config-fil, kör ett kommando och får panelen färdig. Du får mindre frihet, men också mindre att underhålla.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Sanity gratis?",
      a: "Det finns en gratisplan med tak på bland annat antal användare och dokument. Betalplanen kostar per användarplats och månad och kan ha användningsbaserade tillägg. Kontrollera aktuella gränser på Sanitys prissida.",
    },
    {
      q: "Har sitecms visuell redigering som Sanity?",
      a: "sitecms har live-förhandsgranskning där sajten visas bredvid fälten och uppdateras medan redaktören skriver, samt klicka-för-att-redigera på markerade element. Sanity har en bredare verktygslåda för det, men kräver mer uppsättning.",
    },
    {
      q: "Kan jag flytta från Sanity till sitecms?",
      a: `Ja, om innehållet passar sitecms modell: sidor med fält, inlägg, tjänster och [egna innehållstyper](/funktioner/egna-innehallstyper) utan relationer. Bygger innehållet på referenser mellan dokument, GROQ-frågor eller fler än ${LIMITS.locales} språk passar det inte, och då bör du stanna. Stegen finns i [Byta från Sanity till sitecms](/byta/sanity-till-sitecms).`,
    },
    {
      q: "Vilket är billigast för en liten sajt?",
      a: "Det beror på antalet användare och hur mycket trafik sajten har. Båda har ett lågt eller gratis instegsläge, men prismodellerna är olika: Sanity räknar per plats och användning, sitecms per sajt.",
    },
    {
      q: "Har sitecms utkast och versionshistorik som Sanity?",
      a: `Ja. Med [utkastläge](/funktioner/utkast-och-publicering) syns ändringar först när någon publicerar dem, och [versionshistoriken](/funktioner/versionshistorik) sparar de ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna, i alla planer. Hos Sanity beror historikens längd på planen, från 3 dagar på gratisplanen.`,
    },
  ],
  sources: [
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Sanity – Embedding Sanity Studio in Next.js", url: "https://www.sanity.io/docs/nextjs/embedding-sanity-studio-in-nextjs" },
    { title: "Sanity – Visual Editing with Next.js App Router", url: "https://www.sanity.io/docs/nextjs/visual-editing-with-next-js-app-router" },
    { title: "Sanity – Reference type", url: "https://www.sanity.io/docs/studio/reference-type" },
    { title: "Sanity – History experience", url: "https://www.sanity.io/docs/content-lake/history-experience" },
    { title: "Sanity – Localization", url: "https://www.sanity.io/docs/studio/localization" },
  ],
};

export default entry;
