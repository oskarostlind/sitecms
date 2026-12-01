import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "prismic",
  name: "Prismic",
  title: "sitecms eller Prismic",
  h1: "sitecms eller Prismic: slices eller fasta fält för en Next.js-sajt?",
  description:
    "Prismic eller sitecms? Slices och Page Builder mot fasta fält: prismodell per repository, flera språk, förhandsvisning och när Prismic passar bättre.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Prismic om redaktörerna ska bygga sidor av återanvändbara sektioner (slices). Välj sitecms om kunden bara ska fylla i fasta fält för texter, bilder, nyheter och priser på en liten sajt byggd i kod, till ett fast pris per sajt. Prismic ger redaktören mer frihet, sitecms ger färre saker att sätta upp.",
  summary:
    "Headless CMS som tjänst där sidor byggs av slices, återanvändbara sektioner som utvecklaren definierar och redaktören sätter ihop.",
  pricingModel:
    "En plan per repository, alltså per arbetsyta med eget innehåll och egna användare. Nivåerna höjer gränserna för användare, språk, API-anrop och bandbredd. Gratisplanen har hårda tak, och på vissa betalnivåer kan du överskrida gränserna mot avgift.",
  bestFor: "Marknadsteam som vill sätta ihop sidor av sektioner själva, ofta på flera språk.",
  officialUrl: "https://prismic.io/",
  pricingUrl: "https://www.prismic.io/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Headless CMS som tjänst. Sidor byggs av slices, och varje slice får en React-komponent i din kod.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Pris per repository (en arbetsyta med eget innehåll och egna användare). Nivåerna höjer gränserna för användare, språk, API-anrop och bandbredd. Gratisplanen har tak och låses vid överskridande, och vissa betalnivåer tillåter överskridande mot avgift. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Redaktören bygger sidor av slices. Page Builder visar levande miniatyrer av varje slice medan innehållet skrivs.",
      us: US.edit,
    },
    {
      aspect: "Förhandsvisning",
      them: "Både live-förhandsvisning (en route som renderar enskilda slices) och förhandsvisning av hela sajten med utkastläge, dokumenterat för Next.js.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Dokumenterad integration byggd kring App Router, med typer som genereras automatiskt.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Stöds på alla planer. Antalet språk begränsas av nivån. I Next.js-guiden ligger språket som ett route-segment (`app/[lang]`).",
      us: US.i18n,
    },
    {
      aspect: "Flexibilitet",
      them: "Hög för sidlayout: slices är obegränsade på alla planer, liksom dokumenttyper och filer.",
      us: US.model,
    },
  ],
  chooseThem: [
    "Redaktörerna ska kunna bygga och ändra sidors uppbyggnad själva, med sektioner som hero, text och uppmaningar.",
    "Du vill ha förhandsvisning av enskilda sektioner medan innehållet skrivs.",
    "Ni är ett marknadsteam med flera användare och vill betala per arbetsyta.",
  ],
  chooseUs: [
    "Sajten är liten och kunden bara behöver ändra texter, bilder, nyheter och priser.",
    "Du vill att kunden inte ska kunna ändra sidornas uppbyggnad, bara innehållet i fasta fält.",
    "Du vill ha obegränsat antal redaktörer till ett fast pris per sajt.",
    "Du vill slippa modellera slices och bygga komponenter för dem.",
  ],
  sections: [
    {
      id: "slices-eller-faelt",
      heading: "Vad är skillnaden mellan slices och fasta fält?",
      blocks: [
        {
          type: "p",
          text: "Med Prismic sätter redaktören ihop en sida av sektioner du har byggt, och kan lägga till, flytta och ta bort dem. Det ger frihet, men också ett mer komplicerat gränssnitt och fler saker som kan ändras. Med sitecms har sidan fasta fält: rubrik, ingress, bild, och redaktören fyller i dem. Det är mindre flexibelt och svårare att göra fel.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Prismic gratis?",
      a: "Det finns en gratisplan med tak på användare, språk, API-anrop och bandbredd, och projekt låses om de överskrider den. Betalnivåerna höjer gränserna. Aktuella gränser och belopp står på Prismics prissida.",
    },
    {
      q: "Har Prismic förhandsvisning?",
      a: "Ja, förhandsvisning ingår på alla planer enligt deras prissida, både live-förhandsvisning av slices och förhandsvisning av hela sajten. sitecms har också live-förhandsgranskning, men med fasta fält i stället för slices.",
    },
    {
      q: "Stöder Prismic flera språk?",
      a: `Ja, på alla planer, men antalet språk begränsas av nivån. sitecms har [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak) i alla planer.`,
    },
    {
      q: "Kan jag byta från Prismic till sitecms?",
      a: "Det går om innehållet passar fasta fält, inlägg, tjänster och egna innehållstyper. Sidor byggda av slices passar inte, eftersom redaktören i sitecms inte kan ändra sidornas uppbyggnad, och då bör du stanna. Det finns ingen automatisk import.",
    },
  ],
  sources: [
    { title: "Prismic – Pricing", url: "https://www.prismic.io/pricing" },
    { title: "Prismic Docs – Next.js", url: "https://www.prismic.io/docs/nextjs" },
  ],
};

export default entry;
