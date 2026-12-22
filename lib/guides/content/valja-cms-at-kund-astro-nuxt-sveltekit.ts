import type { Guide } from "../types";
import { formatKr, PLANS } from "../../billing/plans";
import { FRAMEWORKS, LIMITS } from "../../site-facts";

const fw = (key: string) => FRAMEWORKS.find((f) => f.key === key)!;

const guide: Guide = {
  slug: "valja-cms-at-kund-astro-nuxt-sveltekit",
  audience: "utvecklare",
  title: "CMS åt kunden i Astro, Nuxt eller SvelteKit",
  h1: "Hur väljer jag CMS till en Astro-, Nuxt- eller SvelteKit-sajt som jag bygger åt en kund?",
  description:
    "Så väljer du CMS till en kundsajt i Astro, Nuxt eller SvelteKit: frågorna till kunden, statiskt eller server, vilka CMS som har paket och överlämningen.",
  primaryQuery: "cms astro nuxt sveltekit kund",
  published: "2026-12-01",
  modified: "2026-12-22",
  intro: [
    "Börja med kunden, inte med ramverket: vem som ska redigera, hur ofta, på hur många språk och om ändringar ska granskas. Avgör sedan om sajten byggs statiskt eller renderas på servern, eftersom det styr hur snabbt en ändring syns och om förhandsgranskning fungerar. Välj sist ett CMS som har ett färdigt paket för ditt ramverk.",
    "Guiden är skriven för frilansare och små byråer. Den går igenom frågorna, vad statiskt och server betyder för CMS:et, vilka CMS som har paket för Astro, Nuxt och SvelteKit och vad kunden behöver vid överlämningen.",
  ],
  summary: [
    "Ställ **sex frågor** till kunden innan du väljer CMS.",
    "**Statisk sajt:** ändringar kräver ett nytt bygge via deploy hook. **Server:** ändringar syns utan bygge, och förhandsgranskning blir möjlig.",
    "Välj ett CMS med **paket för ditt ramverk**, så slipper du skriva förhandsgranskning och cache själv.",
    "Räkna **kostnaden per kund och år**, inklusive din egen tid.",
    "Låt **kunden äga kontot** och ha en egen roll från dag ett.",
  ],
  sections: [
    {
      id: "fragor",
      heading: "Vilka frågor ska jag ställa till kunden?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Vad ska ni ändra själva?** Texter och bilder, nyheter, priser, en meny, medarbetare? Svaret blir din innehållsmodell.",
            "**Hur ofta?** Varje vecka eller två gånger om året. Sällan betyder att ett enklare upplägg kan räcka.",
            "**Hur många ska redigera, och ska någon godkänna?** Då behövs roller och utkast.",
            "**Vilka språk?** Ett andra språk påverkar både CMS, adresser och pris.",
            "**Ska något publiceras vid en viss tid?** Kampanjer och nyheter som går ut på morgonen kräver schemaläggning.",
            "**Vem betalar CMS:et, och vem äger kontot?** Bestäm det innan, inte vid överlämningen.",
          ],
        },
        {
          type: "p",
          text: "Svaren pekar oftast ut en typ av CMS. Ska kunden bara byta texter och priser räcker ett CMS med fasta fält. Ska redaktören bygga sidor fritt behövs ett CMS med block och visuell redigering.",
        },
      ],
    },
    {
      id: "statiskt-eller-server",
      heading: "Statiskt eller server: vad betyder det för CMS:et?",
      blocks: [
        {
          type: "table",
          caption: "Begreppen i de tre ramverken. Gäller oavsett vilket CMS du väljer.",
          head: ["", "Astro", "Nuxt", "SvelteKit"],
          rows: [
            ["Helt statiskt", "Ingen adapter (standard)", "`nuxt generate`", "`adapter-static` eller prerenderade sidor"],
            ["Renderat på servern", "Med adapter: `output: \"server\"` eller `prerender = false`", "SSR med Nitro", "Sidor som inte prerenderas"],
            ["Ändringen syns, statiskt", "Efter nytt bygge via deploy hook", "Efter nytt bygge via deploy hook", "Efter nytt bygge via deploy hook"],
            ["Live-förhandsgranskning", "Bara på sidor som renderas vid anropet", "Med SSR", "På sidor som renderas på servern"],
          ],
        },
        {
          type: "p",
          text: "En statisk sajt är billig och snabb, men varje publicering startar ett bygge som tar någon minut. Det är ofta helt okej för en småföretagare. Ska kunden se ändringen direkt, eller förhandsgranska en sida innan den publiceras, behöver sidan renderas på servern. Bestäm det tillsammans med kunden och skriv ner det.",
        },
      ],
    },
    {
      id: "paket",
      heading: "Vilka CMS har paket för vilket ramverk?",
      blocks: [
        {
          type: "table",
          caption: "Ett urval, enligt leverantörernas och ramverkens egen dokumentation den 1 december 2026. Fler alternativ står på respektive översiktssida.",
          head: ["CMS", "Astro", "Nuxt", "SvelteKit"],
          rows: [
            ["[Storyblok](/jamfor/storyblok)", "`@storyblok/astro`", "`@storyblok/nuxt`", "`@storyblok/svelte`"],
            ["[Sanity](/jamfor/sanity)", "Officiell integration", "`@nuxtjs/sanity` (modul i Nuxts katalog)", "`@sanity/sveltekit`"],
            ["[Decap CMS](/jamfor/decap-cms)", "Guide i Astros dokumentation", "Fungerar med de flesta statiska generatorer enligt Decap", "Fungerar med de flesta statiska generatorer enligt Decap"],
            ["sitecms", `\`${fw("astro").pkg}\` (${fw("astro").requires})`, `\`${fw("nuxt").pkg}\` (${fw("nuxt").requires})`, `\`${fw("sveltekit").pkg}\` (${fw("sveltekit").requires})`],
          ],
        },
        {
          type: "p",
          text: "Ramverken har också egna sätt att läsa innehåll ur filer: Astro har inbyggda innehållssamlingar och Nuxt har modulen Nuxt Content med Nuxt Studio. De passar när du själv skriver innehållet eller när kunden kan arbeta mot Git. Läs översikterna för [Astro](/basta-cms-for-astro), [Nuxt](/basta-cms-for-nuxt) och [SvelteKit](/basta-cms-for-sveltekit) för fler alternativ och källor.",
        },
      ],
    },
    {
      id: "kostnad",
      heading: "Hur räknar jag på kostnaden?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Prismodellen.** Per användare, per användning, per projekt eller per sajt. Med tre redaktörer och fem kunder kan skillnaden bli stor.",
            "**Språk och roller.** Kontrollera om ett andra språk eller fler roller kräver en dyrare plan.",
            "**Drift.** Ett CMS du kör själv kostar ingen licens men server, databas, backup och uppdateringar.",
            "**Din tid.** Uppsättning, förhandsgranskning och support när kunden ringer.",
          ],
        },
        {
          type: "p",
          text: `Ett exempel: sitecms tar betalt per konto efter antal sajter, från ${formatKr(PLANS[0].monthly)} i månaden för en sajt, utan moms ovanpå, och redaktörer kostar inget extra. Utkast, [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak) och [${LIMITS.roles} egna roller](/funktioner/roller-och-behorigheter) ingår i alla planer. Panelen finns på svenska och engelska, supporten bara på svenska, och det finns inga relationer mellan innehållstyper. Alla planer står på [priser](/priser).`,
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "kunden behöver en panel på något annat språk än svenska eller engelska, ska bygga sidor fritt med block, när du behöver GraphQL eller egen server, eller när sajten kör Nuxt 3, Svelte 4 eller en äldre Astro än 5.",
        },
      ],
    },
    {
      id: "overlamning",
      heading: "Vad behöver kunden vid överlämningen?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Ett eget konto**, bjudet via e-post, med en roll som passar: redaktör eller en egen roll utan publiceringsrätt om någon ska godkänna.",
            "**Ägarskap.** Kunden, eller kundens företag, bör äga CMS-kontot. Du kan ha en egen roll för underhåll.",
            "**Fält som går att förstå.** Etiketter som \"Rubrik på startsidan\" i stället för `hero.title`, och hjälptexter med maxlängd.",
            "**En kort genomgång**: ändra en text, byta en bild, publicera och ångra.",
            "**Besked om vad som tar tid.** På en statisk sajt syns ändringen först efter bygget.",
          ],
        },
        {
          type: "p",
          text: "Hela checklistan står i [överlämna hemsida till kund](/guider/overlamna-hemsida-till-kund). Ska kunden ha listor som medarbetare eller referensprojekt, se [egna innehållstyper utan egen databas](/guider/egna-innehallstyper-utan-databas).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilket CMS är bäst för Astro, Nuxt och SvelteKit?",
      a: "Det finns inget som är bäst för alla. Det finns paket för Storyblok och Sanity i alla tre, och de passar fri modellering. sitecms passar småföretagssajter med fasta fält och färdig panel. Filbaserat innehåll räcker om du själv gör ändringarna.",
    },
    {
      q: "Fungerar ett headless CMS med en helt statisk sajt?",
      a: "Ja. Innehållet hämtas vid bygget, och CMS:et anropar webbhotellets deploy hook när något publiceras så att sajten byggs om. Live-förhandsgranskning kräver att sidan renderas på servern.",
    },
    {
      q: "Ska kunden eller jag äga CMS-kontot?",
      a: "Helst kunden. Då står kunden inte utan panel om ni slutar samarbeta. Du kan ha en egen roll för underhåll och fakturera CMS:et vidare om ni kommer överens om det.",
    },
    {
      q: "Hur lång tid tar det att koppla ett CMS?",
      a: "Ett CMS med färdigt paket och init-kommando kan kopplas på ungefär tio minuter. Ett CMS som ska modelleras fritt med visuell redigering kan ta dagar. Testa på en riktig sida innan du lovar kunden något.",
    },
    {
      q: "Kan jag byta ramverk senare utan att byta CMS?",
      a: "Med ett headless CMS ja, så länge det har ett API eller paket för det nya ramverket. Innehållet ligger kvar i CMS:et. sitecms har paket för Next.js, Astro, Nuxt och SvelteKit och ett REST-API för allt annat.",
    },
  ],
  sources: [
    { title: "Astro Docs – Use a CMS with Astro", url: "https://docs.astro.build/en/guides/cms/" },
    { title: "Astro Docs – Storyblok & Astro", url: "https://docs.astro.build/en/guides/cms/storyblok/" },
    { title: "Nuxt Modules – @storyblok/nuxt", url: "https://nuxt.com/modules/storyblok" },
    { title: "Nuxt Modules – @nuxtjs/sanity", url: "https://nuxt.com/modules/sanity" },
    { title: "Nuxt Content", url: "https://content.nuxt.com/" },
    { title: "Sanity – Visual Editing with SvelteKit", url: "https://www.sanity.io/docs/visual-editing/visual-editing-with-sveltekit" },
    { title: "Storyblok – Integrate Svelte with Storyblok", url: "https://www.storyblok.com/docs/guides/svelte" },
    { title: "Decap CMS – Overview", url: "https://decapcms.org/docs/intro/" },
  ],
  related: ["overlamna-hemsida-till-kund", "egna-innehallstyper-utan-databas", "cms-for-nextjs-sa-valjer-du"],
  seeAlso: [
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro" },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt" },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
  ],
  cta: "utvecklare",
};

export default guide;
