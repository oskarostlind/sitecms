import { DEPLOY_HOOK_HOSTS, npmRevalidateSnippet, REVALIDATE_ROUTE_PATH, SNIPPET_FILES } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/revalidera-innehall-utan-deploy",
  title: "Revalidera innehåll i Next.js utan ny deploy",
  h1: "Hur revaliderar jag innehåll i Next.js utan en ny deploy?",
  description:
    "Så uppdateras en Next.js-sajt när kunden sparar i CMS:et: cache-taggen sitecms, en signerad webhook till revalidate-routen och vad du gör för statiska exporter.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Anropen som \`sitecms-next\` gör taggas med cache-taggen \`sitecms\`. När kunden sparar, eller publicerar om sajten har utkastläge, skickar sitecms en signerad webhook till sajtens revalidate-route, som tömmer taggen. Nästa besökare får det nya innehållet utan deploy. \`init\` skapar routen, och en helt statisk export använder en deploy hook i stället.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-fungerar-det",
      heading: "Hur fungerar revalideringen?",
      blocks: [
        {
          type: "ol",
          items: [
            "Alla anrop från `sitecms-next` taggas med cache-taggen `sitecms`.",
            `Kunden sparar i panelen, eller publicerar om sajten har [utkastläge](/docs/utkast-och-forhandsgranskning). sitecms skickar en signerad \`POST\` till sajtens revalidate-URL (\`https://<domän>${REVALIDATE_ROUTE_PATH}\`). Ett schemalagt utkast skickar samma anrop när det publiceras.`,
            "Routen verifierar signaturen och tömmer taggen.",
            "Nästa besökare får det nya innehållet. Ingen ny deploy behövs.",
          ],
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.revalidate, code: npmRevalidateSnippet() },
        {
          type: "p",
          text: "Den ena raden räcker eftersom paketet gör verifieringen och tömningen. `init` skapar filen åt dig.",
        },
      ],
    },
    {
      id: "webhook",
      heading: "Hur är webhooken skyddad?",
      blocks: [
        {
          type: "ul",
          items: [
            "Den är signerad med HMAC-SHA256 och en tidsstämpel i headern `x-sitecms-signature`.",
            "Paketet avvisar anrop där tidsstämpeln avviker mer än 300 sekunder.",
            "Svaret är 2xx när signaturen stämmer, annars 401.",
            "Revalidate-URL:er som pekar på interna adresser (localhost, privata nät) avvisas av sitecms.",
          ],
        },
        {
          type: "p",
          text: "Behöver du en egen mottagare finns `verifyWebhook({ rawBody, headers })` i paketet. Läs bodyn exakt en gång, eftersom signaturen gäller de exakta byten som skickades. Hela formatet står i [dokumentationen](/docs#api-webhook).",
        },
      ],
    },
    {
      id: "url",
      heading: "Hur kommer sitecms åt min revalidate-URL?",
      blocks: [
        {
          type: "p",
          text: "Första produktionsbygget skickar sajtens adress till sitecms via `sitecms-next sync`, som sätter `<adress>/api/sitecms/revalidate` om URL:en är tom. Befintliga värden skrivs aldrig över, och preview-adresser sätts inte. Adressen hämtas från `SITE_URL` eller från webbhotellets egna variabler. Hos andra webbhotell sätter du `SITE_URL=https://din-domän.se` i produktionsmiljön, eller fyller i URL:en under Integration i panelen.",
        },
        {
          type: "p",
          text: "Kontrollera kopplingen med `npx sitecms-next check`. Panelen visar också status för senaste anropet (ok eller misslyckat, tid och fel).",
        },
      ],
    },
    {
      id: "felsokning",
      heading: "Varför syns inte ändringen?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Sajten har utkastläge och ändringen är bara sparad.** Den går ut, och webhooken skickas, först när någon publicerar.",
            "**Revalidate-routen ligger bakom inloggning, lösenordsskydd eller en omdirigering.** Webhooken får inte 2xx. Ange den slutliga publika adressen, eftersom en 301 eller 302 gör om anropet till GET.",
            "**Egen `fetch` mot sitecms utan taggen `sitecms`.** Då kan routen inte tömma cachen. Använd `sitecms-next`.",
            "**`CMS_API_KEY` saknas hos webbhotellet.** Bygget hoppar över synken och sidorna kan inte hämta innehåll.",
            "**Sajten är en statisk export** (`output: \"export\"`). Den kan inte revalideras på servern.",
          ],
        },
      ],
    },
    {
      id: "andra-ramverk",
      heading: "Vad gör jag om sajten inte är en Next.js-server?",
      blocks: [
        {
          type: "p",
          text: "Astro, Nuxt och SvelteKit har egna paket med en revalidate-route som verifierar samma signatur: `sitecms-astro` tömmer sin minnescache, `sitecms-nuxt` tömmer Nitro-cachen och `sitecms-sveltekit` kör din `onRevalidate`. Se [Astro](/docs/lagga-till-cms-i-astro), [Nuxt](/docs/lagga-till-cms-i-nuxt) och [SvelteKit](/docs/lagga-till-cms-i-sveltekit). Utan ramverk tar `handleRevalidateWebhook` i `sitecms-js/server` emot anropet.",
        },
        {
          type: "p",
          text: `Är sajten helt statisk, använd en deploy hook. Klistra in hookens URL som revalidate-URL under Integration i panelen, så byggs sajten om automatiskt varje gång innehållet ändras. Det tar någon minut. Exempel på webbhotell med deploy hooks: ${DEPLOY_HOOK_HOSTS.map((h) => `${h.name} (${h.term})`).join(", ")}. Hook-URL:en är en hemlighet, och sitecms visar den bara maskerad.`,
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur uppdaterar jag en Next.js-sajt utan ny deploy?",
      a: "Genom revalidering på begäran. `sitecms-next` taggar sina anrop med cache-taggen `sitecms`, och när kunden sparar (eller publicerar, med utkastläge) skickar sitecms en signerad webhook som tömmer taggen.",
    },
    {
      q: "Hur lång tid tar det innan ändringen syns?",
      a: "Webhooken skickas när kunden sparar, eller publicerar om sajten har utkastläge, och har en timeout på 5 sekunder. Nästa besök efter tömningen hämtar nytt innehåll. Ett schemalagt utkast publiceras med några minuters fördröjning.",
    },
    {
      q: "Behöver jag skriva revalidate-routen själv?",
      a: "Nej, `init` skapar den med en rad som återanvänder paketets kod. Du behöver bara en egen variant om du vill göra något mer vid revalideringen.",
    },
    {
      q: "Fungerar det med en statisk export?",
      a: "Inte med en revalidate-route, eftersom en statisk export inte kör kod på servern. Använd en deploy hook så byggs sajten om i stället.",
    },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
    { href: "/docs/live-forhandsgranskning-nextjs", label: "Live-förhandsgranskning i Next.js" },
    { href: "/guider/lat-kunden-redigera-nextjs", label: "Låt kunden redigera en Next.js-sajt" },
  ],
  cta: {
    title: "Se det på en riktig sajt",
    text: "30 dagar gratis och inget kort. Spara en ändring i panelen och se sajten uppdateras.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
