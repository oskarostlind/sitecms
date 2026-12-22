import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "strapi",
  name: "Strapi",
  title: "sitecms eller Strapi",
  h1: "sitecms eller Strapi: självhostat CMS eller färdig tjänst?",
  description:
    "Strapi eller sitecms? Skillnaden mellan ett CMS du driftar själv och en hanterad tjänst: pris, drift, flera språk och förhandsvisning.",
  published: "2026-11-30",
  modified: "2026-12-22",
  reviewed: "2026-11-30",
  answer:
    "Välj Strapi om du vill äga och driftsätta ditt CMS själv, modellera innehållstyper med relationer eller använda GraphQL. Välj sitecms om du hellre slipper drifta något och vill ha en färdig panel med utkast, versionshistorik, flera språk och egna roller till en sajt byggd i Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript. Strapis kostnad är drift och din tid, sitecms kostnad är en månadsavgift per sajt.",
  summary:
    "CMS som du installerar och driftar själv. Community-utgåvan är gratis under MIT-licens, och betalda utgåvor lägger till bland annat live-förhandsgranskning och innehållshistorik.",
  pricingModel:
    "Gratis Community-utgåva som du driftar själv. De betalda utgåvorna har en fast månadsavgift plus avgift per användare, och Enterprise offereras. Strapi Cloud är en separat hostingtjänst.",
  bestFor: "Utvecklare som vill driftsätta och äga sitt CMS, med egna innehållstyper, relationer och GraphQL.",
  officialUrl: "https://strapi.io/",
  pricingUrl: "https://strapi.io/pricing-cms",
  rows: [
    {
      aspect: "Vad det är",
      them: "CMS som du installerar och driftar själv. Community-utgåvan är öppen källkod under MIT.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Community är gratis. Betalda självhostade utgåvor tar en fast månadsavgift plus avgift per användare, Enterprise offereras. Hosting och drift kommer ovanpå, om du inte väljer Strapi Cloud.",
      us: US.pricing,
    },
    {
      aspect: "Drift och underhåll",
      them: "Du driftar själv eller hostar på Strapi Cloud, som är en hostingplattform för Strapi-projekt. Uppdateringar och backup är ditt ansvar vid egen drift.",
      us: US.ops,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Adminpanel med innehållstyper som du bygger i Content-Type Builder. Rollbaserad åtkomst ingår i Community.",
      us: US.edit,
    },
    {
      aspect: "Roller",
      them: "Rollbaserad åtkomst ingår i Community.",
      us: US.roles,
    },
    {
      aspect: "Versionshistorik",
      them: "Innehållshistorik ingår inte i Community utan i de betalda utgåvorna, enligt deras prissida.",
      us: US.history,
    },
    {
      aspect: "Förhandsvisning",
      them: "Live Preview ingår inte i Community, utan i de betalda utgåvorna enligt deras prissida.",
      us: US.preview,
    },
    {
      aspect: "API",
      them: "REST och GraphQL.",
      us: US.api,
    },
    {
      aspect: "Flera språk",
      them: "Internationalisering finns som en gratisfunktion, avstängd från början och aktiveras per innehållstyp.",
      us: US.i18n,
    },
  ],
  chooseThem: [
    "Du vill drifta och äga CMS:et själv, till exempel av dataskäl eller för att slippa en månadsavgift.",
    "Du behöver egna innehållstyper och relationer mellan dem.",
    "Du vill använda GraphQL.",
    "Projektet är större än en liten företagssajt och teamet kan sköta driften.",
    "Redaktörerna behöver ett gränssnitt på något annat språk än svenska eller engelska.",
  ],
  chooseUs: [
    "Du vill inte drifta, uppdatera och säkerhetskopiera ett CMS åt varje kund.",
    "Sajten är en liten sajt där kunden ändrar texter, bilder, nyheter och priser.",
    "Du vill ha live-förhandsgranskning och versionshistorik utan att uppgradera till en betald utgåva.",
    "Du vill ha ett enkelt, fast pris per sajt.",
  ],
  sections: [],
  faq: [
    {
      q: "Är Strapi gratis?",
      a: "Community-utgåvan är gratis och släpps under MIT-licens, men du driftar den själv. Funktioner som live-förhandsgranskning och innehållshistorik finns i de betalda utgåvorna enligt Strapis prissida.",
    },
    {
      q: "Vad är skillnaden mellan Strapi och Strapi Cloud?",
      a: "Strapi är själva CMS-programvaran. Strapi Cloud är en hostingplattform där du kan köra ditt Strapi-projekt utan att driftsätta det själv. Det är inte samma sak som en färdig SaaS-version av CMS:et.",
    },
    {
      q: "Är sitecms billigare än Strapi?",
      a: "Det beror på vad du räknar in. Strapi Community kostar inget i licens, men du betalar för server och din tid. sitecms kostar en månadsavgift per sajt och kräver ingen drift från er.",
    },
    {
      q: "Kan jag köra sitecms själv på egen server?",
      a: "Nej. sitecms erbjuds som tjänst och går inte att köra på egen server. npm-paketen är MIT-licensierade, men panelen och API:t körs av oss. Är egen drift ett krav passar Strapi bättre.",
    },
  ],
  sources: [
    { title: "Strapi – Pricing (CMS)", url: "https://strapi.io/pricing-cms" },
    { title: "Strapi – Pricing (self-hosted)", url: "https://strapi.io/pricing-self-hosted" },
    { title: "Strapi Docs – Internationalization", url: "https://docs.strapi.io/cms/features/internationalization" },
    { title: "Strapi Docs – Cloud fundamentals", url: "https://docs.strapi.io/cloud/cloud-fundamentals" },
  ],
};

export default entry;
