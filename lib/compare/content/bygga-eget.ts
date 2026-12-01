import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "bygga-eget-cms",
  name: "Bygga eget CMS",
  title: "sitecms eller bygga eget CMS",
  h1: "Bygga eget CMS eller använda sitecms?",
  description:
    "Ska du bygga ett eget CMS till kundens Next.js-sajt eller använda ett färdigt? Vad som ingår, vad som underskattas och när det lönar sig att bygga själv.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Bygg eget om du har ett särskilt behov som inget färdigt system täcker, eller om CMS:et i sig är en del av det du säljer. Använd ett färdigt som sitecms om målet bara är att kunden ska kunna ändra texter, bilder och priser. Ett eget CMS är sällan svårt att starta men dyrt att underhålla.",
  summary:
    "Du bygger inloggning, redigeringsvyer, lagring, bilduppladdning och koppling till sajten själv, och underhåller det därefter.",
  pricingModel:
    "Ingen licens. Kostnaden är din utvecklingstid först och underhållstiden sedan, plus databas och hosting.",
  bestFor: "Projekt med unika krav, eller utvecklare som vill sälja ett CMS som egen produkt.",
  officialUrl: "https://nextjs.org/docs",
  pricingUrl: null,
  rows: [
    {
      aspect: "Vad det är",
      them: "Ett system du skriver själv, ofta ett admingränssnitt mot en databas eller JSON-filer.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Ingen licens. Du betalar med tid: först för att bygga, sedan för att underhålla.",
      us: US.pricing,
    },
    {
      aspect: "Det du måste bygga",
      them: "Inloggning och lösenordsåterställning, roller, redigeringsformulär, validering, bilduppladdning och alt-text, publicering, cache-tömning på sajten och aktivitetslogg.",
      us: `Allt det ingår, liksom utkast, schemalagd publicering, versionshistorik, flera språk och egna roller. ${US.edit}`,
    },
    {
      aspect: "Drift och underhåll",
      them: "Du ansvarar för säkerhet, beroenden, backup och buggar, för varje kund som använder det.",
      us: US.ops,
    },
    {
      aspect: "Flexibilitet",
      them: "Total. Du bestämmer allt.",
      us: US.model,
    },
    {
      aspect: "Flera språk",
      them: "Det du bygger.",
      us: US.i18n,
    },
  ],
  chooseThem: [
    "Kraven är så särskilda att inget färdigt system passar, till exempel relationer mellan innehållstyper, en egen datamodell eller ett eget arbetsflöde.",
    "CMS:et är en del av produkten du säljer.",
    "Du har tid och vilja att underhålla det i flera år.",
    "Kunden kräver att allt körs på en viss plats eller av en viss leverantör.",
  ],
  chooseUs: [
    "Målet är bara att kunden ska kunna ändra texter, bilder, nyheter och priser.",
    "Du har många små kunder och vill inte underhålla ett eget system för dem alla.",
    "Du vill leverera på dagar, inte veckor.",
    "Du vill ha en tredje part som ansvarar för driften.",
  ],
  sections: [
    {
      id: "dolda-kostnader",
      heading: "Vad underskattas när man bygger själv?",
      blocks: [
        {
          type: "p",
          text: "Första versionen går snabbt: några formulär och en tabell. Det som tar tid är allt runt omkring. Någon glömmer lösenordet, en bild laddas upp utan alt-text, en kund raderar fel sak och vill ha tillbaka den, ett beroende får en säkerhetsuppdatering, och en annan kund vill ha ett fält till.",
        },
        {
          type: "p",
          text: "Det är inte ett argument mot att bygga eget. Det är ett argument för att räkna med underhållstiden i priset, och för att fundera på om du vill vara CMS-leverantör åt dina kunder i fem år framåt. Det går att kombinera: många börjar med ett färdigt system och bygger eget först när behovet är bevisat. Läs gärna [vad en textändring brukar kosta](/guider/vad-kostar-en-textandring) för kundens syn på saken.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är det dyrare att bygga eget CMS?",
      a: "På kort sikt kan det kännas billigare eftersom det inte finns någon månadsavgift. På lång sikt kostar underhållet ofta mer än licensen på ett färdigt system, särskilt om du har flera kunder.",
    },
    {
      q: "Kan jag börja med sitecms och bygga eget senare?",
      a: "Ja. Innehållet hämtas via ett REST-API och en liten klient, så sajtens komponenter påverkas lite om du byter källa senare. Du slipper då binda dig i förväg.",
    },
    {
      q: "Vad är det enklaste egna CMS:et?",
      a: "JSON- eller markdown-filer i repot med en enkel adminvy. Det fungerar för mycket små behov, men saknar oftast inloggning för kunden, bilduppladdning och cache-tömning utan ny deploy.",
    },
    {
      q: "Räcker det att kunden har tillgång till GitHub?",
      a: "För de flesta kunder nej. Git-baserad redigering kräver ett konto och förståelse för hur ändringar publiceras, och är sällan det en företagare vill göra.",
    },
  ],
  sources: [
    { title: "Next.js – revalidateTag", url: "https://nextjs.org/docs/app/api-reference/functions/revalidateTag" },
  ],
};

export default entry;
