import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "directus",
  name: "Directus",
  title: "sitecms eller Directus",
  h1: "sitecms eller Directus: databasdrivet backend eller färdigt CMS?",
  description:
    "Directus eller sitecms? Ett backend över din egen databas mot ett färdigt CMS som tjänst: licens, drift, prismodell och när Directus är det starkare valet.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-11-30",
  answer:
    "Välj Directus om du vill ha ett backend över din egen databas med REST och GraphQL, flöden och rollstyrd åtkomst, och kan driva det själv eller via deras molntjänst. Välj sitecms om du bara behöver en färdig panel för texter, bilder, nyheter och priser på en liten sajt byggd i kod. Directus är ett byggbart backend, sitecms är en färdig lösning.",
  summary:
    "Backend-plattform som kopplas till din databas och ger REST- och GraphQL-API:er, SDK, realtid, autentisering, filhantering, automationer och ett webbgränssnitt för data.",
  pricingModel:
    "Går att köra själv med Docker, eller som Directus Cloud. Molnplanerna Core, Team och Enterprise prissätts efter bland annat antal platser och samlingar, och licensen styr vilka gränser och funktioner som är gratis.",
  bestFor: "Utvecklare som vill ha ett datadrivet backend över en egen databas, med egna modeller och åtkomstregler.",
  officialUrl: "https://directus.com/",
  pricingUrl: "https://directus.com/pricing",
  rows: [
    {
      aspect: "Vad det är",
      them: "Backend-plattform som kopplas till din databas och ger REST och GraphQL, SDK, realtid, autentisering och filhantering, med en Data Studio för teamet.",
      us: US.type,
    },
    {
      aspect: "Licens",
      them: "Monospace Sustainable Core License (MSCL). Enligt deras licenstext är all användning utom konkurrerande användning tillåten, och programvaran blir tillgänglig under GPL-3.0 fyra år efter utgivning. Deras sidor anger att kärnan går att köra utan licens, medan högre gränser och extra funktioner kräver betald licens.",
      us: "npm-paketen är MIT-licensierade. Själva tjänsten är sluten, körs av oss och går inte att köra på egen server.",
    },
    {
      aspect: "Prismodell",
      them: "Gratis att köra själv (enligt deras FAQ). Molnplanerna Core, Team och Enterprise prissätts bland annat efter platser, samlingar, flöden och hur länge historik sparas. Core har ett tak på tre platser. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Drift och underhåll",
      them: "Egen drift med Docker, eller Directus Cloud som är fullt hanterat med automatiska uppdateringar.",
      us: US.ops,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Data Studio, en webbapp för att hantera innehåll, filer, användare och dashboards, med åtkomstregler per roll.",
      us: US.edit,
    },
    {
      aspect: "Versionshistorik",
      them: "Hur länge historiken sparas i Directus Cloud är en av sakerna som skiljer molnplanerna åt, enligt deras prissida.",
      us: US.history,
    },
    {
      aspect: "API",
      them: "REST och GraphQL, plus SDK och realtid.",
      us: US.api,
    },
    {
      aspect: "Flexibilitet",
      them: "Hög. Du kopplar den till din databas och modellerar samlingar och automationer (Flows).",
      us: US.model,
    },
  ],
  chooseThem: [
    "Du vill ha ett backend över en egen databas, inte bara ett sidinnehåll.",
    "Du behöver GraphQL, realtid, automationer eller detaljerade åtkomstregler.",
    "Du vill driva allt själv på egen infrastruktur.",
    "Innehållet ska delas mellan en sajt, en app och andra system.",
  ],
  chooseUs: [
    "Du vill slippa driva en databas och ett backend åt varje kund.",
    "Sajten är liten och kunden bara ändrar texter, bilder, nyheter och priser.",
    "Du vill ha en färdig panel och ett fast pris per sajt.",
    "Du vill ha en kod- och licenssituation som är enkel: MIT för paketen, en tjänst för resten.",
  ],
  sections: [],
  faq: [
    {
      q: "Är Directus gratis?",
      a: "Enligt Directus FAQ är det gratis att köra själv. Molntjänsten kostar, i planerna Core, Team och Enterprise. Deras licens anger att högre gränser och extra funktioner kräver betald licens, så läs den innan du bygger något kommersiellt.",
    },
    {
      q: "Vilken licens har Directus?",
      a: "Monospace Sustainable Core License (MSCL-1.0). Enligt licenstexten är all användning utom konkurrerande användning tillåten, och programvaran blir tillgänglig under GPL-3.0 fyra år efter utgivning. Läs licensen själv för din användning.",
    },
    {
      q: "Är sitecms enklare än Directus?",
      a: "För en liten företagssajt, ja: sitecms är en färdig panel med fält och egna innehållstyper som du deklarerar i kod. Directus är ett bredare backend som du konfigurerar och driver, vilket ger mer frihet men mer att sköta.",
    },
    {
      q: "Kan Directus användas som CMS till en Next.js-sajt?",
      a: "Ja, det ger REST- och GraphQL-API:er som en Next.js-sajt kan hämta från. Du bygger själv hämtning, cache och förhandsvisning.",
    },
  ],
  sources: [
    { title: "Directus – Pricing", url: "https://directus.com/pricing" },
    { title: "Directus Docs – Overview", url: "https://directus.com/docs/getting-started/overview" },
    { title: "Directus – License", url: "https://directus.com/license" },
  ],
};

export default entry;
