import { TRIAL_DAYS } from "../../billing/plans";
import { COMPARISONS } from "../../compare";
import { svelteKitLoadSnippet, svelteKitPageSnippet } from "../../integration-snippets";
import { FRAMEWORKS, LIMITS, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const kit = FRAMEWORKS.find((f) => f.key === "sveltekit")!;
const cmp = (slug: string) => COMPARISONS.find((c) => c.slug === slug)!;

/**
 * Ärlig översikt: CMS för SvelteKit. Varje påstående om ett annat CMS ska ha en
 * källa i `sources` (deras egen dokumentation). Kontrollerat 2026-12-01.
 */
const page: ContentPage = {
  slug: "basta-cms-for-sveltekit",
  title: "Bästa CMS för SvelteKit: ärlig översikt",
  h1: "Vilket är det bästa CMS:et för en SvelteKit-sajt?",
  description:
    "Ingen vinnare för alla: filer i repot, Decap, Sanity, Storyblok, Strapi, Directus, Payload och sitecms, med när vart och ett passar en SvelteKit-sajt.",
  eyebrow: "Översikt",
  schema: "Article",
  pair: { sv: "/basta-cms-for-sveltekit", en: "/en/sveltekit-cms" },
  answer:
    "Det finns inget CMS som är bäst för alla SvelteKit-sajter. Markdown i repot räcker när utvecklaren skriver själv, och Decap passar när innehållet ska ligga i Git. Sanity och Storyblok har egna Svelte-paket för fri modellering och visuell redigering, och sitecms passar när en småföretagare ska ändra texter, bilder och priser i en färdig panel.",
  published: "2026-12-01",
  modified: "2026-12-22",
  sections: [
    {
      id: "sa-valjer-du",
      heading: "Hur väljer jag CMS till en SvelteKit-sajt?",
      blocks: [
        { type: "p", text: "Fem frågor avgör mer än vilket namn som står överst i en lista:" },
        {
          type: "ol",
          items: [
            "**Prerenderas sidorna eller renderas de på servern?** En prerenderad sida, eller en sajt med `adapter-static`, ändras först vid nästa bygge. Visuell redigering och live-förhandsgranskning kräver sidor som renderas på servern.",
            "**Vem ska redigera?** En utvecklare klarar Markdown i repot. En kund behöver ett formulär och ska inte behöva förstå Git.",
            "**Finns det ett paket för Svelte?** Ett paket sparar tid, särskilt för förhandsgranskning. Annars hämtar du från CMS:ets API i `+page.server.ts`.",
            `**Behövs flera språk, utkast eller roller?** Kontrollera gränserna. sitecms har upp till ${LIMITS.locales} språk, utkast med schemaläggning och upp till ${LIMITS.roles} egna roller per sajt.`,
            "**Vem driftar och vad kostar det?** Strapi och Directus kan köras på din server. Sanity, Storyblok och sitecms är tjänster.",
          ],
        },
      ],
    },
    {
      id: "oversikt",
      heading: "Hur skiljer sig alternativen åt?",
      blocks: [
        {
          type: "table",
          caption:
            "Ordnat efter hur innehållet lagras, inte efter kvalitet. Uppgifterna om andra CMS kommer från deras egen dokumentation, kontrollerad 1 december 2026. Vi bygger sitecms, så ta det med i beräkningen.",
          head: ["Alternativ", "Så kopplas det till SvelteKit", "Var innehållet ligger", "Passar bäst"],
          rows: [
            [
              "Filer i repot (Markdown eller JSON)",
              "Sajten läser filerna själv, oftast vid bygget.",
              "Filer i repot",
              "Utvecklaren skriver själv och innehållet ändras sällan. Ingen panel för en redaktör.",
            ],
            [
              "[Decap CMS](/jamfor/decap-cms)",
              "Fungerar enligt Decap med de flesta statiska sajtgeneratorer. En redigeringsapp på sajten gör commits i repot.",
              "Ditt Git-repo",
              cmp("decap-cms").bestFor,
            ],
            [
              "[Sanity](/jamfor/sanity)",
              "Paketet `@sanity/sveltekit` för datahämtning och visuell redigering. Sanitys guide kräver SvelteKit med Svelte 5 och SSR.",
              "Hos Sanity (tjänst)",
              cmp("sanity").bestFor,
            ],
            [
              "[Storyblok](/jamfor/storyblok)",
              "Paketet `@storyblok/svelte`, som renderar Storyblok-innehåll i Svelte-komponenter. Guiden lägger åtkomsttoken i `src/lib/server`.",
              "Hos Storyblok (tjänst)",
              cmp("storyblok").bestFor,
            ],
            [
              "[Strapi](/jamfor/strapi) och [Directus](/jamfor/directus)",
              "Hämtas från deras API på servern, i `+page.server.ts`.",
              "Din server, eller deras molntjänst",
              "Du vill drifta själv och ha egna modeller och relationer.",
            ],
            [
              "[Payload](/jamfor/payload)",
              "Installeras i en Next.js-apps `/app`-mapp och har REST- och GraphQL-API. Till en SvelteKit-sajt blir det två appar: Payload i Next.js och sajten i SvelteKit.",
              "Din egen databas",
              "Du vill äga hela backend och har, eller vill ha, en Next.js-app för den.",
            ],
            [
              "[sitecms](/for-utvecklare)",
              `Paketet \`${kit.pkg}\` (${kit.requires}). \`${kit.init}\` skapar endpoints, \`hooks.server.ts\` och \`sitecms.config.ts\`. Innehållet hämtas med \`sitecms(event)\`.`,
              "Hos sitecms (tjänst med färdig panel)",
              "Småföretagssajter där kunden ändrar texter, bilder, nyheter, listor och priser, med utkast, historik och flera språk.",
            ],
          ],
        },
        {
          type: "p",
          text: "Vi har inte testat alternativens prestanda eller mätt hur lång tid uppsättningen tar. Prismodellerna för de vanligaste tjänsterna står i [jämförelserna](/jamfor).",
        },
      ],
    },
    {
      id: "prerender-eller-server",
      heading: "Prerendera eller rendera på servern: vad betyder det för CMS-valet?",
      blocks: [
        {
          type: "table",
          caption: "Vad som händer när redaktören ändrar något",
          head: ["", "Prerenderat eller adapter-static", "Renderat på servern"],
          rows: [
            ["Ändringen syns", "Efter nästa bygge. CMS:et måste kunna anropa webbhotellets deploy hook.", "Vid nästa anrop, eller när cachen töms"],
            ["Live-förhandsgranskning", "Nej", "Ja, om CMS:et stöder det"],
            ["API-nyckeln", "Används bara vid bygget", "Ligger i serverkod och får aldrig nå webbläsaren"],
          ],
        },
        {
          type: "p",
          text: "I sitecms-sveltekit visar en sida som renderas vid varje anrop ändringen så fort den har publicerats. För prerenderade sidor sätter du `SITECMS_DEPLOY_HOOK_URL`, så att revalidate-routen bygger om sajten. Med `adapter-static` klistrar du in deploy hooken direkt som revalidate-URL i panelen. Detaljerna står i [lägga till ett CMS i SvelteKit](/docs/lagga-till-cms-i-sveltekit).",
        },
      ],
    },
    {
      id: "nar-sitecms",
      heading: "När passar sitecms, och när passar det inte?",
      blocks: [
        {
          type: "p",
          text: `sitecms passar en SvelteKit-sajt för ett litet eller medelstort företag där kunden ska ändra innehåll i en färdig panel utan att röra koden. Fälten deklareras i \`sitecms.config\`, så kunden kan inte ha sönder layouten. [Utkast](/funktioner/utkast-och-publicering), [schemalagd publicering](/funktioner/schemalagd-publicering), [versionshistorik](/funktioner/versionshistorik), [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak), [${LIMITS.collections} egna innehållstyper](/funktioner/egna-innehallstyper) och [egna roller](/funktioner/roller-och-behorigheter) ingår i alla planer. Priset är per konto efter antal sajter: ${planSummary()}. ${TRIAL_PHRASE}.`,
        },
        { type: "h3", text: "sitecms passar inte när" },
        {
          type: "ul",
          items: [
            "sajten kör **Svelte 4** eller en äldre SvelteKit än 2 (paketet kräver Svelte 5),",
            "innehållet behöver **relationer mellan innehållstyper**,",
            "du vill ha **GraphQL** eller **köra CMS:et på egen server** (sitecms erbjuds bara som tjänst),",
            "redaktörerna behöver en panel på **något annat språk än svenska eller engelska**,",
            "redaktören ska **bygga sidor fritt** av block, eller",
            "innehållet ska ligga **som filer i Git**.",
          ],
        },
        {
          type: "p",
          text: "Paketet `sitecms-sveltekit` är nytt (version 0.1.0). Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten, bara sidor.",
        },
      ],
    },
    {
      id: "snabbstart",
      heading: "Snabbstart: koppla en SvelteKit-sajt till sitecms",
      blocks: [
        {
          type: "ol",
          items: [
            "Skapa ett konto och en sajt i panelen och kopiera API-nyckeln under **Integration**.",
            "Kör kommandot nedan i projektets rot. Det sparar `CMS_API_KEY` i `.env.local`, skapar tre endpoints under `src/routes/api/sitecms/`, `src/hooks.server.ts` och `sitecms.config.ts`, och lägger till `sitecms-sveltekit sync` före bygget.",
            "Deklarera sidornas fält i `sitecms.config.ts` och hämta innehållet i `+page.server.ts`.",
            "Lägg `CMS_API_KEY` som miljövariabel hos webbhotellet och deploya. Med prerenderade sidor: sätt `SITECMS_DEPLOY_HOOK_URL`.",
            "Bjud in kunden via e-post under **Medlemmar**.",
          ],
        },
        { type: "code", lang: "bash", code: `${kit.init} <api-nyckel>` },
        { type: "code", lang: "ts", filename: "src/routes/+page.server.ts", code: svelteKitLoadSnippet() },
        { type: "code", lang: "svelte", filename: "src/routes/+page.svelte", code: svelteKitPageSnippet() },
        {
          type: "p",
          text: `Paketet kräver ${kit.requires} och Node ${kit.node} eller senare (SvelteKit 3 kräver själv en nyare Node). Befintliga filer skrivs aldrig över. Alla steg står i [lägga till ett CMS i SvelteKit](/docs/lagga-till-cms-i-sveltekit).`,
        },
      ],
    },
    {
      id: "vilket-ska-jag-valja",
      heading: "Vilket ska jag välja i min situation?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Du skriver själv och sajten ändras sällan:** Markdown eller JSON i repot.",
            "**Redaktören ska ha ett formulär men innehållet ska ligga i Git:** [Decap CMS](/jamfor/decap-cms).",
            "**Visuell redigering och fri modellering:** [Sanity](/jamfor/sanity) eller [Storyblok](/jamfor/storyblok).",
            "**Du vill drifta själv:** [Strapi](/jamfor/strapi) eller [Directus](/jamfor/directus).",
            "**Småföretagssajt där kunden ändrar texter, bilder och priser i en färdig panel:** sitecms. Läs också [CMS åt kunden i Astro, Nuxt eller SvelteKit](/guider/valja-cms-at-kund-astro-nuxt-sveltekit).",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilka CMS har ett paket för SvelteKit?",
      a: "Sanity har @sanity/sveltekit och Storyblok har @storyblok/svelte, enligt deras egen dokumentation. sitecms har sitecms-sveltekit. Andra CMS hämtar du från deras API i serverkoden.",
    },
    {
      q: "Fungerar ett headless CMS med adapter-static?",
      a: "Ja. Innehållet hämtas vid bygget, och CMS:et anropar webbhotellets deploy hook så att sajten byggs om när något publiceras. Live-förhandsgranskning kräver en server.",
    },
    {
      q: "Finns det ett svenskt CMS för SvelteKit?",
      a: `sitecms är ett svenskt headless CMS med paketet sitecms-sveltekit för ${kit.requires}. Panelen finns på svenska och engelska, supporten på svenska. Läs [vad det inte gör](/for-utvecklare#begransningar) innan du väljer.`,
    },
    {
      q: "Var ska jag hämta innehållet i SvelteKit?",
      a: "I serverkod: +page.server.ts, +layout.server.ts, +server.ts eller $lib/server. Då når API-nyckeln aldrig webbläsaren. Det gäller oavsett CMS.",
    },
    {
      q: "Fungerar sitecms med SvelteKit 3?",
      a: `Ja. Paketet kräver ${kit.requires} och är testat med båda. I SvelteKit 3 skapar init också src/env.ts som deklarerar CMS_API_KEY och CMS_API_URL.`,
    },
  ],
  sources: [
    { title: "Sanity – Visual Editing with SvelteKit", url: "https://www.sanity.io/docs/visual-editing/visual-editing-with-sveltekit" },
    { title: "Storyblok – Integrate Svelte with Storyblok", url: "https://www.storyblok.com/docs/guides/svelte" },
    { title: "Decap CMS – Overview", url: "https://decapcms.org/docs/intro/" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
  ],
  related: [
    { href: "/docs/lagga-till-cms-i-sveltekit", label: "Lägga till ett CMS i SvelteKit", note: "Steg för steg med sitecms-sveltekit." },
    { href: "/guider/valja-cms-at-kund-astro-nuxt-sveltekit", label: "CMS åt kunden i Astro, Nuxt eller SvelteKit" },
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro" },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt" },
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
  ],
  cta: {
    title: "Koppla din SvelteKit-sajt",
    text: `${TRIAL_PHRASE}. Ett kommando och en miljövariabel.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs/lagga-till-cms-i-sveltekit", label: "Läs SvelteKit-guiden" },
  },
};

export default page;
