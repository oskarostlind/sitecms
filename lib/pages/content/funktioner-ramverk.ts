import { TRIAL_DAYS } from "../../billing/plans";
import { FRAMEWORKS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const docsFor: Record<string, string> = {
  nextjs: "/docs/lagga-till-cms-i-nextjs",
  astro: "/docs/lagga-till-cms-i-astro",
  nuxt: "/docs/lagga-till-cms-i-nuxt",
  sveltekit: "/docs/lagga-till-cms-i-sveltekit",
  js: "/docs/lagga-till-cms-med-javascript",
};

const page: ContentPage = {
  slug: "funktioner/ramverk",
  title: "Ramverk som fungerar med sitecms",
  h1: "Vilka ramverk fungerar med sitecms?",
  description:
    "sitecms har egna npm-paket för Next.js, Astro, Nuxt och SvelteKit, och kärnpaketet sitecms-js för ren JavaScript. Varje paket kopplas med ett kommando.",
  eyebrow: "Funktioner",
  schema: "Article",
  pair: { sv: "/funktioner/ramverk", en: "/en/frameworks" },
  answer: `sitecms har ett npm-paket per ramverk: ${FRAMEWORKS.map((f) => `${f.pkg} för ${f.key === "js" ? "ren JavaScript" : f.name}`).join(", ")}. Varje paket ger en typad klient och kopplas med ett kommando, till exempel \`npx sitecms-astro init\`, och miljövariabeln CMS_API_KEY. Andra språk kan läsa REST-API:t direkt från servern.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "paket",
      heading: "Vilket paket ska jag använda?",
      blocks: [
        {
          type: "table",
          caption: "Paketen i release 1.0",
          head: ["Ramverk", "Paket", "Krav", "Koppla med", "Guide"],
          rows: FRAMEWORKS.map((f) => [
            f.name,
            `\`${f.pkg}\` ${f.version}`,
            `${f.requires}, Node ${f.node} eller senare`,
            `\`${f.init}\``,
            `[Kom igång](${docsFor[f.key]})`,
          ]),
        },
        {
          type: "p",
          text: "Ramverkspaketen bygger på kärnpaketet `sitecms-js`, så klienten, hjälparna och kommandona fungerar likadant överallt. Alla paket har licensen MIT, och kärnpaketet har inga beroenden. Själva tjänsten, panelen och API:t körs av sitecms och går inte att installera på egen server.",
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init-kommandot?",
      blocks: [
        {
          type: "p",
          text: "Skapa sajten i panelen, kopiera API-nyckeln under **Integration** och kör ramverkets kommando i projektets rot:",
        },
        { type: "code", lang: "bash", code: FRAMEWORKS.map((f) => `${f.init} <api-nyckel>   # ${f.name}`).join("\n") },
        {
          type: "ol",
          items: [
            "Kontrollerar projektet och nyckeln mot sitecms innan något skrivs.",
            "Sparar `CMS_API_KEY` i `.env.local` (Nuxt: `.env`) och ser till att filen inte checkas in.",
            "Installerar paketet om det saknas.",
            "Skapar `sitecms.config.ts` där du deklarerar sidornas fält och eventuella samlingar.",
            "Lägger till `sync` före bygget, så att fälten i konfigurationen alltid finns i panelen.",
            "Lägger till routes för uppdatering när kunden publicerar, förhandsgranskning och cookiefri statistik. I Next.js och SvelteKit skapas filer, i Astro och Nuxt sköter integrationen respektive modulen det.",
          ],
        },
        {
          type: "p",
          text: "Kommandot går att köra flera gånger och skriver aldrig över `sitecms.config` eller filer du redan har. Sedan lägger du `CMS_API_KEY` som miljövariabel hos webbhotellet och deployar.",
        },
      ],
    },
    {
      id: "jamforelse",
      heading: "Vad fungerar i vilket ramverk?",
      blocks: [
        {
          type: "table",
          caption: "Funktioner per paket. \"Server\" betyder att sidan renderas vid anropet, inte förrenderas vid bygget.",
          head: ["", "Next.js", "Astro", "Nuxt", "SvelteKit", "Ren JS"],
          rows: [
            ["Hämta sidor, inlägg och tjänster", "Ja", "Ja", "Ja", "Ja", "Ja"],
            ["Flera språk (`locale`)", "Ja", "Ja", "Ja", "Ja", "Ja"],
            ["Samlingar (`getEntries`)", "Ja", "Ja", "Ja", "Ja", "Ja"],
            ["Uppdatering utan deploy", "Cache-tagg", "Server, annars deploy hook", "Server, annars deploy hook", "Server, annars deploy hook", "Egen route eller deploy hook"],
            ["Live-förhandsgranskning", "Ja", "Sidor som renderas på servern", "SSR", "SSR", "Med route-handlers och klientskriptet"],
            ["Klicka-för-att-redigera (`editable()`)", "Ja", "Ja", "Ja", "Ja", "Ja"],
            ["Cookiefri statistik", "Ja", "Kräver server", "Kräver server", "Kräver server", "Med route-handler"],
          ],
        },
        {
          type: "p",
          text: "En helt statisk sajt fungerar med alla paket: innehållet hämtas vid bygget, och du klistrar in webbhotellets deploy hook som revalidate-URL i panelen så att sajten byggs om när kunden publicerar. Live-förhandsgranskning kräver att sidan renderas på servern. Detaljerna per ramverk står i respektive guide i tabellen ovan.",
        },
      ],
    },
    {
      id: "rest",
      heading: "Fungerar sitecms utan JavaScript-ramverk?",
      blocks: [
        {
          type: "p",
          text: "Ja, på två sätt. `sitecms-js` fungerar i Node 18.17 eller senare, Deno, Bun och edge-miljöer som Cloudflare Workers, och har färdiga route-handlers med vanliga `Request` och `Response`. Kör du ett annat språk på servern, till exempel PHP eller Python, hämtar du innehållet från REST-API:t med API-nyckeln i headern `x-api-key`:",
        },
        {
          type: "code",
          lang: "bash",
          code: `curl https://sitecms.se/api/v1/site/content \\
  -H "x-api-key: $CMS_API_KEY"`,
        },
        {
          type: "p",
          text: "Nyckeln ska bara finnas på servern, aldrig i webbläsaren. Hela API:t står i [dokumentationen](/docs) och i [lägga till ett CMS med JavaScript](/docs/lagga-till-cms-med-javascript).",
        },
      ],
    },
    {
      id: "kunden",
      heading: "Märker kunden vilket ramverk sajten är byggd i?",
      blocks: [
        {
          type: "p",
          text: "Nej. Panelen, fälten, [utkasten](/funktioner/utkast-och-publicering), [språken](/funktioner/flera-sprak) och [rollerna](/funktioner/roller-och-behorigheter) är desamma oavsett ramverk. Det enda som kan skilja är förhandsgranskningen, som bara fungerar på sidor som renderas på servern, och hur snabbt en publicering syns på en statisk sajt som byggs om.",
        },
      ],
    },
    {
      id: "gor-inte",
      heading: "Det här gör det inte",
      blocks: [
        {
          type: "ul",
          items: [
            "**Inget paket för Remix, React Router, Gatsby, Angular eller Eleventy.** Använd `sitecms-js` eller REST-API:t.",
            "**Ingen koppling till WordPress, Wix, Squarespace eller Webflow.** sitecms är för sajter som någon har byggt i kod.",
            "**Inget GraphQL-API.** Paketen och REST-API:t är vägarna in.",
            "**Next.js Pages Router stöds inte av sitecms-next.** Paketet kräver App Router.",
            "**Nuxt 3 och Astro 4 deklareras inte som stödda.** Kraven i tabellen ovan gäller.",
            "**Ingen förhandsgranskning på förrenderade sidor.** En statisk fil har ingen request som kan läsa förhandsgranskningens cookie.",
            "**API-nyckeln får inte användas i webbläsaren.** Allt innehåll hämtas på servern eller vid bygget.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Fungerar sitecms med Astro?",
      a: "Ja. Paketet sitecms-astro kräver Astro 5 eller senare och kopplas med npx sitecms-astro init. Statiska Astro-sajter uppdateras via en deploy hook, och sidor som renderas på servern kan förhandsgranskas live.",
    },
    {
      q: "Fungerar sitecms med Nuxt och Vue?",
      a: "Ja, med Nuxt 4. Paketet sitecms-nuxt är en Nuxt-modul med composables som useSitecmsContent och useSitecmsEntries, och kopplas med npx sitecms-nuxt init.",
    },
    {
      q: "Fungerar sitecms med SvelteKit?",
      a: "Ja. Paketet sitecms-sveltekit kräver SvelteKit 2 eller 3 med Svelte 5 och kopplas med npx sitecms-sveltekit init, som skapar endpoints för uppdatering, förhandsgranskning och statistik.",
    },
    {
      q: "Kan jag använda sitecms utan ramverk?",
      a: "Ja. Kärnpaketet sitecms-js är en klient utan beroenden som de andra paketen bygger på, och REST-API:t går att anropa direkt från servern i vilket språk som helst.",
    },
    {
      q: "Kostar paketen något?",
      a: `Nej. Paketen har licensen MIT. Det du betalar för är tjänsten, och alla ramverk ingår i alla planer. ${TRIAL_PHRASE}.`,
    },
  ],
  related: [
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro", note: "Ärlig översikt med alternativen." },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt", note: "Ärlig översikt med alternativen." },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit", note: "Ärlig översikt med alternativen." },
    { href: "/guider/valja-cms-at-kund-astro-nuxt-sveltekit", label: "Läs mer: CMS åt kunden i Astro, Nuxt eller SvelteKit", note: "Guide för frilansare och byråer." },
    { href: "/docs/lagga-till-cms-i-astro", label: "Lägga till ett CMS i Astro" },
    { href: "/docs/lagga-till-cms-i-nuxt", label: "Lägga till ett CMS i Nuxt" },
    { href: "/docs/lagga-till-cms-i-sveltekit", label: "Lägga till ett CMS i SvelteKit" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i Next.js" },
    { href: "/for-utvecklare", label: "sitecms för utvecklare", note: "Kopplingen, priset och begränsningarna." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Koppla ditt projekt",
    text: `${TRIAL_PHRASE}. Ett kommando och en miljövariabel per sajt.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
