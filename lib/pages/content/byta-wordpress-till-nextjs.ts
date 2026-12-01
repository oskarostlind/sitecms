import { TRIAL_DAYS } from "../../billing/plans";
import { INIT_CMD, LIMITS, NEXT_MIN_VERSION, TRIAL_PHRASE } from "../../site-facts";
import { npmConfigSnippet, npmSeoSnippet } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "byta/wordpress-till-nextjs",
  title: "Byta från WordPress till Next.js med ett CMS",
  h1: "Byta från WordPress till Next.js med ett CMS: så går det till",
  description:
    "Så flyttar du en företagssajt från WordPress till Next.js och ett CMS som kunden kan redigera: steg, vad som inte flyttas och hur du behåller sökplaceringen.",
  eyebrow: "Byta CMS",
  schema: "Article",
  answer: `Att byta från WordPress till Next.js betyder att sajten byggs om i kod och att innehållet flyttas för hand. Ingen import finns. Du kartlägger vad kunden ändrar, bygger sidorna, kopplar sitecms med \`${INIT_CMD}\`, lägger in innehållet och sätter 308-omdirigeringar från de gamla adresserna så att sökplaceringen följer med.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "passar-det",
      heading: "Passar det att byta från WordPress?",
      blocks: [
        {
          type: "p",
          text: "Byt inte bara för att byta. En WordPress-sajt som fungerar och uppdateras av kunden behöver ofta inte flyttas. Det finns skäl som håller: sajten är långsam eller ofta sönder av uppdateringar, du vill äga koden och designen utan tema och plugins, eller kunden använder bara en liten del av WordPress och vill ha ett enklare gränssnitt.",
        },
        {
          type: "p",
          text: "Det finns också skäl att stanna. Behöver sajten e-handel, en mängd plugins eller innehåll med referenser mellan typer fungerar inte sitecms, och då är en annan väg bättre. Föredrar du Astro, Nuxt eller SvelteKit framför Next.js fungerar stegen nedan likadant med ramverkets paket, se [ramverk](/funktioner/ramverk). Läs [sitecms eller WordPress](/jamfor/wordpress) för en ärlig genomgång, och [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) om du är osäker på vilken sorts verktyg du behöver.",
        },
      ],
    },
    {
      id: "vad-motsvarar-vad",
      heading: "Vad i WordPress motsvarar vad i sitecms?",
      blocks: [
        {
          type: "table",
          caption: "Det som saknar motsvarighet i sitecms får du bygga i koden eller avstå från.",
          head: ["I WordPress", "I Next.js med sitecms"],
          rows: [
            ["Sidor och sidinnehåll", "Sidor med fält (`text`, `richtext`, `image`) som du deklarerar i `sitecms.config.ts`"],
            ["Inlägg (nyheter)", "Inlägg i panelen, hämtas med `getPosts()` och `getPost(slug)`"],
            ["Mediabiblioteket", "Mediabibliotek i panelen. Bilder har alt-text"],
            ["Egna inläggstyper (custom post types)", `[Samlingar](/funktioner/egna-innehallstyper) som du deklarerar i \`sitecms.config.ts\`, upp till ${LIMITS.collections} per sajt, hämtas med \`getEntries()\``],
            ["Utkast, schemalagda inlägg och revisioner", "[Utkastläge](/funktioner/utkast-och-publicering), [schemalagd publicering](/funktioner/schemalagd-publicering) och [versionshistorik](/funktioner/versionshistorik)"],
            ["Användare och roller", `Ägare, redaktör och upp till ${LIMITS.roles} [egna roller](/funktioner/roller-och-behorigheter) per sajt. Medlemmar kostar inget extra`],
            ["SEO-plugin (titel och beskrivning)", "SEO-titel och beskrivning per sida, hämtas med `seo()` i `generateMetadata`"],
            ["Kontaktformulär-plugin", "Offertförfrågningar via `submitQuoteRequest()`, som landar i panelen"],
            ["Tema och sidbyggare", "Din egen kod. sitecms har ingen sidbyggare"],
            ["Övriga plugins", "Ingen motsvarighet. Bygg det i koden eller låt bli"],
            ["Flera språk (plugin som WPML eller Polylang)", `[Upp till ${LIMITS.locales} språk](/funktioner/flera-sprak) per sajt. Routing och hreflang bygger du i Next.js`],
            ["Fält-plugin (till exempel ACF)", "Fält per sida och samlingsfält. Inga relationsfält eller upprepningsfält"],
          ],
        },
      ],
    },
    {
      id: "steg",
      heading: "Hur går bytet till steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Kartlägg vad kunden faktiskt ändrar.** Gå igenom sajten tillsammans med kunden: öppettider, priser, nyheter, bilder? Allt som ska kunna ändras blir ett fält. Resten kan ligga i koden.",
            "**Lista alla adresser.** Skriv ner varje sida som ska finnas kvar, särskilt de som får trafik. Du behöver dem för omdirigeringarna.",
            `**Bygg sajten i Next.js** (${NEXT_MIN_VERSION} eller senare, App Router). Det här är jobbet som sitecms inte gör åt dig: sidor, layout och design är din kod.`,
            `**Koppla sitecms.** Skapa en sajt i panelen, kör \`${INIT_CMD}\` i projektet och lägg \`CMS_API_KEY\` hos ditt webbhotell.`,
            "**Deklarera fälten** i `sitecms.config.ts` med dagens text som `default`, så att panelen redan innehåller rätt innehåll när kunden loggar in.",
            "**Flytta innehållet för hand.** Texter kommer in via `default` eller skrivs in i panelen. Nyhetsinlägg och bilder lägger du in i panelen. Det finns ingen import från WordPress.",
            "**Sätt omdirigeringar** från gamla adresser till nya (se nedan) och lägg SEO-titel och beskrivning på varje sida.",
            "**Testa i förhandsgranskningen**, bjud in kunden som redaktör och låt hen ändra något själv.",
            "**Peka om domänen** först när allt är kontrollerat. Behåll WordPress tillgängligt en tid så att du kan jämföra.",
          ],
        },
        { type: "code", lang: "ts", filename: "sitecms.config.ts", code: npmConfigSnippet({ domain: null }) },
      ],
    },
    {
      id: "behalla-sokplacering",
      heading: "Hur behåller jag sökplaceringen vid bytet?",
      blocks: [
        {
          type: "p",
          text: "Bevara adresserna där det går. Där en adress ändras sätter du en permanent omdirigering från den gamla till den nya i `next.config`. Enligt Next.js dokumentation ger `permanent: true` statuskod 308, som talar om för klienter och sökmotorer att flytten är bestående.",
        },
        {
          type: "code",
          lang: "ts",
          filename: "next.config.ts",
          code: `import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Gamla WordPress-adresser till nya
      { source: "/om-oss/", destination: "/om", permanent: true },
      { source: "/blogg/:slug", destination: "/nyheter/:slug", permanent: true },
    ];
  },
};

export default nextConfig;`,
        },
        {
          type: "p",
          text: "Ta med SEO-titel och beskrivning per sida från det gamla, och läs dem i `generateMetadata` så att kunden kan ändra dem själv:",
        },
        { type: "code", lang: "tsx", code: npmSeoSnippet() },
        {
          type: "tip",
          title: "Lova inte att placeringen är opåverkad",
          text: "Även med rätt omdirigeringar kan placeringen svänga en tid efter en ombyggnad. Följ trafiken i Search Console de första veckorna.",
        },
      ],
    },
    {
      id: "vad-tappar-du",
      heading: "Vad tappar du på bytet?",
      blocks: [
        {
          type: "ul",
          items: [
            "Pluginekosystemet. Varje funktion du använde ett plugin till måste byggas eller utgå.",
            "Relationer och upprepningsfält. sitecms har inga relationer mellan innehållstyper och inga listor inuti en post.",
            "Färdig språkhantering i temat. sitecms levererar texterna per språk, men adresser, språkväljare och hreflang bygger du själv.",
            "Dra-och-släpp-redigering av sidors uppbyggnad. Kunden fyller i fält, du äger layouten.",
            "Automatisk import. Allt innehåll flyttas för hand.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag importera mitt WordPress-innehåll automatiskt till sitecms?",
      a: "Nej, det finns ingen import. Texter kan komma in via `default` i `sitecms.config.ts`, och inlägg och bilder lägger du in i panelen. För en liten sajt går det snabbt, för en stor är det ett riktigt jobb.",
    },
    {
      q: "Hur lång tid tar det att byta?",
      a: "Det styrs mest av hur mycket du bygger om, inte av CMS-kopplingen. Att koppla sitecms tar ett kommando, men att bygga sidorna i Next.js är det stora arbetet.",
    },
    {
      q: "Förlorar jag trafik när jag byter?",
      a: "Det kan svänga en tid även med rätt omdirigeringar. Bevara adresser där det går, sätt 308-omdirigeringar där de ändras, flytta SEO-titlar och beskrivningar och följ Search Console efteråt.",
    },
    {
      q: "Kan kunden fortfarande ändra allt själv?",
      a: "Kunden kan ändra det du deklarerat som fält och samlingar: texter, bilder, nyheter, tjänster och priser, listor som medarbetare eller referenser, och SEO per sida. Layouten ändras av dig i koden.",
    },
  ],
  sources: [
    { title: "Next.js – redirects", url: "https://nextjs.org/docs/app/api-reference/config/next-config-js/redirects" },
    { title: "Next.js – generateMetadata", url: "https://nextjs.org/docs/app/api-reference/functions/generate-metadata" },
  ],
  related: [
    { href: "/jamfor/wordpress", label: "sitecms eller WordPress", note: "Ärlig jämförelse." },
    { href: "/byta/hardkodad-nextjs-till-redigerbar", label: "Från hårdkodad Next.js-sajt till redigerbar" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
    { href: "/priser", label: "Priser" },
  ],
  cta: {
    title: "Prova på en riktig sajt",
    text: `${TRIAL_PHRASE}. Koppla den nya sajten med ett kommando och bjud in kunden.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
