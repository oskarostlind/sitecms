import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "storyblok",
  name: "Storyblok",
  title: "sitecms eller Storyblok",
  h1: "sitecms eller Storyblok: visuell editor eller enkla fält?",
  description:
    "Storyblok eller sitecms? En visuell editor mot strukturerade fält, plus prismodell, flera språk och när Storyblok är det bättre valet.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Storyblok om redaktörerna ska bygga och flytta sidor visuellt i en editor. Välj sitecms om kunden bara ska fylla i texter, bilder, nyheter och priser i färdiga fält på en liten sajt byggd i kod, till exempel i Next.js eller Astro. Storyblok är byggt för redaktionellt arbete på sidnivå, sitecms för enkelhet.",
  summary:
    "Headless CMS som tjänst med en visuell editor där den riktiga sajten visas i en iframe och går att klicka i. Visual Editor ingår på alla planer.",
  pricingModel:
    "Fyra nivåer från en gratisplan till Premium och Elite. Vissa planer har pris per extra användarplats, och gränser på språk, trafik och API-anrop skiljer mellan nivåerna.",
  bestFor: "Redaktörer som vill bygga och ordna sidor visuellt av block som utvecklaren har förberett.",
  officialUrl: "https://www.storyblok.com/",
  pricingUrl: "https://www.storyblok.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Headless CMS som tjänst med fokus på visuell redigering av sidor.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Gratisplan, två betalplaner med månads- eller årsbetalning, samt Premium och Elite på offert. Gränser på användare, språk, trafik och API-anrop. Se deras prissida.",
      us: US.pricing,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Visual Editor: sajten visas i en iframe och redaktören klickar i den för att öppna rätt block i editorn. Sidor byggs av block.",
      us: US.edit,
    },
    {
      aspect: "Förhandsvisning",
      them: "Ingår på alla planer. Kräver att sajten sätts upp med Storybloks bibliotek och en preview-brygga, samt HTTPS i förhandsvisningen.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Fungerar med Next.js men du bygger komponenterna som motsvarar Storybloks block.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Ingår på alla planer. Antalet språk begränsas av plan, och den fria planen har två.",
      us: US.i18n,
    },
    {
      aspect: "Flexibilitet",
      them: "Hög. Block och komponenter modelleras och kombineras av redaktören.",
      us: US.model,
    },
  ],
  chooseThem: [
    "Redaktörerna ska kunna bygga och flytta runt sidor själva, inte bara fylla i fält.",
    "Kunden vill klicka direkt på sajten för att ändra den.",
    "Det är flera redaktörer som arbetar tillsammans med arbetsflöden.",
  ],
  chooseUs: [
    "Du vill att layouten ska vara låst och att kunden bara kan ändra innehåll.",
    "Sajten är liten och du vill ha få, tydliga fält i stället för en sidbyggare.",
    "Du vill ha ett fast pris per sajt utan pris per användare.",
    "Du vill ha flera språk utan att antalet språk styrs av planen.",
  ],
  sections: [
    {
      id: "fria-sidor-eller-fasta-faelt",
      heading: "Fria sidor eller fasta fält?",
      blocks: [
        {
          type: "p",
          text: "Den viktigaste skillnaden är hur mycket redaktören får ändra. I Storyblok bygger redaktören sidor av block som utvecklaren har förberett, vilket ger frihet men också fler sätt att få en sida att se konstig ut. I sitecms finns bara de fält som utvecklaren släppt fram, så layouten är fast. Vilket som är bäst beror på kunden: en marknadsavdelning vill ofta ha friheten, en frisör eller byggfirma vill oftast ha säkerheten.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Storyblok gratis?",
      a: "Det finns en gratisplan, Starter, som beskrivs som begränsad och avsedd för test och personliga projekt. Den har gränser på bland annat användare och språk. Se Storybloks prissida för aktuella gränser.",
    },
    {
      q: "Har sitecms en visuell editor?",
      a: "Inte en sidbyggare. sitecms har live-förhandsgranskning där sajten visas bredvid fälten och uppdateras medan redaktören skriver, och klicka-för-att-redigera på markerade element. Redaktören bygger inte om sidor.",
    },
    {
      q: "Kan sitecms hantera flera språk som Storyblok?",
      a: `Ja, [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak) i alla planer. Storyblok har flerspråkighet på alla planer, men antalet språk begränsas av planen och den fria har två. I sitecms översätts fälten, medan sidornas uppbyggnad är densamma på alla språk.`,
    },
    {
      q: "Vilket är enklast för en icke-teknisk kund?",
      a: "För en kund som bara ska byta texter och priser är sitecms enklare eftersom det finns färre val. För en kund som ska bygga sidor passar Storyblok bättre.",
    },
  ],
  sources: [
    { title: "Storyblok – Pricing", url: "https://www.storyblok.com/pricing" },
    { title: "Storyblok – Visual Editor", url: "https://www.storyblok.com/docs/concepts/visual-editor" },
  ],
};

export default entry;
