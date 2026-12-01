import { FRAMEWORKS } from "../../site-facts";
import {
  SNIPPET_FILES,
  svelteKitEndpointsSnippet,
  svelteKitHooksSnippet,
  svelteKitLoadSnippet,
  svelteKitPageSnippet,
} from "../../integration-snippets";
import type { ContentPage } from "../types";

const kit = FRAMEWORKS.find((f) => f.key === "sveltekit")!;

const page: ContentPage = {
  slug: "docs/lagga-till-cms-i-sveltekit",
  title: "Lägga till ett CMS i SvelteKit",
  h1: "Hur lägger jag till ett CMS i en SvelteKit-sajt?",
  description:
    "Koppla en SvelteKit-sajt till sitecms med npx sitecms-sveltekit init: endpoints, hooks.server, sitecms(event) i load och vad som gäller för prerenderade sidor.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kör \`${kit.init}\` i projektets rot. Kommandot sparar \`CMS_API_KEY\` i \`.env.local\` och skapar tre endpoints, \`src/hooks.server.ts\` och \`${SNIPPET_FILES.config}\`. Hämta innehållet i \`+page.server.ts\` med \`sitecms(event)\`, lägg nyckeln hos webbhotellet och deploya. Paketet kräver ${kit.requires}.`,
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
            `${kit.requires}. Paketets peerDependencies tillåter också SvelteKit 3.`,
            `Node ${kit.node} eller senare för paketet och CLI:t (SvelteKit 3 kräver själv en nyare Node).`,
            "En sajt i sitecms-panelen och dess API-nyckel, som finns under Integration.",
          ],
        },
        {
          type: "p",
          text: `Paketet \`${kit.pkg}\` (version ${kit.version}) bygger på kärnpaketet \`sitecms-js\` och har inga tredjepartsberoenden. Det importerar inga av SvelteKits \`$env\`-moduler; hooken skickar in miljön. Alla paket står under [ramverk](/funktioner/ramverk).`,
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init?",
      blocks: [
        { type: "code", lang: "bash", code: kit.init },
        {
          type: "ul",
          items: [
            "kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs",
            "sparar `CMS_API_KEY` i `.env.local` och ser till att `.gitignore` täcker den",
            "installerar `sitecms-sveltekit` om det saknas",
            "skapar `revalidate/+server.ts`, `events/+server.ts` och `preview/+server.ts` under `src/routes/api/sitecms/`",
            "skapar `src/hooks.server.ts` med `sitecmsHandle` om den saknas, och i SvelteKit 3 `src/env.ts` som deklarerar `CMS_API_KEY` och `CMS_API_URL`",
            `skapar \`${SNIPPET_FILES.config}\` och lägger till \`"prebuild": "sitecms-sveltekit sync"\`, och synkar direkt`,
          ],
        },
        {
          type: "p",
          text: "Befintliga filer skrivs aldrig över. Finns `hooks.server` redan utan `sitecmsHandle` skriver init ut vad som ska läggas till. Layouten, `vite.config` och `svelte.config.js` rörs aldrig.",
        },
        { type: "code", lang: "ts", filename: "src/hooks.server.ts", code: svelteKitHooksSnippet() },
        { type: "code", lang: "ts", filename: "src/routes/api/sitecms/", code: svelteKitEndpointsSnippet() },
      ],
    },
    {
      id: "hamta",
      heading: "Hur hämtar jag innehållet?",
      blocks: [
        { type: "code", lang: "ts", filename: "src/routes/+page.server.ts", code: svelteKitLoadSnippet() },
        { type: "code", lang: "svelte", filename: "src/routes/+page.svelte", code: svelteKitPageSnippet() },
        {
          type: "warning",
          title: "Bara i serverkod",
          text: "Allt som använder `sitecms(event)` ska ligga i `+page.server.ts`, `+layout.server.ts`, `+server.ts` eller `$lib/server`, så att nyckeln aldrig når webbläsaren. Huvudingången `sitecms-sveltekit` har bara hjälpare och typer och kan importeras överallt.",
        },
        {
          type: "p",
          text: "Samma klient har `getPost(slug)`, `getEntries(nyckel, { limit })`, `getEntry(nyckel, slugEllerId)` och `locale`: `sitecms(event, { locale: \"en\" })`. Läs inte `url.searchParams` i en prerenderad sida; använd en route-parameter som `/[lang]/…`.",
        },
      ],
    },
    {
      id: "uppdatering",
      heading: "Hur uppdateras sajten när kunden publicerar?",
      blocks: [
        {
          type: "table",
          head: ["Du kör", "Så syns ändringen"],
          rows: [
            ["SSR utan egen cache (t.ex. adapter-node)", "Direkt, eftersom sidorna hämtar vid varje anrop"],
            ["SSR med egen cache", "Töm cachen i `onRevalidate` med `createRevalidate({ onRevalidate })`"],
            ["Prerenderade sidor på en sajt med server", "Sätt `SITECMS_DEPLOY_HOOK_URL`, så bygger revalidate-endpointen om sajten"],
            ["adapter-static (ingen server)", "Klistra in en deploy hook som revalidate-URL i panelen"],
          ],
        },
        {
          type: "p",
          text: "Revalidate-endpointen verifierar signaturen med `CMS_API_KEY` och svarar 401 vid fel och 500 utan nyckel, så att problemet syns i panelen. Webhooken skickas när kunden sparar, eller publicerar om sajten har utkastläge.",
        },
      ],
    },
    {
      id: "forhandsgranskning",
      heading: "Hur sätter jag upp förhandsgranskning och trafik?",
      blocks: [
        {
          type: "code",
          lang: "ts",
          filename: "src/routes/+layout.server.ts",
          code: `import { sitecmsLayoutData } from "sitecms-sveltekit/server";
export const load = (event) => sitecmsLayoutData(event); // { sitecmsPreview: { panelOrigin } | null }`,
        },
        {
          type: "code",
          lang: "svelte",
          filename: "src/routes/+layout.svelte",
          code: `<script lang="ts">
  import { SitecmsPreview } from "sitecms-sveltekit/preview";
  import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";
  let { data, children } = $props();
</script>

{@render children()}
<SitecmsPreview preview={data.sitecmsPreview} />
<SitecmsAnalytics disabled={!!data.sitecmsPreview} />`,
        },
        {
          type: "p",
          text: "`sitecmsHandle` sätter `frame-ancestors` så att panelen får bädda in sajten och tar bort `X-Frame-Options`. Förhandsgranskningen fungerar på sidor som renderas vid varje anrop, inte på prerenderade sidor. Markera redigerbara element med `{...editable(\"home\", \"hero.title\")}`.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Fungerar sitecms-sveltekit med SvelteKit 2?",
      a: "Ja. I SvelteKit 2 importerar hooken `env` från `$env/dynamic/private` och ingen `src/env.ts` behövs. Init väljer rätt variant efter din version.",
    },
    {
      q: "Varför behövs configureSitecms({ env })?",
      a: "SvelteKit lägger inte `.env.local` i `process.env`. Hooken skickar SvelteKits env till paketet, så att nyckeln hittas lokalt och vid bygget. I produktion räcker `process.env`.",
    },
    {
      q: "Fungerar det med adapter-static?",
      a: "Ja, men utan server kan endpoints inte ta emot webhooken. Klistra in en deploy hook som revalidate-URL så byggs sajten om när innehållet ändras. Förhandsgranskning och trafik kräver en server.",
    },
    {
      q: "Kan jag hämta innehållet i +page.ts?",
      a: "Nej. `+page.ts` körs även i webbläsaren, och då skulle API-nyckeln exponeras. Använd `+page.server.ts`.",
    },
  ],
  related: [
    { href: "/docs#ramverk-sveltekit", label: "SvelteKit i den fullständiga dokumentationen" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och förhandsgranskning" },
    { href: "/docs/flera-sprak-locale-api", label: "Flera språk med ?locale=" },
  ],
  cta: {
    title: "Koppla din SvelteKit-sajt",
    text: "30 dagar gratis och inget kort. Ett kommando och en miljövariabel.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
