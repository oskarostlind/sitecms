import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "payload",
  name: "Payload",
  title: "sitecms eller Payload",
  h1: "sitecms eller Payload: CMS inuti din Next.js-app eller som tjänst?",
  description:
    "Payload eller sitecms för en Next.js-sajt? Egen databas och drift mot färdig tjänst, plus live preview, flera språk och när Payload är bättre.",
  published: "2026-11-30",
  modified: "2026-12-22",
  reviewed: "2026-12-01",
  answer:
    "Välj Payload om du vill ha ett fullständigt, öppet CMS som körs inuti din egen Next.js-app med egen databas, relationer och åtkomstregler i kod. Välj sitecms om du vill slippa databas, drift och uppdateringar och vill ha en färdig panel med utkast, versionshistorik, flera språk och roller, även för Astro, Nuxt eller SvelteKit. Payload ger mer kontroll, sitecms ger mindre att underhålla.",
  summary:
    "Öppet CMS under MIT-licens som installeras direkt i Next.js-appens /app-mapp och körs med din egen databas.",
  pricingModel:
    "Programvaran är gratis och öppen. Du betalar för databas och hosting och lägger tid på drift och uppdateringar.",
  bestFor: "Utvecklare som vill äga hela stacken och köra CMS och sajt i samma Next.js-app.",
  officialUrl: "https://payloadcms.com/",
  pricingUrl: null,
  rows: [
    {
      aspect: "Vad det är",
      them: "Öppet CMS och appramverk under MIT. Installeras i Next.js-appens /app-mapp.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Programvaran är gratis. Du betalar för databas och hosting, och lägger tid på drift.",
      us: US.pricing,
    },
    {
      aspect: "Drift och underhåll",
      them: "Du driftar själv, med MongoDB, Postgres eller SQLite. Payload kräver vissa Next.js-versioner, så uppgraderingar behöver samordnas.",
      us: US.ops,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Adminpanel som du konfigurerar i kod, med egna innehållstyper och fält.",
      us: US.edit,
    },
    {
      aspect: "Utkast och versionshistorik",
      them: "Versions sparar en historik med fullständiga kopior av dokumentet som går att jämföra och återställa i adminpanelen. Med drafts påslaget styr du vilka dokument som är publicerade och vilka som är utkast.",
      us: `${US.drafts} ${US.history}`,
    },
    {
      aspect: "Förhandsvisning",
      them: "Live Preview visar sajten i en iframe i adminpanelen och uppdateras medan man skriver.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Native: CMS och sajt kan leva i samma app och deploya tillsammans.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Inbyggt, på fältnivå, utan gräns för antalet språk.",
      us: US.i18n,
    },
  ],
  chooseThem: [
    "Du vill att CMS och sajt är en och samma Next.js-app med en deploy.",
    "Du behöver relationer mellan innehållstyper, åtkomstregler i kod eller fler innehållstyper och fält än sitecms gränser.",
    `Sajten ska finnas på fler än ${LIMITS.locales} språk.`,
    "Du vill äga data och kod fullt ut och har någon som sköter driften.",
    "Redaktörerna behöver ett gränssnitt på något annat språk än svenska eller engelska.",
  ],
  chooseUs: [
    "Du vill slippa databas, backup och versionssamordning mellan CMS och Next.js.",
    "Kundens sajt är liten och behovet är texter, bilder, nyheter och priser.",
    "Du vill hålla CMS:et utanför kundens kodbas så att det inte påverkar Next.js-uppgraderingar.",
    "Sajten är byggd i Astro, Nuxt eller SvelteKit och inte i Next.js.",
    "Du vill ha ett fast pris per sajt.",
  ],
  sections: [
    {
      id: "samma-app",
      heading: "Vad betyder det att CMS:et ligger i samma app?",
      blocks: [
        {
          type: "p",
          text: "Med Payload blir adminpanelen en del av din Next.js-app. Det ger få rörliga delar utåt, men du ansvarar för databasen, och Payloads installationsguide anger att bara vissa Next.js-versioner fungerar. Med sitecms ligger panelen hos oss och sajten pratar med den via ett API, så Next.js-versionen styrs bara av sitecms-next (version 14.2 eller senare).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Payload gratis?",
      a: "Ja, programvaran är öppen källkod under MIT-licens. Du betalar för databas och hosting, och lägger egen tid på drift och uppdateringar.",
    },
    {
      q: "Kan Payload och sitecms användas till samma sajt?",
      a: "Det finns ingen anledning, eftersom båda löser samma sak. Välj ett av dem utifrån om du vill driva CMS:et själv eller inte.",
    },
    {
      q: "Är sitecms enklare för kunden än Payload?",
      a: "Kundens vy i sitecms har få fält och är byggd för icke-tekniska redaktörer. Payloads panel kan göras lika enkel, men det är något utvecklaren själv bygger och konfigurerar.",
    },
    {
      q: "Vad händer om jag vill ha flera språk senare?",
      a: `sitecms har [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak), med översättning fält för fält och standardspråket som reserv där en översättning saknas. Behöver du fler språk än så, eller vill du styra lokaliseringen helt i kod, passar Payload bättre: där är lokaliseringen inbyggd på fältnivå utan gräns för antalet språk.`,
    },
  ],
  sources: [
    { title: "Payload – GitHub", url: "https://github.com/payloadcms/payload" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
    { title: "Payload – Live Preview", url: "https://payloadcms.com/docs/live-preview/overview" },
    { title: "Payload – Versions", url: "https://payloadcms.com/docs/versions/overview" },
    { title: "Payload – Localization", url: "https://payloadcms.com/docs/configuration/localization" },
  ],
};

export default entry;
