import { FRAMEWORKS } from "../../site-facts";
import { jsBuildSnippet, jsPackageJsonSnippet } from "../../integration-snippets";
import type { ContentPage } from "../types";

const js = FRAMEWORKS.find((f) => f.key === "js")!;

const page: ContentPage = {
  slug: "docs/lagga-till-cms-med-javascript",
  title: "Lägga till ett CMS med ren JavaScript",
  h1: "Hur lägger jag till ett CMS utan ramverk, med ren JavaScript?",
  description:
    "Koppla en sajt utan Next.js, Astro, Nuxt eller SvelteKit till sitecms med kärnpaketet sitecms-js: init, ett byggskript, route-handlers och deploy hooks.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kör \`${js.init}\` i projektets rot och hämta innehållet med \`createSitecms().getContent()\` på servern eller i ett byggskript. Kärnpaketet \`sitecms-js\` har inga beroenden och fungerar i Node ${js.node} eller senare, Deno, Bun och Edge-runtimes. En statisk sajt byggs om via en deploy hook när kunden sparar eller publicerar.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "nar",
      heading: "När passar sitecms-js?",
      blocks: [
        {
          type: "p",
          text: "När sajten inte är byggd i Next.js, Astro, Nuxt eller SvelteKit: ett eget Node-skript, Eleventy, Express, en Cloudflare Worker eller ett annat ramverk. Ramverkspaketen bygger själva på `sitecms-js`, så klienten och CLI:t är desamma. Har sajten ett av de fyra ramverken, använd dess paket i stället, se [ramverk](/funktioner/ramverk).",
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init?",
      blocks: [
        { type: "code", lang: "bash", code: js.init },
        {
          type: "ul",
          items: [
            "kontrollerar nyckeln mot sitecms och sparar `CMS_API_KEY` i `.env.local` (som läggs i `.gitignore`)",
            "installerar `sitecms-js`",
            "skapar `sitecms.config.mjs`, eller `sitecms.config.ts` om projektet har `tsconfig.json`",
            'lägger till `"prebuild": "sitecms-js sync"` i `package.json` och synkar fälten',
            "skriver ut nästa steg: klienten och route-handlers för webhook, förhandsgranskning och trafik",
          ],
        },
        {
          type: "p",
          text: "Kommandot går att köra igen; config-filen skrivs aldrig över. Det skapar inga routes, eftersom de beror på hur sajten körs.",
        },
      ],
    },
    {
      id: "bygg",
      heading: "Hur ser ett byggskript ut?",
      blocks: [
        {
          type: "p",
          text: "Det här skriptet hämtar innehållet och skriver en HTML-fil. `createSitecms()` läser `CMS_API_KEY` från `process.env`, så lokalt läser du in `.env.local` med Nodes flagga `--env-file` (Node 20.6 eller senare). Hos webbhotellet finns variabeln redan i miljön.",
        },
        { type: "code", lang: "js", filename: "build.mjs", code: jsBuildSnippet() },
        { type: "code", lang: "json", filename: "package.json", code: jsPackageJsonSnippet() },
        {
          type: "p",
          text: "`npm run build` är till för webbhotellet, där `CMS_API_KEY` finns i miljön. Lokalt kör du `npm run build:lokalt`: `node build.mjs` läser inte `.env.local` och stoppar med `sitecms-js: apiKey saknas (CMS_API_KEY).` (`sync` i `prebuild` läser däremot `.env.local` själv).",
        },
        {
          type: "p",
          text: "`block(...).html` är färdig HTML för richtext och HTML-escapad text för text-block. `text()` ger råvärdet, `image()` ger `{ src, alt }` eller `null` och `seo()` ger sidans SEO-fält.",
        },
      ],
    },
    {
      id: "uppdatering",
      heading: "Hur uppdateras sajten när kunden publicerar?",
      blocks: [
        {
          type: "table",
          head: ["Sajten är", "Gör så här"],
          rows: [
            ["Statisk (byggs till filer)", "Klistra in webbhotellets deploy hook som revalidate-URL under Integration. sitecms POST:ar dit och sajten byggs om."],
            ["En server (Node, Worker, Edge)", "Ta emot webhooken med `handleRevalidateWebhook` och töm din cache i `onRevalidate`."],
          ],
        },
        {
          type: "code",
          lang: "ts",
          code: `import { handleRevalidateWebhook, handlePreview, handleEvents } from "sitecms-js/server";

// POST /api/sitecms/revalidate — sitecms anropar när innehållet ändras (signerat med API-nyckeln)
export const revalidate = (request: Request) =>
  handleRevalidateWebhook(request, { onRevalidate: async () => { /* töm din cache */ } });

// GET /api/sitecms/preview — panelen öppnar sajten i en iframe härifrån
export const preview = (request: Request) => handlePreview(request);

// POST /api/sitecms/events — den cookiefria trafikpixeln
export const events = (request: Request) => handleEvents(request);`,
        },
        {
          type: "p",
          text: "Handlers tar en Web-standard `Request` och returnerar en `Response`. `handleRevalidateWebhook` svarar 401 vid fel signatur och 200 `{ revalidated: true }` efter `onRevalidate`. Signaturformatet står i [dokumentationen](/docs#api-webhook).",
        },
      ],
    },
    {
      id: "utan-process-env",
      heading: "Hur gör jag i en runtime utan process.env?",
      blocks: [
        {
          type: "p",
          text: "Skicka nyckeln uttryckligen: `createSitecms({ apiKey: env.CMS_API_KEY })`. Route-handlers tar `{ env }` med ett objekt eller en funktion `(name) => värde`, till exempel `handlePreview(request, { env })` i en Cloudflare Worker. Variablerna läses vid varje anrop, aldrig vid bygget.",
        },
        {
          type: "p",
          text: "Förhandsgranskningen i webbläsaren startas med `startPreview()` från `sitecms-js/preview-client` och trafiken med `startAnalytics()` från `sitecms-js/analytics-client`. Utanför Next.js finns inget draft mode: en sida som ser cookien `sitecms_preview` är i förhandsgranskning och ska renderas dynamiskt, utan cache.",
        },
      ],
    },
    {
      id: "mer",
      heading: "Vad mer finns i klienten?",
      blocks: [
        {
          type: "ul",
          items: [
            "`getPosts()` och `getPost(slug)` för inlägg.",
            "`getEntries(nyckel, { limit, offset })`, `getEntriesPage()`, `getEntry(nyckel, slugEllerId)` och `getCollections()` för [egna innehållstyper](/docs/hamta-egna-innehallstyper-api).",
            "`locale` per anrop eller i `createSitecms({ locale })`, se [flera språk](/docs/flera-sprak-locale-api).",
            "`submitQuoteRequest()`, `uploadQuoteAttachment()` och `hashIp()` för offertförfrågningar (bara på servern).",
            "`createSitecms({ cache: { ttlSeconds: 300 } })` för en läscache i minnet, som `clearCache()` tömmer. Den är av som standard.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilken Node-version krävs?",
      a: `Node ${js.node} eller senare. Web Crypto används för webhooken, och paketets README rekommenderar Node 20 eller senare.`,
    },
    {
      q: "Kan jag använda sitecms utan något npm-paket alls?",
      a: "Ja, via REST-API:t med headern `x-api-key`. Paketet sköter dock signaturverifiering, förhandsgranskning och sync åt dig. Se [API-referensen](/docs#api).",
    },
    {
      q: "Fungerar sitecms-js i webbläsaren?",
      a: "Klientskripten för förhandsgranskning och trafik gör det. Själva klienten med API-nyckeln ska bara köras på servern eller vid bygget.",
    },
    {
      q: "Vad heter kommandot?",
      a: "Det heter som paketet: `npx sitecms-js init`. Det finns inget npm-paket som heter bara sitecms, och ramverkspaketen har egna kommandon som `npx sitecms-next init`.",
    },
  ],
  related: [
    { href: "/docs#ramverk-js", label: "sitecms-js i den fullständiga dokumentationen" },
    { href: "/docs#deploy-hooks", label: "Deploy hooks för statiska sajter" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper via API:t" },
  ],
  cta: {
    title: "Koppla sajten med sitecms-js",
    text: "30 dagar gratis och inget kort. Ett kommando och en miljövariabel.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
