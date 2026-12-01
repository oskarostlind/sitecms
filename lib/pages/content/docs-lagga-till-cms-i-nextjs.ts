import { INIT_CMD, NEXT_MIN_VERSION } from "../../site-facts";
import {
  npmCacheComponentsSnippet,
  npmConfigSnippet,
  npmImagesConfigSnippet,
  npmPackageJsonSnippet,
  npmRevalidateSnippet,
  npmUsageSnippet,
  SNIPPET_FILES,
} from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/lagga-till-cms-i-nextjs",
  title: "Lägga till ett CMS i en befintlig Next.js-sajt",
  h1: "Hur lägger jag till ett CMS i en befintlig Next.js-sajt (App Router)?",
  description:
    "Lägg till ett CMS i en befintlig Next.js-sajt med App Router: kör init, deklarera fält, läs innehållet i serverkomponenter och sätt miljövariabeln.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Kör \`${INIT_CMD}\` i projektets rot, klistra in API-nyckeln, deklarera de redigerbara fälten i \`sitecms.config.ts\` och läs dem i serverkomponenter med \`getContent()\`. Det krävs Next.js ${NEXT_MIN_VERSION} eller senare med App Router och en enda miljövariabel, \`CMS_API_KEY\`, som du också lägger hos webbhotellet innan du deployar.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "krav",
      heading: "Vad krävs för att lägga till sitecms?",
      blocks: [
        {
          type: "ul",
          items: [
            `Next.js ${NEXT_MIN_VERSION} eller senare med App Router.`,
            "En sajt i sitecms-panelen och dess API-nyckel, som visas en gång.",
            "Ett webbhotell där du kan sätta miljövariabler (Vercel, Netlify, Cloudflare, Render eller egen server).",
          ],
        },
        {
          type: "p",
          text: "Paketet `sitecms-next` bygger på kärnpaketet `sitecms-js` och har inga tredjepartsberoenden. Bygger du med Astro, Nuxt, SvelteKit eller utan ramverk finns egna paket, se [Astro](/docs/lagga-till-cms-i-astro), [Nuxt](/docs/lagga-till-cms-i-nuxt), [SvelteKit](/docs/lagga-till-cms-i-sveltekit) och [ren JavaScript](/docs/lagga-till-cms-med-javascript). Sajten ska inte vara en helt statisk export (`output: \"export\"`), eftersom den inte kan revalideras på servern. Då används en deploy hook i stället, se [revalidera innehåll utan ny deploy](/docs/revalidera-innehall-utan-deploy).",
        },
      ],
    },
    {
      id: "init",
      heading: "Vad gör init?",
      blocks: [
        { type: "code", lang: "bash", code: INIT_CMD },
        {
          type: "ul",
          items: [
            "kontrollerar nyckeln mot sitecms och sparar `CMS_API_KEY` i `.env.local` (som läggs i `.gitignore`)",
            "installerar `sitecms-next` om det saknas",
            `skapar \`${SNIPPET_FILES.revalidate}\`, som tar emot webhooken när kunden sparar`,
            "skapar preview-routen och events-routen, men rör inte `app/layout.tsx`",
            `skapar \`${SNIPPET_FILES.config}\`, från strukturen som redan finns i sitecms eller ett kort exempel`,
            'lägger till `"prebuild": "sitecms-next sync"` i `package.json` och synkar fälten direkt',
          ],
        },
        {
          type: "p",
          text: "Det går att köra flera gånger. Befintliga routes och config skrivs inte över, och `next.config` rörs aldrig.",
        },
      ],
    },
    {
      id: "falt",
      heading: "Hur deklarerar jag fälten?",
      blocks: [
        {
          type: "p",
          text: "Lista de sidor och fält kunden ska kunna ändra. Ge varje fält en etikett, en hjälptext och dagens text som `default`, så att panelen redan innehåller rätt innehåll.",
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.config, code: npmConfigSnippet({ domain: null }) },
        { type: "code", lang: "json", filename: "package.json", code: npmPackageJsonSnippet() },
      ],
    },
    {
      id: "lasa",
      heading: "Hur läser jag innehållet i en sida?",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmUsageSnippet() },
        {
          type: "warning",
          title: "Bara på servern",
          text: "Hämta innehållet i serverkomponenter. I en klientkomponent eller i webbläsaren skulle API-nyckeln exponeras.",
        },
        {
          type: "p",
          text: "`next/image` visar bara bilder från värdar som finns i `images.remotePatterns`. Bilder som kunden laddar upp i panelen ligger på Vercel Blob. Utan raden nedan svarar `/_next/image` med 400 (`\"url\" parameter is not allowed`) och bilden syns inte. Vill du slippa konfigurationen, använd `<img>` i stället.",
        },
        { type: "code", lang: "ts", filename: "next.config.ts", code: npmImagesConfigSnippet() },
      ],
    },
    {
      id: "cache-components",
      heading: "Hur gör jag med cacheComponents i Next.js 16?",
      blocks: [
        {
          type: "p",
          text: "`create-next-app` sätter `cacheComponents: true` i `next.config.ts` från Next.js 16. Då cachas inga `fetch`-anrop av sig själva, och `next build` stoppar på sidan ovan med `Next.js encountered uncached or runtime data during prerendering`. Lägg hämtningen i en funktion med `\"use cache\"` och cache-taggen `sitecms`, så att revalidate-routen fortfarande tömmer cachen. Grenen med `isPreview()` gör att [live-förhandsgranskningen](/docs/live-forhandsgranskning-nextjs) visar osparade ändringar.",
        },
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmCacheComponentsSnippet() },
        {
          type: "ul",
          items: [
            "Samma mönster gäller `getPosts()`, `getPost()`, `getEntries()` och `getEntry()`.",
            "En dynamisk route (`[slug]`, `[lang]`) behöver dessutom `generateStaticParams()`, eller `<Suspense>` runt det som läser `params`.",
            "`<SitecmsAnalytics />` i layouten kräver sitecms-next 0.7.1 eller senare. Med 0.7.0 stoppar den bygget av varje dynamisk route (`usePathname()` utanför `<Suspense>`).",
            "Utan `cacheComponents` (Next.js 14–15, eller `cacheComponents: false`) fungerar sidan ovan som den står.",
          ],
        },
      ],
    },
    {
      id: "deploy",
      heading: "Vad ska jag göra före deployen?",
      blocks: [
        {
          type: "ol",
          items: [
            "Lägg `CMS_API_KEY` (samma värde) som miljövariabel hos webbhotellet.",
            "Deploya. `prebuild` kör `sitecms-next sync` och skapar sidor och fält i panelen.",
            "Kontrollera med `npx sitecms-next check` och knappen \"Testa anslutningen\" under Integration i panelen.",
            "Bjud in kunden via e-post, som redaktör eller med en [egen roll](/docs/roller-och-behorigheter).",
          ],
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.revalidate, code: npmRevalidateSnippet() },
        {
          type: "p",
          text: "Revalidate-routen ovan skapas av `init`. Den gör att ändringar syns utan ny deploy när kunden sparar, eller publicerar om sajten har [utkastläge](/docs/utkast-och-forhandsgranskning).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur lägger jag till ett CMS i en befintlig Next.js-sajt?",
      a: `Kör \`${INIT_CMD}\` i projektets rot, deklarera fälten i \`sitecms.config.ts\`, läs dem med \`getContent()\` i serverkomponenter och lägg \`CMS_API_KEY\` hos webbhotellet.`,
    },
    {
      q: "Måste jag bygga om hela sajten?",
      a: "Nej. Du byter de hårdkodade strängarna och bilderna mot `text()`, `image()` och `block()`. Layouten rörs inte. Se [från hårdkodad Next.js-sajt till redigerbar](/byta/hardkodad-nextjs-till-redigerbar).",
    },
    {
      q: "Fungerar det med Pages Router?",
      a: `Paketet är byggt för App Router i Next.js ${NEXT_MIN_VERSION} eller senare. Pages Router är inte huvudspåret.`,
    },
    {
      q: "Kan jag hämta samlingar och andra språk?",
      a: "Ja, från sitecms-next 0.7: `getEntries()` och `getEntry()` för [egna innehållstyper](/docs/hamta-egna-innehallstyper-api) och `locale` för [flera språk](/docs/flera-sprak-locale-api).",
    },
    {
      q: "Vilka miljövariabler behövs?",
      a: "Bara `CMS_API_KEY`. Den avgör vilken sajt innehållet hämtas från och verifierar webhooken.",
    },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/docs/revalidera-innehall-utan-deploy", label: "Revalidera innehåll utan ny deploy" },
    { href: "/docs/seo-falt-fran-cms-generatemetadata", label: "SEO-fält från CMS i generateMetadata" },
    { href: "/byta/hardkodad-nextjs-till-redigerbar", label: "Från hårdkodad Next.js-sajt till redigerbar" },
  ],
  cta: {
    title: "Koppla din första sajt",
    text: "30 dagar gratis och inget kort. Ett kommando och en miljövariabel.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
