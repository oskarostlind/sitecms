import type { CompareEntry } from "../types";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "decap-cms",
  name: "Decap CMS",
  title: "sitecms eller Decap CMS",
  h1: "sitecms eller Decap CMS: Git-baserat och gratis eller hanterad panel?",
  description:
    "Decap CMS eller sitecms? Ett gratis Git-baserat CMS med MIT-licens mot en hanterad tjänst för Next.js: inloggning, drift, språk och när Decap passar bättre.",
  published: "2026-11-30",
  modified: "2026-11-30",
  reviewed: "2026-11-30",
  answer:
    "Välj Decap CMS om du vill ha ett gratis, öppet CMS där innehållet ligger i ditt Git-repo och du kan sätta upp autentiseringen själv. Välj sitecms om du vill ha en färdig panel utan Git-konto för kunden, med uppdatering inom sekunder och offertförfrågningar. Decap kostar inget i licens men lägger arbetet på dig, sitecms kostar en månadsavgift och tar bort arbetet.",
  summary:
    "Öppet, Git-baserat CMS under MIT-licens. Det är en React-app som läggs till på sajten och sparar innehåll via GitHub, GitLab eller Bitbucket.",
  pricingModel:
    "Programvaran är gratis och öppen (MIT). Du behöver ett Git-konto och en inloggningsväg, och bygger och driftar resten själv.",
  bestFor: "Utvecklare som vill ha ett gratis, enkelt CMS för statiska sajter där innehållet ligger i Git.",
  officialUrl: "https://decapcms.org/",
  pricingUrl: null,
  rows: [
    {
      aspect: "Vad det är",
      them: "Öppen källkod för ditt Git-arbetsflöde. En React-app som du lägger till på sajten och kopplar till ett backend, och som använder GitHub-, GitLab- eller Bitbucket-API:et.",
      us: US.type,
    },
    {
      aspect: "Licens och pris",
      them: "MIT-licens. Gratis att använda, men du ansvarar för uppsättning och drift.",
      us: US.pricing,
    },
    {
      aspect: "Inloggning för redaktören",
      them: "Går via GitHub, GitLab eller Bitbucket, med fler backends som Azure, Gitea/Forgejo och Git Gateway i dokumentationen. Hur det passar icke-tekniska redaktörer beror på vilken backend du väljer.",
      us: "Redaktören bjuds in via e-post och loggar in i panelen. Inget Git-konto behövs.",
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "En adminsida på sajten med fält som du definierar i en konfigurationsfil. Editorial workflow finns som funktion.",
      us: US.edit,
    },
    {
      aspect: "Uppdatering efter ändring",
      them: "Ändringen blir en commit i repot. Sajten visar den när den har byggts och deployats.",
      us: "Ändringen syns inom sekunder via revalidering, utan ny deploy.",
    },
    {
      aspect: "Next.js",
      them: "Det finns en Next.js-guide, och Decap är plattformsoberoende och passar de flesta statiska sajtgeneratorer.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Dokumentationen har en konfigurationssida för i18n-stöd.",
      us: US.i18n,
    },
  ],
  chooseThem: [
    "Du vill ha ett gratis CMS under en vanlig öppen licens och inget abonnemang.",
    "Innehållet ska ligga som filer i repot och versionshanteras med koden.",
    "Redaktörerna är bekväma med eller har redan Git-konton.",
    "Sajten behöver språkversioner.",
    "Du har tid att sätta upp autentisering och bygget.",
  ],
  chooseUs: [
    "Kunden ska logga in med e-post och slippa Git-konton.",
    "Du vill att ändringar syns inom sekunder utan ny build.",
    "Du vill ha offertförfrågningar, besöksstatistik och live-förhandsgranskning färdigt.",
    "Du vill att någon annan driftar panelen, och är beredd att betala en månadsavgift per sajt.",
  ],
  sections: [],
  faq: [
    {
      q: "Är Decap CMS gratis?",
      a: "Ja, det är öppen källkod under MIT-licens. Du betalar inget för programvaran, men du sätter själv upp inloggning och bygge.",
    },
    {
      q: "Hur installerar jag Decap CMS?",
      a: "Enligt introduktionen lägger du till två filer på sajten och kopplar ihop backenden, antingen i ditt bygge eller genom att länka till en CDN. Hur du konfigurerar fält och inloggning beskrivs i deras installations- och konfigurationsguider.",
    },
    {
      q: "Fungerar Decap CMS med Next.js?",
      a: "Dokumentationen har en Next.js-guide, och Decap beskrivs som plattformsoberoende. Ändringar sparas som commits i repot, så de syns när sajten har byggts och deployats.",
    },
    {
      q: "Behöver kunden ett GitHub-konto för att använda Decap?",
      a: "Inloggningen bygger på leverantörer som GitHub, GitLab eller Bitbucket, med fler alternativ i dokumentationen. I sitecms bjuds kunden in via e-post och behöver inget Git-konto.",
    },
  ],
  sources: [
    { title: "Decap CMS – Intro", url: "https://decapcms.org/docs/intro/" },
    { title: "Decap CMS", url: "https://decapcms.org/" },
  ],
};

export default entry;
