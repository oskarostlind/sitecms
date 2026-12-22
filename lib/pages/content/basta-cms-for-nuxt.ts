import { TRIAL_DAYS } from "../../billing/plans";
import { COMPARISONS } from "../../compare";
import { nuxtPageSnippet } from "../../integration-snippets";
import { FRAMEWORKS, LIMITS, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const nuxt = FRAMEWORKS.find((f) => f.key === "nuxt")!;
const cmp = (slug: string) => COMPARISONS.find((c) => c.slug === slug)!;

/**
 * Ärlig översikt: CMS för Nuxt. Varje påstående om ett annat CMS ska ha en
 * källa i `sources` (deras egen dokumentation eller Nuxts modulkatalog). Kontrollerat 2026-12-01.
 */
const page: ContentPage = {
  slug: "basta-cms-for-nuxt",
  title: "Bästa CMS för Nuxt: ärlig översikt",
  h1: "Vilket är det bästa CMS:et för en Nuxt-sajt?",
  description:
    "Ingen vinnare för alla: Nuxt Content och Studio, Storyblok, Sanity, Strapi, Directus, Payload och sitecms, med när vart och ett passar en Nuxt-sajt.",
  eyebrow: "Översikt",
  schema: "Article",
  pair: { sv: "/basta-cms-for-nuxt", en: "/en/nuxt-cms" },
  answer:
    "Det finns inget CMS som är bäst för alla Nuxt-sajter. Nuxt Content passar när innehållet ska ligga som filer i Git, med Nuxt Studio som redigeringsgränssnitt. Storyblok passar visuell sidbyggnad, Strapi och Directus när du vill drifta själv, och sitecms när en småföretagare ska ändra texter, bilder och priser i en färdig panel.",
  published: "2026-12-01",
  modified: "2026-12-22",
  sections: [
    {
      id: "sa-valjer-du",
      heading: "Hur väljer jag CMS till en Nuxt-sajt?",
      blocks: [
        { type: "p", text: "Fem frågor avgör mer än vilket namn som står överst i en lista:" },
        {
          type: "ol",
          items: [
            "**Renderas sajten på servern eller med `nuxt generate`?** En helt genererad sajt måste byggas om när innehållet ändras. Med SSR kan sajten hämta nytt innehåll utan bygge, och live-förhandsgranskning blir möjlig.",
            "**Vem ska redigera?** En utvecklare klarar Markdown i repot. En kund behöver ett formulär och ska inte behöva förstå Git.",
            "**Finns det en Nuxt-modul?** En modul sparar tid: konfiguration i `nuxt.config`, composables och nyckeln på servern. Nuxts modulkatalog listar moduler för flera CMS.",
            `**Behövs flera språk, utkast eller roller?** Kontrollera gränserna. sitecms har upp till ${LIMITS.locales} språk, utkast med schemaläggning och upp till ${LIMITS.roles} egna roller per sajt.`,
            "**Vem driftar och vad kostar det?** Strapi och Directus kan köras på din server. Storyblok, Sanity och sitecms är tjänster.",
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
            "Ordnat efter hur innehållet lagras, inte efter kvalitet. Uppgifterna om andra CMS kommer från deras dokumentation och Nuxts modulkatalog, kontrollerade 1 december 2026. Vi bygger sitecms, så ta det med i beräkningen.",
          head: ["Alternativ", "Så kopplas det till Nuxt", "Var innehållet ligger", "Passar bäst"],
          rows: [
            [
              "Nuxt Content och Nuxt Studio",
              "Nuxt Content är en modul som beskriver sig som ett Git-baserat CMS för Nuxt, med innehåll i Markdown, YAML, CSV eller JSON. Nuxt Studio är en gratis visuell editor med öppen källkod som publicerar ändringar till Git.",
              "Filer i ditt Git-repo",
              "Dokumentation, bloggar och sajter där innehållet ska versioneras i Git.",
            ],
            [
              "[Storyblok](/jamfor/storyblok)",
              "Modulen `@storyblok/nuxt`, som kopplar komponenterna till Storybloks visuella editor.",
              "Hos Storyblok (tjänst)",
              cmp("storyblok").bestFor,
            ],
            [
              "[Sanity](/jamfor/sanity)",
              "Modulen `@nuxtjs/sanity` i Nuxts modulkatalog, för text, bilder och media från Sanity.",
              "Hos Sanity (tjänst)",
              cmp("sanity").bestFor,
            ],
            [
              "[Strapi](/jamfor/strapi)",
              "Modulen `@nuxtjs/strapi`, som enligt katalogen fungerar med Strapi 3, 4 och 5 via REST eller GraphQL.",
              "Din server, eller Strapi Cloud",
              cmp("strapi").bestFor,
            ],
            [
              "[Directus](/jamfor/directus)",
              "Communitymodulen `nuxt-directus`, som kopplar appen till en Directus-server.",
              "Din databas, eller Directus Cloud",
              cmp("directus").bestFor,
            ],
            [
              "[Payload](/jamfor/payload)",
              "Installeras i en Next.js-apps `/app`-mapp och har REST- och GraphQL-API. Till en Nuxt-sajt blir det två appar: Payload i Next.js och sajten i Nuxt.",
              "Din egen databas",
              "Du vill äga hela backend och har, eller vill ha, en Next.js-app för den.",
            ],
            [
              "[sitecms](/for-utvecklare)",
              `Nuxt-modulen \`${nuxt.pkg}\` (${nuxt.requires}). \`${nuxt.init}\` lägger in modulen och skapar \`sitecms.config.ts\`. Composables som \`useSitecmsContent()\`.`,
              "Hos sitecms (tjänst med färdig panel)",
              "Småföretagssajter där kunden ändrar texter, bilder, nyheter, listor och priser, med utkast, historik och flera språk.",
            ],
          ],
        },
        {
          type: "p",
          text: "Vi har inte testat alternativens prestanda eller mätt hur lång tid uppsättningen tar. Moduler i katalogen underhålls av olika personer och företag, så kontrollera vem som står bakom och hur aktivt den uppdateras. Prismodellerna för de vanligaste tjänsterna står i [jämförelserna](/jamfor).",
        },
      ],
    },
    {
      id: "ssr-eller-generate",
      heading: "SSR eller nuxt generate: vad betyder det för CMS-valet?",
      blocks: [
        {
          type: "table",
          caption: "Vad som händer när redaktören ändrar något",
          head: ["", "nuxt generate (helt statisk)", "SSR (Nitro-server)"],
          rows: [
            ["Ändringen syns", "Efter nästa bygge. CMS:et måste kunna anropa webbhotellets deploy hook.", "När sajten hämtar på nytt eller cachen töms"],
            ["Live-förhandsgranskning", "Nej", "Ja, om CMS:et stöder det"],
            ["API-nyckeln", "Används bara vid bygget", "Ligger på servern och får aldrig nå webbläsaren"],
          ],
        },
        {
          type: "p",
          text: "I sitecms-nuxt hämtar composables via modulens serverroutes och cachas i Nitro (standard 60 sekunder, alltid 0 i `nuxt dev`). När kunden publicerar tömmer revalidate-routen cachen. En sajt som byggs med `nuxt generate` byggs i stället om via en deploy hook som du klistrar in som revalidate-URL i panelen. Detaljerna står i [lägga till ett CMS i Nuxt](/docs/lagga-till-cms-i-nuxt).",
        },
      ],
    },
    {
      id: "nar-sitecms",
      heading: "När passar sitecms, och när passar det inte?",
      blocks: [
        {
          type: "p",
          text: `sitecms passar en Nuxt-sajt för ett litet eller medelstort företag där kunden ska ändra innehåll i en färdig panel utan att röra koden. Fälten deklareras i \`sitecms.config\`, så kunden kan inte ha sönder layouten. [Utkast](/funktioner/utkast-och-publicering), [schemalagd publicering](/funktioner/schemalagd-publicering), [versionshistorik](/funktioner/versionshistorik), [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak), [${LIMITS.collections} egna innehållstyper](/funktioner/egna-innehallstyper) och [egna roller](/funktioner/roller-och-behorigheter) ingår i alla planer. Priset är per konto efter antal sajter: ${planSummary()}. ${TRIAL_PHRASE}.`,
        },
        { type: "h3", text: "sitecms passar inte när" },
        {
          type: "ul",
          items: [
            "sajten kör **Nuxt 3** (paketet kräver Nuxt 4),",
            "innehållet behöver **relationer mellan innehållstyper**,",
            "du vill ha **GraphQL** eller **köra CMS:et på egen server** (sitecms erbjuds bara som tjänst),",
            "redaktörerna behöver en panel på **något annat språk än svenska eller engelska**,",
            "redaktören ska **bygga sidor fritt** av block, eller",
            "innehållet ska ligga **som filer i Git**, då är Nuxt Content ett naturligare val.",
          ],
        },
        {
          type: "p",
          text: "Paketet `sitecms-nuxt` är nytt (version 0.1.0). Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten, bara sidor.",
        },
      ],
    },
    {
      id: "snabbstart",
      heading: "Snabbstart: koppla en Nuxt-sajt till sitecms",
      blocks: [
        {
          type: "ol",
          items: [
            "Skapa ett konto och en sajt i panelen och kopiera API-nyckeln under **Integration**.",
            "Kör kommandot nedan i projektets rot. Det sparar `CMS_API_KEY` i `.env`, lägger `\"sitecms-nuxt\"` i `modules`, skapar `sitecms.config.ts` och lägger till `sitecms-nuxt sync` före `build` och `generate`.",
            "Deklarera sidornas fält i `sitecms.config.ts` och hämta innehållet med `useSitecmsContent()`.",
            "Lägg `CMS_API_KEY` som miljövariabel hos webbhotellet och deploya. Bygger du med `nuxt generate`: klistra in webbhotellets deploy hook som revalidate-URL i panelen.",
            "Bjud in kunden via e-post under **Medlemmar**.",
          ],
        },
        { type: "code", lang: "bash", code: `${nuxt.init} <api-nyckel>` },
        { type: "code", lang: "vue", filename: "app/pages/index.vue", code: nuxtPageSnippet() },
        {
          type: "p",
          text: `Paketet kräver ${nuxt.requires} och Node \`${nuxt.engines}\`. Alla composables, routerna och förhandsgranskningen står i [lägga till ett CMS i Nuxt](/docs/lagga-till-cms-i-nuxt).`,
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
            "**Dokumentation eller blogg där innehållet ska ligga i Git:** Nuxt Content, med Nuxt Studio för den som inte vill redigera filer.",
            "**Redaktörer som bygger sidor visuellt:** [Storyblok](/jamfor/storyblok).",
            "**Du vill drifta själv och ha GraphQL:** [Strapi](/jamfor/strapi) eller [Directus](/jamfor/directus).",
            "**Fri modellering och referenser mellan typer:** [Sanity](/jamfor/sanity).",
            "**Småföretagssajt där kunden ändrar texter, bilder och priser i en färdig panel:** sitecms. Läs också [CMS åt kunden i Astro, Nuxt eller SvelteKit](/guider/valja-cms-at-kund-astro-nuxt-sveltekit).",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är Nuxt Content ett CMS?",
      a: "Nuxt Content beskriver sig som ett Git-baserat CMS för Nuxt: innehållet ligger som Markdown, YAML, CSV eller JSON i repot. Med Nuxt Studio får redaktören en visuell editor som publicerar till Git.",
    },
    {
      q: "Vilka CMS har en Nuxt-modul?",
      a: "Nuxts modulkatalog listar bland annat moduler för Storyblok, Sanity, Strapi och Directus. sitecms har modulen sitecms-nuxt för Nuxt 4.",
    },
    {
      q: "Fungerar sitecms med Nuxt 3?",
      a: "Nej. sitecms-nuxt kräver Nuxt 4. På en Nuxt 3-sajt kan du hämta innehållet från REST-API:t på servern i stället, men utan modulens composables och routes.",
    },
    {
      q: "Finns det ett svenskt CMS för Nuxt?",
      a: "sitecms är ett svenskt headless CMS med Nuxt-modulen sitecms-nuxt. Panelen finns på svenska och engelska, supporten på svenska. Läs [vad det inte gör](/for-utvecklare#begransningar) innan du väljer.",
    },
    {
      q: "Fungerar ett headless CMS med nuxt generate?",
      a: "Ja. Innehållet hämtas när sajten genereras, och CMS:et anropar webbhotellets deploy hook så att sajten byggs om när något publiceras. Live-förhandsgranskning kräver SSR.",
    },
  ],
  sources: [
    { title: "Nuxt Content", url: "https://content.nuxt.com/" },
    { title: "Nuxt Modules – @storyblok/nuxt", url: "https://nuxt.com/modules/storyblok" },
    { title: "Nuxt Modules – @nuxtjs/sanity", url: "https://nuxt.com/modules/sanity" },
    { title: "Nuxt Modules – @nuxtjs/strapi", url: "https://nuxt.com/modules/strapi" },
    { title: "Nuxt Modules – nuxt-directus", url: "https://nuxt.com/modules/directus" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
  ],
  related: [
    { href: "/docs/lagga-till-cms-i-nuxt", label: "Lägga till ett CMS i Nuxt", note: "Steg för steg med sitecms-nuxt." },
    { href: "/guider/valja-cms-at-kund-astro-nuxt-sveltekit", label: "CMS åt kunden i Astro, Nuxt eller SvelteKit" },
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro" },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit" },
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
  ],
  cta: {
    title: "Koppla din Nuxt-sajt",
    text: `${TRIAL_PHRASE}. Ett kommando och en miljövariabel.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs/lagga-till-cms-i-nuxt", label: "Läs Nuxt-guiden" },
  },
};

export default page;
