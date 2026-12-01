import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "webflow",
  name: "Webflow",
  title: "sitecms eller Webflow",
  h1: "sitecms eller Webflow: visuell byggare eller CMS för Next.js?",
  description:
    "Webflow eller sitecms? En visuell webbplatsbyggare med eget CMS mot ett CMS för en sajt byggd i kod: prismodell, redaktörer, språk och när Webflow passar.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Webflow om du vill designa och publicera sajten visuellt, med CMS, hosting och flera språk i samma verktyg. Välj sitecms om sajten är byggd i kod av en utvecklare, till exempel i Next.js eller Astro, och kunden bara ska ändra texter, bilder, nyheter och priser. Webflow är en visuell byggare med eget CMS, sitecms är ett CMS för en sajt som ligger i kod.",
  summary:
    "Visuell webbplatsbyggare med hosting och ett inbyggt CMS. Webflow har också Webflow Cloud, där fullstackappar i Next.js eller Astro kan köras på deras infrastruktur.",
  pricingModel:
    "Två lager: sajtplaner per sajt för hosting och publicering, och workspace-planer för samarbete. Redaktörsplatser köps separat. En gratis Starter-sajt publiceras bara på en webflow.io-adress, och egen domän och CMS kräver betald sajtplan.",
  bestFor: "Designers och byråer som vill bygga och publicera visuellt, med CMS, hosting och lokalisering i ett verktyg.",
  officialUrl: "https://webflow.com/",
  pricingUrl: "https://webflow.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Visuell byggare med hosting och CMS. Webflow Cloud är en separat del som kör fullstackappar i Next.js eller Astro på Webflows infrastruktur.",
      us: `${US.codeSite} sitecms är ingen visuell byggare och fungerar inte för Webflow-sajter.`,
    },
    {
      aspect: "Prismodell",
      them: "Sajtplaner per sajt (hosting, egen domän, CMS) och workspace-planer för samarbete och staging. Redaktörsplatser köps separat, med en billigare begränsad plats för innehållsredigering. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Gratisnivå",
      them: "En gratis Starter-sajt som publiceras på en webflow.io-adress med begränsat CMS. Egen domän och fullt CMS kräver en betald sajtplan.",
      us: `${US.pricingShort} ${US.trial}`,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Innehåll redigeras i Webflow, med en begränsad plats för enbart innehållsredigering. Klienter och gäster kan läggas till utan betald plats inom planens gränser.",
      us: US.edit,
    },
    {
      aspect: "API för innehåll",
      them: "Data API kan hantera kollektioner, fält och poster, både utkast (staged) och publicerade (live), och publicera poster.",
      us: "REST-API för sajtens innehåll, inlägg, tjänster, egna innehållstyper och offertförfrågningar, med `?locale=` för språk. Nyckeln avgör sajten.",
    },
    {
      aspect: "Flera språk",
      them: "Webflow Localize ger flera språkversioner med lokaliserade webbadresser och metadata. Det är ett tillägg som säljs separat.",
      us: US.i18n,
    },
    {
      aspect: "Next.js",
      them: "Webflow Cloud kan köra Next.js-appar, men det är apphosting för sig. Webflows eget CMS används för Webflow-sajter.",
      us: US.nextjs,
    },
  ],
  chooseThem: [
    "Du eller en designer vill bygga sajten visuellt och släppa den utan att skriva kod.",
    "Sajten behöver flera språk och du vill att verktyget sköter lokaliserade webbadresser och metadata. Webflow Localize gör det, i sitecms bygger utvecklaren det själv.",
    "Du vill ha hosting, CMS och formulär i ett och samma verktyg.",
    "Redaktörer ska kunna arbeta i samma miljö som designen.",
  ],
  chooseUs: [
    "Sajten är byggd i kod av en utvecklare och ska ligga kvar där.",
    "Kunden ska ändra texter, bilder, nyheter och priser, och inte kunna ändra layouten.",
    "Du vill ha ett fast pris per sajt utan avgift per redaktörsplats.",
  ],
  sections: [
    {
      id: "webflow-cloud",
      heading: "Räcker det inte med Webflow Cloud för Next.js?",
      blocks: [
        {
          type: "p",
          text: "Webflow Cloud är ett sätt att köra en Next.js-app på Webflows infrastruktur, och det gör att du kan samla både byggare och app hos samma leverantör. Det gör inte Webflows CMS till ett redigeringsgränssnitt för din app, så en kod-byggd sajt behöver fortfarande ett sätt för kunden att ändra innehåll. Det är där sitecms kommer in. Vill du byta från en byggare finns stegen i [Från hårdkodad Next.js-sajt till redigerbar](/byta/hardkodad-nextjs-till-redigerbar).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Webflow gratis?",
      a: "Det finns en gratis Starter-sajt som publiceras på en webflow.io-adress med begränsat CMS. Egen domän och fullt CMS kräver en betald sajtplan enligt Webflows prissida.",
    },
    {
      q: "Kostar redaktörer extra i Webflow?",
      a: "Ja, redaktörsplatser köps separat per plats, med en billigare begränsad plats för innehållsredigering. Klienter och gäster kan läggas till utan betald plats inom planens gränser. I sitecms är antalet redaktörer obegränsat.",
    },
    {
      q: "Kan jag köra Next.js på Webflow?",
      a: "Ja, via Webflow Cloud, som kan köra Next.js- och Astro-appar. Det är apphosting, inte detsamma som Webflows visuella byggare och CMS.",
    },
    {
      q: "Har Webflow stöd för flera språk?",
      a: `Ja, genom Webflow Localize, som säljs som ett tillägg. sitecms har [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak) i alla planer, men routing och hreflang på sajten bygger utvecklaren själv.`,
    },
  ],
  sources: [
    { title: "Webflow – Pricing", url: "https://webflow.com/pricing" },
    { title: "Webflow Developers – Working with the CMS", url: "https://developers.webflow.com/data/docs/working-with-the-cms" },
    { title: "Webflow – Cloud", url: "https://webflow.com/cloud" },
    { title: "Webflow – Localization", url: "https://webflow.com/localization" },
  ],
};

export default entry;
