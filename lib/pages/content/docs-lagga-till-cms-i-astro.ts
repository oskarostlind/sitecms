import { FRAMEWORKS } from "../../site-facts";
import { astroConfigSnippet, astroPageSnippet, NODE_ENGINES, SNIPPET_FILES } from "../../integration-snippets";
import type { ContentPage } from "../types";

const astro = FRAMEWORKS.find((f) => f.key === "astro")!;

const page: ContentPage = {
  slug: "docs/lagga-till-cms-i-astro",
  title: "Lägga till ett CMS i Astro med sitecms-astro",
  h1: "Hur lägger jag till ett CMS i en Astro-sajt?",
  description:
    "Koppla en Astro-sajt till sitecms med npx sitecms-astro init: integrationen, fälten i sitecms.config, getContent i frontmatter och vad som kräver en adapter.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kör \`${astro.init}\` i projektets rot. Kommandot sparar \`CMS_API_KEY\` i \`.env.local\`, lägger \`sitecms()\` i \`astro.config\` och skapar \`${SNIPPET_FILES.config}\`. Hämta sedan innehållet i frontmatter med \`getContent({ request: Astro })\`, lägg nyckeln hos webbhotellet och deploya. Paketet kräver ${astro.requires}.`,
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
            `${astro.requires}. Paketet kräver Node \`${NODE_ENGINES[astro.pkg]}\` (Astros egna krav kan vara högre).`,
            "En sajt i sitecms-panelen och dess API-nyckel, som finns under Integration.",
            "För live-förhandsgranskning och besöksstatistik: en adapter (till exempel `@astrojs/node`), eftersom de behöver sidor och routes som renderas vid anropet.",
          ],
        },
        {
          type: "p",
          text: `Paketet \`${astro.pkg}\` (version ${astro.version}) bygger på kärnpaketet \`sitecms-js\` och har inga tredjepartsberoenden. Alla paket och ramverk står under [ramverk](/funktioner/ramverk).`,
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init?",
      blocks: [
        { type: "code", lang: "bash", code: astro.init },
        {
          type: "ul",
          items: [
            "kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs",
            "sparar `CMS_API_KEY` i `.env.local` och ser till att `.gitignore` täcker filen",
            "installerar `sitecms-astro` om det saknas",
            'lägger `import sitecms from "sitecms-astro/integration"` och `sitecms()` i `astro.config` (går det inte entydigt skriver kommandot ut vad som ska dit)',
            `skapar \`${SNIPPET_FILES.config}\` från strukturen i sitecms, annars gissad ur anropen i koden, annars ett kort exempel`,
            'lägger till `"prebuild": "sitecms-astro sync"` och synkar direkt',
          ],
        },
        {
          type: "p",
          text: "Routerna `/api/sitecms/revalidate`, `/events` och `/preview` skapas inte som filer: integrationen lägger till dem när det finns en adapter. Kommandot går att köra igen, och `sitecms.config` skrivs aldrig över. För hand ser konfigurationen ut så här:",
        },
        { type: "code", lang: "js", filename: "astro.config.mjs", code: astroConfigSnippet() },
      ],
    },
    {
      id: "hamta",
      heading: "Hur hämtar jag innehållet?",
      blocks: [
        {
          type: "p",
          text: "Anropa klienten i frontmatter, i en endpoint eller i middleware, aldrig i ett `<script>` eller en klientkomponent, eftersom API-nyckeln då skulle nå webbläsaren. `{ request: Astro }` gör att sidan visar osparade ändringar när kunden förhandsgranskar.",
        },
        { type: "code", lang: "astro", filename: "src/pages/index.astro", code: astroPageSnippet() },
        {
          type: "p",
          text: "Dynamiska adresser som byggs statiskt hämtar listan i `getStaticPaths`. Med `output: \"server\"` (som i konfigurationen ovan) ignorerar Astro `getStaticPaths` med en varning i bygget om sidan inte har `export const prerender = true`. Utan raden renderas sidan vid varje anrop i stället.",
        },
        {
          type: "code",
          lang: "astro",
          filename: "src/pages/blogg/[slug].astro",
          code: `---
import { getPost, getPosts } from "sitecms-astro";

export const prerender = true; // behövs med output: "server"

export async function getStaticPaths() {
  return (await getPosts()).map((p) => ({ params: { slug: p.slug } }));
}
const post = await getPost(Astro.params.slug!);
if (!post) return new Response("Inlägget finns inte.", { status: 404 });
---
<article>
  <h1>{post.title}</h1>
  <div set:html={post.bodyHtml} />
</article>`,
        },
      ],
    },
    {
      id: "statiskt",
      heading: "Statiskt eller on-demand: vad kräver vad?",
      blocks: [
        {
          type: "table",
          head: ["", "Ingen adapter (helt statisk)", "Med adapter"],
          rows: [
            ["Hämta innehåll", "Vid bygget", "Vid bygget (förrenderade sidor) eller vid anropet"],
            ["Kunden publicerar → sajten uppdateras", "Deploy hook som revalidate-URL: bygget körs om", "`/api/sitecms/revalidate` tömmer minnescachen, och anropar `SITECMS_DEPLOY_HOOK_URL` om den är satt"],
            ["Live-förhandsgranskning", "Nej", "På sidor som renderas vid anropet (`output: \"server\"` eller `export const prerender = false`)"],
            ["Besöksstatistik", "Nej", "Ja"],
            ["`editable()`", "Ja (ofarligt attribut)", "Ja"],
          ],
        },
        {
          type: "p",
          text: "Med `output: \"static\"` och en adapter men utan deploy hook svarar revalidate-routen 500 i stället för ett falskt \"ok\". Panelens felrad visar \"Svarade HTTP 500. Felet uppstod på kundsajten — kolla dess loggar.\", och förklaringen av vad som saknas står i svaret och i sajtens serverlogg (från sitecms-astro 0.1.1). Hur deploy hooks fungerar står i [dokumentationen](/docs#deploy-hooks).",
        },
      ],
    },
    {
      id: "forhandsgranskning",
      heading: "Hur fungerar förhandsgranskning och trafik?",
      blocks: [
        {
          type: "p",
          text: "Integrationen sätter upp preview-routen, cookies som fungerar i panelens iframe, `frame-ancestors` för panelen och ett klientskript som bara laddas i förhandsgranskningen. Du markerar redigerbara element med `editable(sida, fält)`, som ger `data-sitecms=\"sida:fält\"`. Har sajten utkastläge visar förhandsgranskningen sparade utkast plus osparade ändringar.",
        },
        {
          type: "p",
          text: "Trafiken skickas till `/api/sitecms/events` av ett skript som integrationen lägger på varje sida, utan cookies. Vill du placera skriptet själv: `sitecms({ analytics: false })` och komponenten `sitecms-astro/SitecmsAnalytics.astro`.",
        },
      ],
    },
    {
      id: "samlingar-sprak",
      heading: "Hur hämtar jag samlingar och andra språk?",
      blocks: [
        {
          type: "code",
          lang: "ts",
          code: `import { createSitecms, getContent, getEntries } from "sitecms-astro";

const team = await getEntries("medarbetare", { limit: 20 });
const en = await getContent({ request: Astro, locale: "en" });
const cms = createSitecms({ locale: "en" }); // alla anrop på engelska`,
        },
        {
          type: "p",
          text: "Samlingarna deklareras under `collections` i `sitecms.config`, se [egna innehållstyper via API:t](/docs/hamta-egna-innehallstyper-api). Språk lämnas ut med `?locale=`, se [flera språk](/docs/flera-sprak-locale-api).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilken version av Astro krävs?",
      a: `${astro.requires}. Paketet kräver Node \`${NODE_ENGINES[astro.pkg]}\`; nyare Astro-versioner kan kräva en nyare Node själva.`,
    },
    {
      q: "Fungerar det med en helt statisk Astro-sajt?",
      a: "Ja. Innehållet hämtas vid bygget, och en deploy hook som revalidate-URL bygger om sajten när kunden sparar eller publicerar. Live-förhandsgranskning och besöksstatistik kräver en adapter.",
    },
    {
      q: "Var skapas routerna?",
      a: "Ingenstans i projektet. Integrationen `sitecms()` lägger till `/api/sitecms/revalidate`, `/events` och `/preview` när det finns en adapter.",
    },
    {
      q: "Kan jag hämta innehållet i en klientkomponent?",
      a: "Nej. API-nyckeln får aldrig nå webbläsaren. Hämta i frontmatter, en endpoint eller middleware och skicka värdena vidare som props.",
    },
  ],
  related: [
    { href: "/docs#ramverk-astro", label: "Astro i den fullständiga dokumentationen" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och förhandsgranskning" },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper via API:t" },
  ],
  cta: {
    title: "Koppla din Astro-sajt",
    text: "30 dagar gratis och inget kort. Ett kommando och en miljövariabel.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
