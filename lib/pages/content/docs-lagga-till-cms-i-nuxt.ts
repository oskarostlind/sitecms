import { FRAMEWORKS } from "../../site-facts";
import { nuxtConfigSnippet, nuxtPageSnippet, SNIPPET_FILES } from "../../integration-snippets";
import type { ContentPage } from "../types";

const nuxt = FRAMEWORKS.find((f) => f.key === "nuxt")!;

const page: ContentPage = {
  slug: "docs/lagga-till-cms-i-nuxt",
  title: "Lägga till ett CMS i Nuxt med sitecms-nuxt",
  h1: "Hur lägger jag till ett CMS i en Nuxt-sajt?",
  description:
    "Koppla en Nuxt 4-sajt till sitecms med npx sitecms-nuxt init: modulen, composables som useSitecmsContent, Nitro-cachen som töms vid publicering, deploy hooks.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kör \`${nuxt.init}\` i projektets rot. Kommandot sparar \`CMS_API_KEY\` i \`.env\`, lägger \`"sitecms-nuxt"\` i \`modules\` och skapar \`${SNIPPET_FILES.config}\`. Hämta innehållet med \`useSitecmsContent()\` och de andra composables, lägg nyckeln hos webbhotellet och deploya. Paketet kräver ${nuxt.requires} och Node 20.19+ i 20-serien eller 22.12+.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "krav",
      heading: "Vad krävs?",
      blocks: [
        {
          type: "ul",
          items: [
            `${nuxt.requires} (paketets README anger att version 0.1 är provad mot Nuxt 4.7; Nuxt 3 stöds inte).`,
            "Node `^20.19.0 || >=22.12.0` (engines i paketet).",
            "En sajt i sitecms-panelen och dess API-nyckel, som finns under Integration.",
          ],
        },
        {
          type: "p",
          text: `Paketet \`${nuxt.pkg}\` (version ${nuxt.version}) är en Nuxt-modul som bygger på kärnpaketet \`sitecms-js\`. Alla paket står under [ramverk](/funktioner/ramverk).`,
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init?",
      blocks: [
        { type: "code", lang: "bash", code: nuxt.init },
        {
          type: "ul",
          items: [
            "kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs",
            "sparar `CMS_API_KEY` i `.env` (Nuxt läser `.env`, inte `.env.local`) och ser till att `.gitignore` täcker den",
            "installerar `sitecms-nuxt` om det saknas",
            "lägger `'sitecms-nuxt'` först i `modules` i `nuxt.config.ts`, eller skriver ut exakt vad som ska läggas till",
            `skapar \`${SNIPPET_FILES.config}\` från strukturen i sitecms, annars ett kort exempel`,
            'lägger till `"prebuild": "sitecms-nuxt sync"` och `"pregenerate": "sitecms-nuxt sync"` (`nuxt generate` kör inte `prebuild`) och synkar direkt',
          ],
        },
        {
          type: "p",
          text: "Routerna (revalidate, events, preview), pluginen och headern läggs till av modulen, så det finns inga filer att skapa. Utan init ser konfigurationen ut så här:",
        },
        { type: "code", lang: "ts", filename: "nuxt.config.ts", code: nuxtConfigSnippet() },
      ],
    },
    {
      id: "hamta",
      heading: "Hur hämtar jag innehållet?",
      blocks: [
        { type: "code", lang: "vue", filename: "app/pages/index.vue", code: nuxtPageSnippet() },
        {
          type: "p",
          text: "En sida i `app/pages/` visas bara om `app/app.vue` renderar `<NuxtPage />`. Nuxts minimal-mall (`npm create nuxt`) har `<NuxtWelcome />` där: byt den mot `<NuxtPage />`, annars ser du fortfarande välkomstsidan.",
        },
        {
          type: "table",
          head: ["Composable", "Ger"],
          rows: [
            ["`useSitecmsContent(options?)`", "Hela sajtens innehåll: sidor med block, tjänster och SEO"],
            ["`useSitecmsPosts(options?)`", "Publicerade inlägg, nyast först"],
            ["`useSitecmsPost(slug, options?)`", "Ett inlägg eller `null`"],
            ["`useSitecmsEntries(key, options?)`", "Publicerade poster i en samling (`limit`, `offset`)"],
            ["`useSitecmsEntry(key, slug, options?)`", "En post (slug eller id) eller `null`"],
          ],
        },
        {
          type: "p",
          text: "Composables är auto-importerade och bygger på `useAsyncData`. `options` tar `locale` samt `lazy`, `server` och `immediate`. Hjälparna `text`, `image`, `block` och `seo` importeras från `sitecms-nuxt/helpers`; `editable` auto-importeras i mallarna. Huvudingången `sitecms-nuxt` får inte importeras från appkod.",
        },
      ],
    },
    {
      id: "nyckeln",
      heading: "Hur stannar API-nyckeln på servern?",
      blocks: [
        {
          type: "p",
          text: "Modulen lägger en privat `runtimeConfig.sitecms`, aldrig under `public`. Servern läser nyckeln vid körning från `NUXT_SITECMS_API_KEY` eller `CMS_API_KEY`, så den bakas inte in i bygget och når aldrig klientbunten. Composables hämtar via modulens egna serverroutes (`/api/sitecms/data/…`), som anropar sitecms med nyckeln.",
        },
        {
          type: "p",
          text: "I `server/` finns `useSitecms(event)` med hela klienten, till exempel för offertförfrågningar med `submitQuoteRequest()`.",
        },
      ],
    },
    {
      id: "cache",
      heading: "Hur uppdateras sajten när kunden publicerar?",
      blocks: [
        {
          type: "p",
          text: "Innehållet från composables cachas i Nitro i `cacheSeconds` (standard 60, alltid 0 i `nuxt dev`). När kunden sparar, eller publicerar om sajten har utkastläge, anropar sitecms `POST /api/sitecms/revalidate`. Ett verifierat anrop tömmer modulens cache, route rules-cachen (`swr`), cachade handlers och cachade funktioner.",
        },
        {
          type: "table",
          head: ["", "SSR eller hybrid (`nuxt build`)", "Helt statisk (`nuxt generate`)"],
          rows: [
            ["Uppdatering", "Revalidate-routen tömmer cachen (och anropar `SITECMS_DEPLOY_HOOK_URL` om den är satt)", "Deploy hook som revalidate-URL: nytt bygge"],
            ["Live-förhandsgranskning", "Ja", "Nej"],
            ["Besöksstatistik", "Ja", "Nej"],
            ["Sync", "`prebuild`", "`pregenerate`"],
          ],
        },
        {
          type: "warning",
          title: "Flera instanser och isr",
          text: "Nitros cache ligger i minnet per instans, så webhooken tömmer bara den instans som tar emot den. Kör du flera instanser, välj en delad lagring. `isr` cachar i webbhotellets CDN, utanför Nitro, och nås inte av webhooken.",
        },
      ],
    },
    {
      id: "forhandsgranskning",
      heading: "Hur fungerar förhandsgranskningen?",
      blocks: [
        {
          type: "p",
          text: "Modulen lägger till `/api/sitecms/preview`, en servermiddleware som sätter `frame-ancestors` för panelen vid körning och ett klientplugin som bara startar i förhandsgranskningen och hämtar om data med `refreshNuxtData()`. Du markerar redigerbara element med `v-bind=\"editable('home', 'hero.title')\"`. Förhandsgranskningen gäller `useSitecmsContent()`; inlägg och poster visar publicerat innehåll. Ta bort `X-Frame-Options` om sajten sätter den.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Fungerar sitecms-nuxt med Nuxt 3?",
      a: "Nej. Version 0.1 är byggd för Nuxt 4, och Nuxt 3 deklareras inte som stödd.",
    },
    {
      q: "Varför sparas nyckeln i .env och inte .env.local?",
      a: "Nuxt läser `.env`. Init lägger filen i `.gitignore`. Hos webbhotellet sätter du `CMS_API_KEY` som vanlig miljövariabel.",
    },
    {
      q: "Fungerar det med nuxt generate?",
      a: "Ja. Innehållet förrenderas vid bygget och `pregenerate` kör sync. Klistra in en deploy hook som revalidate-URL så byggs sajten om när innehållet ändras. Förhandsgranskning och trafik är då av.",
    },
    {
      q: "Hur hämtar jag ett annat språk?",
      a: "Skicka `locale`, till exempel `useSitecmsContent({ locale: \"en\" })`. Utan `locale` levereras standardspråket som förut. Se [flera språk med ?locale=](/docs/flera-sprak-locale-api).",
    },
  ],
  related: [
    { href: "/docs#ramverk-nuxt", label: "Nuxt i den fullständiga dokumentationen" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs/flera-sprak-locale-api", label: "Flera språk med ?locale=" },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper via API:t" },
  ],
  cta: {
    title: "Koppla din Nuxt-sajt",
    text: "30 dagar gratis och inget kort. Ett kommando och en miljövariabel.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
