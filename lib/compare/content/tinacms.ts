import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "tinacms",
  name: "TinaCMS",
  title: "sitecms eller TinaCMS",
  h1: "sitecms eller TinaCMS: Git-baserat CMS eller hanterad tjänst?",
  description:
    "TinaCMS eller sitecms? Innehåll som filer i ditt Git-repo mot ett hanterat CMS med API: prismodell, visuell redigering, drift och när TinaCMS passar bättre.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj TinaCMS om du vill att innehållet ska ligga som filer i ditt Git-repo och redigeras visuellt, med full kontroll över data. Välj sitecms om du vill ha en färdig panel där innehållet ligger hos en tjänst och sajten uppdateras utan ny deploy. TinaCMS gör innehållet till en del av koden, sitecms håller det utanför.",
  summary:
    "Öppen källkod, Git-baserat headless CMS. När någon sparar skapas en commit i ditt repo, och innehållet ligger som JSON, Markdown och MDX-filer.",
  pricingModel:
    "Programvaran är öppen. TinaCloud, den hostade backenden, har nivåerna Free, Team, Business och Enterprise som prissätts per projekt. Gratisnivån har tak på användare och bandbredd, och de högre nivåerna lägger till fler användare, arbetsflöde och support. Du kan också hosta backenden själv.",
  bestFor: "Utvecklare som vill ha innehåll som filer i Git, med visuell redigering på React-sajter.",
  officialUrl: "https://tina.io/",
  pricingUrl: "https://tina.io/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Öppen källkod, Git-baserat headless CMS. Att spara i CMS:et skapar en commit, och innehållet är JSON-, Markdown- och MDX-filer du styr som kod.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Programvaran är öppen. TinaCloud har nivåerna Free, Team, Business och Enterprise, prissatta per projekt. Gratisnivån har tak på användare och bandbredd. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Var innehållet bor",
      them: "I ditt Git-repo, utan egen databas. Du kan också hosta backenden själv.",
      us: "Hos sitecms, hämtas via API. Det ligger inte i kundens repo.",
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Visuell redigering på React-sajter, där redaktören ser ändringar i realtid.",
      us: US.edit,
    },
    {
      aspect: "Uppdatering efter ändring",
      them: "Ändringen blir en commit. Hur snabbt sajten visar den beror på hur den byggs och deployas.",
      us: US.update,
    },
    {
      aspect: "Förhandsvisning",
      them: "Visuell redigering i realtid för React-sajter.",
      us: US.preview,
    },
    {
      aspect: "Drift",
      them: "Använd TinaCloud eller hosta backenden själv.",
      us: US.ops,
    },
  ],
  chooseThem: [
    "Du vill att innehållet ska ligga som filer i repot och versionshanteras med koden.",
    "Du vill kunna självhosta backenden och inte binda innehållet till en tjänst.",
    "Du vill ha visuell redigering direkt på sajten.",
    "Du är bekväm med att en ändring blir en commit och en ny build.",
  ],
  chooseUs: [
    "Du vill att kundens ändringar syns på sajten inom sekunder när de sparas eller publiceras, utan ny build.",
    "Kunden är inte tekniskt kunnig och ska slippa Git-begrepp, och du vill hålla innehåll utanför kundens repo.",
    "Du vill ha en färdig panel med fält, inlägg, tjänster, egna innehållstyper och offertförfrågningar.",
    "Du vill ha utkast och versionshistorik i panelen, utan att kunden behöver förstå Git.",
    "Du vill ha ett fast pris per sajt utan avgift per användare.",
  ],
  sections: [],
  faq: [
    {
      q: "Är TinaCMS gratis?",
      a: "Programvaran är öppen källkod, och TinaCloud har en gratisnivå för att prova med tak på användare och bandbredd. De betalda nivåerna prissätts per projekt. Se TinaCMS prissida för aktuella gränser.",
    },
    {
      q: "Var lagras innehållet i TinaCMS?",
      a: "Som JSON-, Markdown- och MDX-filer i ditt Git-repo. Enligt Tina binder det dig inte till en proprietär databas.",
    },
    {
      q: "Syns ändringarna direkt på sajten?",
      a: "Varje ändring blir en commit i repot, så det beror på hur sajten bygger och deployar. Med sitecms uppdateras sajten inom sekunder när kunden sparar, eller publicerar om sajten har utkastläge, via revalidering och utan ny build.",
    },
    {
      q: "Kan jag flytta från TinaCMS till sitecms?",
      a: "Det går om innehållet passar sidor med fält, inlägg, tjänster och egna innehållstyper, men det finns ingen automatisk import. Du deklarerar fälten i sitecms-konfigurationen och lägger in innehållet i panelen.",
    },
  ],
  sources: [
    { title: "TinaCMS – Pricing", url: "https://tina.io/pricing" },
    { title: "TinaCMS – Docs", url: "https://tina.io/docs/" },
  ],
};

export default entry;
