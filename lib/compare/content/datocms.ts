import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "datocms",
  name: "DatoCMS",
  title: "sitecms eller DatoCMS",
  h1: "sitecms eller DatoCMS: GraphQL-CMS eller färdig panel för Next.js?",
  description:
    "DatoCMS eller sitecms för en Next.js-sajt? Prismodell med tillägg och användning, GraphQL, språk och förhandsvisning, och när DatoCMS passar bättre.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj DatoCMS om du vill ha ett flexibelt headless CMS med GraphQL och egna modeller, och är beredd att bygga hämtning och förhandsvisning själv. Välj sitecms om du vill ha en färdig panel för texter, bilder, nyheter, priser och enklare egna innehållstyper på en liten sajt, med fast pris per sajt. DatoCMS är byggsten, sitecms är färdig lösning.",
  summary:
    "Headless CMS som tjänst med ett GraphQL-API för innehåll, egna modeller och flera språk, prissatt med en bas och tillägg efter användning.",
  pricingModel:
    "Planerna Free, Professional och Enterprise. Professional har en bas som inkluderar ett projekt, med tillägg per projekt, redaktör, språk och modell och användningsbaserade avgifter för poster, bandbredd och API-anrop. Free har hårda tak, medan Professional har mjuka gränser mot avgift.",
  bestFor: "Utvecklare och byråer som vill ha ett flexibelt, API-drivet CMS med GraphQL och egna innehållsmodeller.",
  officialUrl: "https://www.datocms.com/",
  pricingUrl: "https://www.datocms.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Headless CMS som tjänst med ett GraphQL Content Delivery API. Innehållet hämtas med frågor, till exempel via paketet @datocms/cda-client.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Free, Professional och Enterprise. Professional har en bas med ett projekt, tillägg per projekt, redaktör, språk och modell, plus användning (poster, bandbredd, API-anrop). Free har hårda tak, Professional kan överskridas mot avgift. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Redaktörerna arbetar i DatoCMS webbapp med modeller som utvecklaren bygger. Antal medarbetare per projekt styrs av planen.",
      us: US.edit,
    },
    {
      aspect: "Förhandsvisning",
      them: "Dokumentationen har guider för Next.js draft mode, realtidsuppdateringar och visuell redigering.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Dokumentationen utgår från App Router och visar hämtning i serverkomponenter.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Språk (locales) ingår som en kvot i planerna, med fler som tillägg.",
      us: US.i18n,
    },
    {
      aspect: "Rabatter",
      them: "Lärare, studenter och ideella får 50 procent rabatt, och byråpartners 30 procent, enligt deras prissida.",
      us: "Inga särskilda rabatter. Årsbetalning kostar tio månader i stället för tolv. Alla funktioner ingår i alla planer.",
    },
  ],
  chooseThem: [
    "Du vill hämta innehåll med GraphQL och modellera egna innehållstyper.",
    "Du vill bygga visuell redigering och draft mode och har tid för det.",
    "Du är beredd att räkna på användning (poster, bandbredd, API-anrop) för kostnaden.",
  ],
  chooseUs: [
    "Sajten är liten och kunden bara behöver ändra texter, bilder, nyheter och priser.",
    "Du vill ha en färdig panel utan att bygga modeller och hämtning.",
    "Du vill ha ett fast pris per sajt i stället för bas plus tillägg och användning.",
    "Du vill ha obegränsat antal redaktörer utan avgift per redaktör.",
    "Du vill ha flera språk och egna innehållstyper utan tillägg per språk och modell.",
  ],
  sections: [],
  faq: [
    {
      q: "Är DatoCMS gratis?",
      a: "Det finns en gratisplan utan kort, men med hårda tak på bland annat poster, bandbredd och API-anrop. Går du över tar tjänsten inte emot mer. Betalplanen Professional har mjuka gränser mot avgift. Se DatoCMS prissida för aktuella gränser.",
    },
    {
      q: "Använder DatoCMS GraphQL?",
      a: "Ja, innehållet hämtas via ett GraphQL Content Delivery API. sitecms har ett REST-API och ingen GraphQL.",
    },
    {
      q: "Har DatoCMS stöd för flera språk?",
      a: `Ja, språk finns som en kvot i planerna med fler som tillägg. sitecms har [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak) utan extra kostnad.`,
    },
    {
      q: "Vad kostar DatoCMS jämfört med sitecms?",
      a: "Modellerna skiljer sig: DatoCMS räknar bas plus tillägg och användning, sitecms ett fast pris per konto efter antal sajter. Räkna på er faktiska användning på DatoCMS prissida.",
    },
  ],
  sources: [
    { title: "DatoCMS – Pricing", url: "https://www.datocms.com/pricing" },
    { title: "DatoCMS Docs – Next.js", url: "https://www.datocms.com/docs/next-js" },
  ],
};

export default entry;
