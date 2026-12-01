import { analyticsLayoutSnippet, analyticsRouteSnippet, ANALYTICS_FILES } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/cookiefri-besoksstatistik-nextjs",
  title: "Cookiefri besöksstatistik i Next.js",
  h1: "Hur får jag cookiefri besöksstatistik i en Next.js-sajt?",
  description:
    "Lägg till cookiefri besöksstatistik i Next.js med sitecms-next: en route och en komponent. Inga cookies, ingen localStorage, inget tredjepartsskript.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Skapa routen \`app/api/sitecms/events/route.ts\` med en rad och lägg \`<SitecmsAnalytics />\` sist i \`<body>\`. Mätningen använder inga cookies, ingen localStorage och inget tredjepartsskript, och sitecms lagrar bara dagssummor, aldrig IP-adress eller user agent. Resultatet visas i panelen under SEO & Trafik. Kräver sitecms-next 0.6 eller senare.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "uppsattning",
      heading: "Hur sätter jag upp mätningen?",
      blocks: [
        {
          type: "p",
          text: `\`init\` skapar routen. Saknas den, eller har du ett äldre projekt, uppgradera paketet och kör \`init\` igen. Routen är en rad:`,
        },
        { type: "code", lang: "ts", filename: ANALYTICS_FILES.route, code: analyticsRouteSnippet() },
        { type: "p", text: "Lägg sedan komponenten sist i `<body>` i layouten:" },
        { type: "code", lang: "tsx", filename: ANALYTICS_FILES.layout, code: analyticsLayoutSnippet() },
        {
          type: "p",
          text: "Komponenten renderar ingenting i förhandsgranskningen (draft mode). Inga nya miljövariabler behövs: routen använder `CMS_API_KEY`.",
        },
        {
          type: "p",
          text: "I andra ramverk är mätningen inbyggd i paketet: Astro-integrationen och Nuxt-modulen lägger till routen och skriptet själva, och i SvelteKit lägger du `<SitecmsAnalytics />` i layouten. Se [Astro](/docs/lagga-till-cms-i-astro), [Nuxt](/docs/lagga-till-cms-i-nuxt) och [SvelteKit](/docs/lagga-till-cms-i-sveltekit).",
        },
      ],
    },
    {
      id: "vad-mats",
      heading: "Vad mäts, och vad sparas?",
      blocks: [
        {
          type: "p",
          text: "Panelen visar besökare, sidvisningar, sidor, källor, länder och enheter. sitecms lagrar bara dagssummor per sökväg, källa, land och enhet, plus unika besökare. Unika besökare räknas med en dagsbunden hash av ett salt, dagen, sajten, IP-adressen och user agent, så ingen kan följas mellan dagar. Robotar filtreras bort.",
        },
        {
          type: "table",
          head: ["Fråga", "Svar"],
          rows: [
            ["Cookies?", "Inga"],
            ["localStorage?", "Ingen"],
            ["Tredjepartsskript?", "Inget"],
            ["Sparas IP-adress eller user agent?", "Nej, bara dagssummor"],
            ["Skickas något från localhost?", "Nej"],
          ],
        },
      ],
    },
    {
      id: "hur",
      heading: "Hur skickas sidvisningarna?",
      blocks: [
        {
          type: "p",
          text: "Klienten skickar en sidvisning vid mount och vid varje byte av pathname (inte query eller hash) med `sendBeacon`, annars `fetch` med `keepalive`. Samma pathname två gånger i rad räknas inte, och inget skickas när `navigator.webdriver` är satt. Referrer skickas bara för första visningen, och querysträngen bara om den innehåller `utm_`. Routen på sajten lägger till user agent, IP och land och skickar vidare till sitecms server-till-server.",
        },
      ],
    },
    {
      id: "felsokning",
      heading: "Hur felsöker jag?",
      blocks: [
        {
          type: "ul",
          items: [
            "Nätverksfliken ska visa `POST /api/sitecms/events` med svar 204 vid varje sidbyte.",
            "**404** betyder att routen saknas.",
            "**204 men inget i panelen** betyder oftast att `CMS_API_KEY` saknas hos webbhotellet eller hör till en annan sajt. Serverloggen visar \"sitecms: trafikpixeln fick 401\".",
            "Inget skickas från `localhost`, så testa mot en deployad sajt.",
          ],
        },
      ],
    },
    {
      id: "cookie-banner",
      heading: "Behövs ett cookie-meddelande?",
      blocks: [
        {
          type: "p",
          text: "Själva mätningen sätter inga cookies, så den behöver inget cookie-meddelande för sin egen del. Sajten kan ha andra skript som gör det, och det är din bedömning och ditt ansvar. Det här är ingen juridisk rådgivning.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur får jag besöksstatistik i Next.js utan cookies?",
      a: "Med `<SitecmsAnalytics />` och en route från `sitecms-next`. Den sätter inga cookies och använder ingen localStorage, och sitecms sparar bara dagssummor.",
    },
    {
      q: "Räknas robotar?",
      a: "Nej, robotar filtreras bort. Anrop med tom eller robotlik user agent ignoreras.",
    },
    {
      q: "Kan jag följa en besökare över flera dagar?",
      a: "Nej. Unika besökare räknas med en dagsbunden hash, så samma besökare ger olika hashvärden olika dagar.",
    },
    {
      q: "Behöver jag Google Analytics också?",
      a: "Inte för det panelen visar: besökare, sidvisningar, källor, länder och enheter. Behöver du mer detaljerad analys kan du använda annat verktyg, men lägg då till det själv.",
    },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/docs/live-forhandsgranskning-nextjs", label: "Live-förhandsgranskning i Next.js" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
    { href: "/priser", label: "Priser" },
  ],
  cta: {
    title: "Se var besökarna kommer ifrån",
    text: "30 dagar gratis och inget kort. Besöksstatistiken ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
