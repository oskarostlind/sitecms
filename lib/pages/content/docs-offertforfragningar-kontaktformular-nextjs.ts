import { npmQuoteSnippet, SITE_API_PATH } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/offertforfragningar-kontaktformular-nextjs",
  title: "Offertförfrågningar från Next.js till panelen",
  h1: "Hur skickar jag kontaktformulär och offertförfrågningar till CMS-panelen?",
  description:
    "Skicka offertförfrågningar från ett Next.js-formulär till sitecms-panelen med submitQuoteRequest och uploadQuoteAttachment, med honeypot, bilagor och fältfel.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Skicka formuläret från en server action med \`submitQuoteRequest()\` från \`sitecms-next\`, och bilagor först med \`uploadQuoteAttachment()\`. Förfrågan hamnar i panelen och kan mejlas till sajtens kontaktadress. Namn, svenskt telefonnummer, e-post, jobbtyp, beskrivning och samtycke krävs, och besökarens uppgifter sparas bara i panelen. Kräver sitecms-next 0.5 eller senare.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "vad-ar-det",
      heading: "Vad händer med förfrågan?",
      blocks: [
        {
          type: "ul",
          items: [
            "Förfrågan sparas i panelen och visas där för ägare, redaktörer och [egna roller](/docs/roller-och-behorigheter) med behörigheten att läsa förfrågningar.",
            "Har sajten fyllt i \"E-post för förfrågningar\" under Inställningar mejlas den dit. Annars svarar API:t med `emailStatus: \"skipped\"`, och förfrågan finns ändå i panelen.",
            "Förfrågningar raderas efter 12 månader.",
            "Förfrågningar tas emot även om sajtens panel är låst: besökarnas förfrågningar ska aldrig tappas.",
          ],
        },
      ],
    },
    {
      id: "action",
      heading: "Hur ser server action ut?",
      blocks: [
        { type: "code", lang: "ts", filename: "app/offert/actions.ts", code: npmQuoteSnippet() },
        {
          type: "p",
          text: "Anropet ska göras på servern, aldrig från webbläsaren, eftersom API-nyckeln annars exponeras. Miljövariabeln `CMS_IP_SALT` är ett eget salt för `hashIp()`, så att sitecms kan begränsa antalet anrop per besökare utan att se IP-adressen.",
        },
      ],
    },
    {
      id: "falt-och-regler",
      heading: "Vilka fält och regler gäller?",
      blocks: [
        {
          type: "table",
          head: ["Fält", "Regel"],
          rows: [
            ["`name`, `email`, `jobType`", "Obligatoriska"],
            ["`phone`", "Obligatoriskt, svenskt nummer"],
            ["`description`", "10 till 3 000 tecken"],
            ["`consent`", "Måste vara `true`"],
            ["`customerType`", "`privat` eller `foretag`"],
            ["`desiredStart`", "Datum i formatet ÅÅÅÅ-MM-DD"],
            ["`attachments`", "Högst 10 bilagor, uppladdade först"],
            ["`extra`", "Egna fält som visas som tabell i panelen, högst 20 nycklar med text upp till 500 tecken"],
          ],
        },
        {
          type: "p",
          text: "Bilagor kan vara jpg, png, webp, heic eller pdf, högst 10 MB per fil, och typen avgörs av innehållet. Oanvända uppladdningar raderas efter ett dygn.",
        },
      ],
    },
    {
      id: "skydd",
      heading: "Hur skyddar jag formuläret mot spam?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Honeypot:** ett dolt fält som människor inte fyller i. Är det ifyllt är det en bot, och du låtsas lyckas.",
            "**Tidsfälla:** formuläret renderas med en tidsstämpel, och under tre sekunder är det en bot.",
            "**`ipHash`:** en saltad hash av IP-adressen. API:t svarar 429 vid fler än fem förfrågningar per timme och `ipHash`, och fler än 30 uppladdningar per timme.",
          ],
        },
        {
          type: "p",
          text: "Fel hanteras med `SitecmsError`. Vid 400 innehåller `err.fields` ett svenskt meddelande per fält, som du kan visa vid rätt formulärfält.",
        },
      ],
    },
    {
      id: "rest",
      heading: "Kan jag skicka utan npm-paketet?",
      blocks: [
        {
          type: "p",
          text: `Ja, via REST-API:t: \`POST ${SITE_API_PATH}/quote-requests\` med JSON och headern \`x-api-key\`, och \`POST ${SITE_API_PATH}/quote-requests/attachments\` för bilagor som multipart. Svaret vid lyckat anrop är 201 med \`{ id, emailStatus }\`. Hela formatet står i [dokumentationen](/docs#kod-quote).`,
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur skickar jag ett kontaktformulär till sitecms?",
      a: "Med `submitQuoteRequest()` från `sitecms-next` i en server action. Förfrågan sparas i panelen och mejlas till sajtens kontaktadress om den är ifylld. Samma funktion finns i klienten i `sitecms-astro`, `sitecms-nuxt` (`useSitecms(event)`), `sitecms-sveltekit` (`sitecms(event)`) och `sitecms-js`, alltid på servern.",
    },
    {
      q: "Är det ett offertformulär eller ett kontaktformulär?",
      a: "Samma funktion. Fälten är utformade för offertförfrågningar (jobbtyp, beskrivning, ROT, bilagor), men du kan använda dem för ett enkelt kontaktformulär genom att bara fylla i de obligatoriska.",
    },
    {
      q: "Kan jag skicka bilder?",
      a: "Ja, jpg, png, webp, heic och pdf upp till 10 MB per fil och högst 10 bilagor. Ladda upp dem med `uploadQuoteAttachment()` före själva förfrågan.",
    },
    {
      q: "Varför får jag 429?",
      a: "API:t begränsar till fem förfrågningar per timme per `ipHash`, och 30 bilagor per timme. Skicka alltid `ipHash` från `hashIp()` så att begränsningen gäller besökaren och inte hela sajten.",
    },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/for/byggforetag", label: "För byggföretag", note: "Offertförfrågningar med bilder på jobbet." },
    { href: "/for/hantverkare", label: "För hantverkare" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
  ],
  cta: {
    title: "Ta emot offertförfrågningar i panelen",
    text: "30 dagar gratis och inget kort. Offertförfrågningar ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
