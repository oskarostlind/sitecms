import { TRIAL_DAYS } from "../../billing/plans";
import { INIT_CMD, LIMITS, NEXT_MIN_VERSION, TRIAL_PHRASE } from "../../site-facts";
import { NPM_IMAGES_NOTE, npmConfigSnippet, npmImagesConfigSnippet, npmUsageSnippet } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "byta/hardkodad-nextjs-till-redigerbar",
  title: "Från hårdkodad Next.js-sajt till redigerbar",
  h1: "Från hårdkodad Next.js-sajt till redigerbar: så gör du kunden självgående",
  description:
    "Gör en hårdkodad Next.js-sajt redigerbar: kör init, flytta texterna till fält med dagens text som default, byt JSX mot text() och bjud in kunden.",
  eyebrow: "Byta CMS",
  schema: "Article",
  answer: `Du gör en hårdkodad Next.js-sajt redigerbar utan att bygga om den: kör \`${INIT_CMD}\`, flytta texterna till fält i \`sitecms.config.ts\` med dagens text som \`default\`, byt strängarna i JSX mot \`text()\` och \`image()\` och bjud in kunden. Sidorna ser likadana ut, men innehållet kommer nu från panelen.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "fore-och-efter",
      heading: "Hur ser koden ut före och efter?",
      blocks: [
        {
          type: "code",
          lang: "tsx",
          filename: "app/page.tsx (före)",
          code: `export default function Home() {
  return (
    <main>
      <h1>Välkommen</h1>
      <p>Här står texten som kunden vill kunna ändra.</p>
    </main>
  );
}`,
        },
        { type: "code", lang: "tsx", filename: "app/page.tsx (efter)", code: npmUsageSnippet() },
        { type: "p", text: NPM_IMAGES_NOTE },
        { type: "code", lang: "ts", filename: "next.config.ts", code: npmImagesConfigSnippet() },
        {
          type: "p",
          text: "Layout, klasser och komponenter är oförändrade. Det som byts är de hårdkodade strängarna och bilderna, som nu hämtas på servern. Exemplet ovan är samma som i dokumentationen.",
        },
      ],
    },
    {
      id: "steg",
      heading: "Hur gör du steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Gå igenom sajten med kunden** och lista det som ska kunna ändras: rubriker, ingresser, öppettider, priser, bilder och nyheter. Allt annat får vara kod.",
            `**Skapa en sajt i panelen och kör \`${INIT_CMD}\`** i projektet. Kommandot sparar \`CMS_API_KEY\` i \`.env.local\`, skapar routerna för revalidering, förhandsgranskning och trafik samt \`sitecms.config.ts\`, och lägger till \`prebuild\`-steget som synkar fälten.`,
            "**Deklarera fälten** i `sitecms.config.ts`. Skriv dagens text som `default`, så att panelen innehåller exakt det som redan står på sajten. Kunden ser rätt innehåll från första inloggningen.",
            "**Byt strängarna i JSX** mot `text(content, sida, nyckel, fallback)`, bilder mot `image(...)` och längre texter mot `block(...).html`. Hämta bara i serverkomponenter.",
            "**Lägg nyheter och tjänster i panelen.** Nyheter hämtas med `getPosts()` och `getPost(slug)`. Tjänster med priser finns i `content.services`.",
            "**Läs SEO-fälten** per sida i `generateMetadata` med `seo()`.",
            "**Lägg `CMS_API_KEY` hos webbhotellet** och deploya. Kontrollera med `npx sitecms-next check`.",
            "**Bjud in kunden** som redaktör via e-post och låt hen ändra en rubrik. Ändringen syns på sajten inom sekunder när hen sparar, eller publicerar om sajten har utkastläge (nya sajter har det på).",
          ],
        },
        { type: "code", lang: "ts", filename: "sitecms.config.ts", code: npmConfigSnippet({ domain: null }) },
      ],
    },
    {
      id: "kunden-andrar-inte-layout",
      heading: "Kan kunden råka förstöra något?",
      blocks: [
        {
          type: "p",
          text: "Kunden fyller i fält och kan inte ändra layouten. Synken skriver aldrig över det kunden har skrivit, och ett fält som tas bort ur configen ligger kvar tills du kör `sitecms-next sync --prune`. Med [utkastläge](/funktioner/utkast-och-publicering) syns ingenting förrän kunden klickar på Publicera, varje publicering sparas i [versionshistoriken](/funktioner/versionshistorik) så att den går att återställa, och aktivitetsloggen visar vem som ändrade vad och när.",
        },
        {
          type: "tip",
          title: "Låt fallback vara dagens text",
          text: "Ger du `text()` ett fallback-värde visas sajten med det om ett fält saknas, i stället för en tom ruta.",
        },
      ],
    },
    {
      id: "vad-det-inte-gor",
      heading: "Vad gör bytet inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "Det lägger inte till nya sidor åt dig. Nya sidor och fält deklarerar du i koden.",
            "Det ger ingen sidbyggare. Kunden fyller i fält, du äger layouten.",
            `Det gör inte listor redigerbara av sig själv. Hårdkodade listor som medarbetare eller referenser flyttar du till en [samling](/funktioner/egna-innehallstyper) (upp till ${LIMITS.collections} per sajt), och en sajt på flera språk får [översättningar](/funktioner/flera-sprak) först när du hämtar dem med \`locale\` och bygger routingen.`,
            "Det flyttar inget innehåll från andra system. Kommer innehållet från WordPress eller Sanity, se [WordPress till Next.js](/byta/wordpress-till-nextjs) och [Sanity till sitecms](/byta/sanity-till-sitecms).",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Måste jag bygga om sajten för att koppla ett CMS?",
      a: "Nej. Du behåller layout och komponenter och byter bara de hårdkodade strängarna och bilderna mot `text()`, `image()` och `block()`.",
    },
    {
      q: "Vilka Next.js-versioner fungerar?",
      a: `Next.js ${NEXT_MIN_VERSION} eller senare med App Router. sitecms-next bygger på kärnpaketet sitecms-js, som inte har några beroenden. Är sajten byggd i Astro, Nuxt eller SvelteKit finns egna paket, se [ramverk](/funktioner/ramverk).`,
    },
    {
      q: "Märker besökarna att något ändrats?",
      a: "Nej, om du skriver dagens text som `default` och som fallback. Sajten ser likadan ut tills kunden ändrar något.",
    },
    {
      q: "Behöver jag en ny deploy varje gång kunden ändrar något?",
      a: "Nej. När kunden sparar, eller publicerar om sajten har utkastläge, anropar sitecms sajtens revalidate-route, och sajten visar ändringen inom sekunder. Deployen behövs bara när du ändrar koden. Se [revalidera innehåll utan ny deploy](/docs/revalidera-innehall-utan-deploy).",
    },
  ],
  related: [
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt", note: "Samma sak som teknisk guide." },
    { href: "/guider/lat-kunden-redigera-nextjs", label: "Låt kunden redigera en Next.js-sajt" },
    { href: "/guider/overlamna-hemsida-till-kund", label: "Överlämna hemsidan till kunden" },
    { href: "/priser", label: "Priser" },
  ],
  cta: {
    title: "Gör nästa kundsajt redigerbar",
    text: `${TRIAL_PHRASE}. Ett kommando kopplar sajten.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
