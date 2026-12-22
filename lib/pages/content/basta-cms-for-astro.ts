import { COMPARISONS } from "../../compare";
import { astroPageSnippet } from "../../integration-snippets";
import { TRIAL_DAYS } from "../../billing/plans";
import { FRAMEWORKS, LIMITS, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const astro = FRAMEWORKS.find((f) => f.key === "astro")!;
const cmp = (slug: string) => COMPARISONS.find((c) => c.slug === slug)!;

/**
 * Ärlig översikt: CMS för Astro. Varje påstående om ett annat CMS ska ha en
 * källa i `sources` (deras egen dokumentation eller Astros). Kontrollerat 2026-12-01.
 */
const page: ContentPage = {
  slug: "basta-cms-for-astro",
  title: "Bästa CMS för Astro: ärlig översikt",
  h1: "Vilket är det bästa CMS:et för en Astro-sajt?",
  description:
    "Ingen vinnare för alla: Astros innehållssamlingar, Keystatic, Decap, Storyblok, Sanity, Payload och sitecms, med när vart och ett passar en Astro-sajt.",
  eyebrow: "Översikt",
  schema: "Article",
  pair: { sv: "/basta-cms-for-astro", en: "/en/astro-cms" },
  answer:
    "Det finns inget CMS som är bäst för alla Astro-sajter. Ändras innehållet sällan räcker Astros egna innehållssamlingar med filer i repot. Ett Git-baserat CMS som Keystatic eller Decap passar när innehållet ska ligga i Git, Storyblok och Sanity när du vill modellera fritt, och sitecms när en småföretagare ska ändra texter, bilder och priser själv.",
  published: "2026-12-01",
  modified: "2026-12-22",
  sections: [
    {
      id: "sa-valjer-du",
      heading: "Hur väljer jag CMS till en Astro-sajt?",
      blocks: [
        { type: "p", text: "Fem frågor avgör mer än vilket namn som står överst i en lista:" },
        {
          type: "ol",
          items: [
            "**Byggs sajten helt statiskt eller med en adapter?** En statisk Astro-sajt måste byggas om när innehållet ändras, oavsett CMS. Live-förhandsgranskning och vissa CMS kräver sidor eller routes som renderas vid anropet, alltså en adapter.",
            "**Vem ska redigera?** En utvecklare klarar Markdown i repot. En kund som aldrig har hört talas om Git behöver en panel med formulär.",
            `**Ska innehållet ligga i Git eller i en tjänst?** Git-baserade CMS sparar ändringarna som commits. Headless-tjänster sparar innehållet hos leverantören och sajten hämtar det via API. sitecms är en tjänst.`,
            `**Behövs flera språk, utkast eller roller?** Kontrollera gränserna. sitecms har upp till ${LIMITS.locales} språk, utkast med schemaläggning och upp till ${LIMITS.roles} egna roller per sajt.`,
            "**Vad får det kosta och vem driftar?** Öppen programvara kostar ingen licens men tid och drift. Tjänster tar betalt per användare, användning eller sajt.",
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
            "Ordnat efter hur innehållet lagras, inte efter kvalitet. Uppgifterna om andra CMS kommer från deras och Astros dokumentation, kontrollerad 1 december 2026. Vi bygger sitecms, så ta det med i beräkningen.",
          head: ["Alternativ", "Så kopplas det till Astro", "Var innehållet ligger", "Passar bäst"],
          rows: [
            [
              "Astros innehållssamlingar (inbyggt)",
              "Inbyggt i Astro. Laddarna `glob()` och `file()` läser Markdown, MDX, Markdoc, JSON, YAML eller TOML vid bygget.",
              "Filer i repot",
              "Utvecklaren skriver själv och innehållet ändras sällan. Det är ett API för utvecklaren, ingen panel för en redaktör.",
            ],
            [
              "Keystatic",
              "Admin-gränssnitt som körs på sajten. Kräver en adapter i Astro eftersom det kör serverkod med Node.js-API:er.",
              "Lokala filer, eller GitHub för en deployad sajt",
              "Innehåll som filer i Git, med ett formulär för redaktören.",
            ],
            [
              "[Decap CMS](/jamfor/decap-cms)",
              "En React-app på `/admin` som gör commits direkt i repot. Utanför Netlify behövs egna OAuth-routes, som i Astro kan byggas som routes som renderas vid anropet, med en adapter.",
              "Ditt Git-repo",
              cmp("decap-cms").bestFor,
            ],
            [
              "[Storyblok](/jamfor/storyblok)",
              "Integrationen `@storyblok/astro`. En statiskt byggd sajt behöver en webhook som startar ett nytt bygge när innehållet ändras.",
              "Hos Storyblok (tjänst)",
              cmp("storyblok").bestFor,
            ],
            [
              "[Sanity](/jamfor/sanity)",
              "Officiell integration för Astro, enligt Astros dokumentation, och en mall med Sanity Studio.",
              "Hos Sanity (tjänst)",
              cmp("sanity").bestFor,
            ],
            [
              "[Payload](/jamfor/payload)",
              "Installeras i en Next.js-apps `/app`-mapp och har REST- och GraphQL-API. Till en Astro-sajt blir det två appar: Payload i Next.js och sajten i Astro.",
              "Din egen databas",
              "Du vill äga hela backend och har redan, eller vill ha, en Next.js-app för den.",
            ],
            [
              "Andra headless CMS (Contentful, Strapi, Directus, Prismic, DatoCMS m.fl.)",
              "Astros dokumentation har guider för ett fyrtiotal CMS. De flesta hämtas med leverantörens SDK eller API.",
              "Hos leverantören eller på din server",
              "Se respektive [jämförelse](/jamfor).",
            ],
            [
              "[sitecms](/for-utvecklare)",
              `Paketet \`${astro.pkg}\` (${astro.requires}). \`${astro.init}\` lägger in integrationen och skapar \`sitecms.config.ts\`.`,
              "Hos sitecms (tjänst med färdig panel)",
              "Småföretagssajter där kunden ändrar texter, bilder, nyheter, listor och priser, med utkast, historik och flera språk.",
            ],
          ],
        },
        {
          type: "p",
          text: "Vi har inte testat alternativens prestanda eller mätt hur lång tid uppsättningen tar. Priser och gränser ändras ofta, så kontrollera på respektive prissida. Prismodellerna för de vanligaste tjänsterna står i [jämförelserna](/jamfor).",
        },
      ],
    },
    {
      id: "statiskt-eller-adapter",
      heading: "Statiskt eller med adapter: vad betyder det för CMS-valet?",
      blocks: [
        {
          type: "p",
          text: "Astro bygger statiskt som standard. Det fungerar med alla CMS ovan, men två saker kräver att du tänker efter innan du väljer:",
        },
        {
          type: "table",
          caption: "Vad som händer när redaktören ändrar något",
          head: ["", "Helt statisk sajt", "Med adapter (on-demand)"],
          rows: [
            ["Ändringen syns", "Efter nästa bygge. CMS:et måste kunna anropa webbhotellets deploy hook.", "Direkt eller när cachen töms, beroende på CMS och hur du hämtar"],
            ["Live-förhandsgranskning", "Nej, en statisk fil kan inte visa ett utkast", "Ja, om CMS:et stöder det"],
            ["Git-baserat CMS", "Fungerar, men Keystatic kräver serverkod, och Decap utanför Netlify behöver egna OAuth-routes", "Fungerar"],
          ],
        },
        {
          type: "p",
          text: "Med sitecms klistrar du in webbhotellets deploy hook som revalidate-URL i panelen, så byggs en statisk sajt om när kunden publicerar. Med en adapter tömmer integrationens revalidate-route cachen i stället, och sidor som renderas vid anropet kan förhandsgranskas live. Hela tabellen finns i [lägga till ett CMS i Astro](/docs/lagga-till-cms-i-astro#statiskt).",
        },
      ],
    },
    {
      id: "nar-sitecms",
      heading: "När passar sitecms, och när passar det inte?",
      blocks: [
        {
          type: "p",
          text: `sitecms passar en Astro-sajt för ett litet eller medelstort företag där kunden ska ändra innehåll i en färdig panel utan att röra koden. Fälten deklareras i \`sitecms.config\`, så kunden kan inte ha sönder layouten. [Utkast](/funktioner/utkast-och-publicering), [schemalagd publicering](/funktioner/schemalagd-publicering), [versionshistorik](/funktioner/versionshistorik) med de ${LIMITS.revisionCount} senaste versionerna, [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak), [${LIMITS.collections} egna innehållstyper](/funktioner/egna-innehallstyper) och [egna roller](/funktioner/roller-och-behorigheter) ingår i alla planer. Priset är per konto efter antal sajter: ${planSummary()}. ${TRIAL_PHRASE}.`,
        },
        { type: "h3", text: "sitecms passar inte när" },
        {
          type: "ul",
          items: [
            "innehållet behöver **relationer mellan innehållstyper**, till exempel projekt som pekar på medarbetare,",
            "du vill ha **GraphQL** eller **köra CMS:et på egen server** (sitecms erbjuds bara som tjänst),",
            "redaktörerna behöver en panel på **något annat språk än svenska eller engelska**,",
            "redaktören ska **bygga sidor fritt** av block, som i en sidbyggare,",
            "innehållet ska ligga **som filer i Git**, eller",
            `sajten kör en äldre Astro än version 5 (paketet kräver ${astro.requires}).`,
          ],
        },
        {
          type: "p",
          text: "Paketet `sitecms-astro` är nytt (version 0.1.0), så räkna med att det mognar. Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten, bara sidor.",
        },
      ],
    },
    {
      id: "snabbstart",
      heading: "Snabbstart: koppla en Astro-sajt till sitecms",
      blocks: [
        {
          type: "ol",
          items: [
            "Skapa ett konto och en sajt i panelen och kopiera API-nyckeln under **Integration**.",
            "Kör kommandot nedan i projektets rot. Det sparar `CMS_API_KEY` i `.env.local`, lägger `sitecms()` i `astro.config`, skapar `sitecms.config.ts` och lägger till `sitecms-astro sync` före bygget.",
            "Deklarera sidornas fält i `sitecms.config.ts` och hämta innehållet i frontmatter med `getContent({ request: Astro })`.",
            "Lägg `CMS_API_KEY` som miljövariabel hos webbhotellet och deploya. Är sajten helt statisk: klistra in webbhotellets deploy hook som revalidate-URL i panelen.",
            "Bjud in kunden via e-post under **Medlemmar**.",
          ],
        },
        { type: "code", lang: "bash", code: `${astro.init} <api-nyckel>` },
        { type: "code", lang: "astro", filename: "src/pages/index.astro", code: astroPageSnippet() },
        {
          type: "p",
          text: `Paketet kräver ${astro.requires} och Node ${astro.node} eller senare. Alla steg, routerna och vad som kräver en adapter står i [lägga till ett CMS i Astro](/docs/lagga-till-cms-i-astro).`,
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
            "**Du skriver själv och sajten ändras sällan:** Astros innehållssamlingar med Markdown i repot.",
            "**Redaktören ska ha ett formulär men innehållet ska ligga i Git:** Keystatic eller [Decap CMS](/jamfor/decap-cms).",
            "**Redaktörer som bygger sidor visuellt av block:** [Storyblok](/jamfor/storyblok).",
            "**Fri modellering, referenser mellan typer, eget redigeringsgränssnitt:** [Sanity](/jamfor/sanity).",
            "**Småföretagssajt där kunden ändrar texter, bilder och priser i en färdig panel:** sitecms. Läs också [CMS åt kunden i Astro, Nuxt eller SvelteKit](/guider/valja-cms-at-kund-astro-nuxt-sveltekit).",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Behöver jag ett CMS till en Astro-sajt?",
      a: "Inte om du själv ändrar innehållet. Astro har inbyggda innehållssamlingar som läser Markdown, JSON och YAML ur repot. Ett CMS behövs när någon som inte kan Git ska ändra texterna.",
    },
    {
      q: "Fungerar ett headless CMS med en statisk Astro-sajt?",
      a: "Ja. Innehållet hämtas vid bygget, och CMS:et anropar webbhotellets deploy hook så att sajten byggs om när något publiceras. Live-förhandsgranskning kräver däremot en adapter.",
    },
    {
      q: "Finns det ett svenskt CMS för Astro?",
      a: `sitecms är ett svenskt headless CMS med paketet sitecms-astro för ${astro.requires}. Panelen finns på svenska och engelska, supporten på svenska. Läs [vad det inte gör](/for-utvecklare#begransningar) innan du väljer.`,
    },
    {
      q: "Vilket CMS har visuell redigering i Astro?",
      a: "Storyblok har en visuell editor och attributet storyblokEditable i sin Astro-integration. sitecms har live-förhandsgranskning med klicka-för-att-redigera på sidor som renderas vid anropet.",
    },
    {
      q: "Kan Payload användas med Astro?",
      a: "Payload installeras i en Next.js-app enligt sin installationsguide och har REST- och GraphQL-API. Astro-sajten kan hämta därifrån, men du kör och driftar då två appar.",
    },
  ],
  sources: [
    { title: "Astro Docs – Use a CMS with Astro", url: "https://docs.astro.build/en/guides/cms/" },
    { title: "Astro Docs – Content collections", url: "https://docs.astro.build/en/guides/content-collections/" },
    { title: "Astro Docs – Storyblok & Astro", url: "https://docs.astro.build/en/guides/cms/storyblok/" },
    { title: "Astro Docs – Sanity & Astro", url: "https://docs.astro.build/en/guides/cms/sanity/" },
    { title: "Astro Docs – Decap CMS & Astro", url: "https://docs.astro.build/en/guides/cms/decap-cms/" },
    { title: "Keystatic – Installing Keystatic with Astro", url: "https://keystatic.com/docs/installation-astro" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
  ],
  related: [
    { href: "/docs/lagga-till-cms-i-astro", label: "Lägga till ett CMS i Astro", note: "Steg för steg med sitecms-astro." },
    { href: "/guider/valja-cms-at-kund-astro-nuxt-sveltekit", label: "CMS åt kunden i Astro, Nuxt eller SvelteKit" },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt" },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit" },
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
  ],
  cta: {
    title: "Koppla din Astro-sajt",
    text: `${TRIAL_PHRASE}. Ett kommando och en miljövariabel.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs/lagga-till-cms-i-astro", label: "Läs Astro-guiden" },
  },
};

export default page;
