import {
  PREVIEW_FILES,
  previewEditableSnippet,
  previewLayoutSnippet,
  previewNextConfigSnippet,
  previewRouteSnippet,
} from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/live-forhandsgranskning-nextjs",
  title: "Live-förhandsgranskning i Next.js med sitecms",
  h1: "Hur sätter jag upp live-förhandsgranskning i Next.js?",
  description:
    "Visa den riktiga Next.js-sajten bredvid fälten i CMS-panelen och uppdatera medan kunden skriver: preview-route, SitecmsPreview, editable() och frame-headers.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Skapa preview-routen (\`init\` gör det), lägg \`<SitecmsPreview />\` sist i \`<body>\`, märk redigerbara element med \`editable(sida, nyckel)\` och tillåt att panelen bäddar in sajten med \`previewFrameHeaders()\`. Då visas den riktiga sajten i en iframe bredvid fälten och uppdateras medan kunden skriver, innan något sparas. Kräver sitecms-next 0.4 eller senare.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "vad-ar-det",
      heading: "Vad får kunden med live-förhandsgranskning?",
      blocks: [
        {
          type: "p",
          text: "När kunden redigerar en sida i panelen visas den riktiga sajten i en iframe bredvid fälten och uppdateras medan hen skriver. Ett klick på ett markerat element hoppar till rätt fält. Osparade ändringar ligger bara i en kortlivad session (två timmar, som förlängs medan kunden skriver) och syns bara i förhandsgranskningen.",
        },
        {
          type: "p",
          text: "Har sajten [utkastläge](/docs/utkast-och-forhandsgranskning) visar förhandsgranskningen sparade utkast för sidor, tjänster och SEO ovanpå det publicerade, med de osparade ändringarna överst. Utan utkastläge går Spara live direkt. Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten. Väljer kunden ett annat språk i panelen visar sitecms-next 0.7 det språket.",
        },
        {
          type: "p",
          text: "Statiska sidor förblir statiska. Bara den som förhandsgranskar får dynamiskt renderade sidor, via Next.js draft mode.",
        },
      ],
    },
    {
      id: "route",
      heading: "1. Preview-routen",
      blocks: [
        {
          type: "p",
          text: `\`init\` skapar \`${PREVIEW_FILES.route}\`. Saknas den, skapa filen med en rad:`,
        },
        { type: "code", lang: "ts", filename: PREVIEW_FILES.route, code: previewRouteSnippet() },
        {
          type: "p",
          text: "Panelen öppnar `GET /api/sitecms/preview?token=…&path=…`. Routen verifierar token mot sitecms, slår på draft mode, sätter cookies och svarar med 307 till sidan som ska visas. `?disable=1&path=/` stänger av draft mode.",
        },
      ],
    },
    {
      id: "komponent",
      heading: "2. Komponenten i layouten",
      blocks: [
        { type: "code", lang: "tsx", filename: PREVIEW_FILES.layout, code: previewLayoutSnippet() },
        {
          type: "p",
          text: "`<SitecmsPreview />` renderar ingenting om draft mode inte är på, så den påverkar inte vanliga besökare.",
        },
      ],
    },
    {
      id: "editable",
      heading: "3. Markera redigerbara element",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: previewEditableSnippet() },
        {
          type: "ul",
          items: [
            '`editable(sida, nyckel)` ger `{ "data-sitecms": "sida:nyckel" }`. Använd samma sida och nyckel som i `sitecms.config.ts`.',
            "Sätt det på elementet som innehåller texten, eller på `<img>` eller ett element runt bilden. Direkta textbyten kräver att elementet saknar barnelement.",
            "Attributet renderas alltid och är ofarligt i produktion.",
            "I draft mode hämtar `getContent()` automatiskt osparade värden utan cache. Går något fel visas vanligt innehåll, så sajten går aldrig sönder.",
          ],
        },
      ],
    },
    {
      id: "headers",
      heading: "4. Tillåt att panelen bäddar in sajten",
      blocks: [
        { type: "code", lang: "ts", filename: PREVIEW_FILES.nextConfig, code: previewNextConfigSnippet() },
        {
          type: "warning",
          title: "Ta bort X-Frame-Options",
          text: "Sätter sajten `X-Frame-Options` blockerar den iframen. Ta bort den: den `frame-ancestors`-regel som `previewFrameHeaders()` ger ersätter den. Har sajten redan en CSP lägger du till `frame-ancestors` i den.",
        },
      ],
    },
    {
      id: "adress",
      heading: "Vilken adress öppnar panelen?",
      blocks: [
        {
          type: "p",
          text: "Under Inställningar anger du \"Adress för förhandsgranskning\" (https:// eller http://localhost). Är den tom används sajtens domän, och annars origin för revalidate-URL:en om den slutar på `/api/sitecms/revalidate`. Startsidan (`home`) öppnas som `/` och övriga sidor som `/slug`.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Fungerar förhandsgranskningen utan att jag ändrar min sajt?",
      a: "Nej. Du behöver preview-routen, komponenten i layouten, `editable()` på elementen och frame-headers. `init` skapar routen, resten gör du själv.",
    },
    {
      q: "Skapas det utkast när kunden skriver?",
      a: "Nej. Osparade ändringar ligger bara i en kortlivad session och syns bara i förhandsgranskningen. När kunden sparar blir det ett utkast om sajten har utkastläge, annars går det live direkt.",
    },
    {
      q: "Påverkar det vanliga besökare?",
      a: "Nej. Komponenten renderar ingenting utanför förhandsgranskningen, och bara den som förhandsgranskar får dynamiskt renderade sidor.",
    },
    {
      q: "Vilken version krävs?",
      a: "sitecms-next 0.4 eller senare, och Next.js 14.2 eller senare med App Router. Utkast och valt språk i förhandsgranskningen kräver 0.7. Astro, Nuxt och SvelteKit har förhandsgranskning i sina egna paket.",
    },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/docs/cookiefri-besoksstatistik-nextjs", label: "Cookiefri besöksstatistik i Next.js" },
    { href: "/docs/revalidera-innehall-utan-deploy", label: "Revalidera innehåll utan ny deploy" },
    { href: "/jamfor/sanity", label: "sitecms eller Sanity", note: "Om visuell redigering är avgörande." },
  ],
  cta: {
    title: "Låt kunden se ändringen medan hen skriver",
    text: "30 dagar gratis och inget kort. Förhandsgranskningen ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
