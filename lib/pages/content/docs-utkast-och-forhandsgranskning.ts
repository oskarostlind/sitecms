import { LIMITS } from "../../site-facts";
import { SITE_API_PATH } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/utkast-och-forhandsgranskning",
  title: "Utkast och förhandsgranskning för utvecklare",
  h1: "Hur fungerar utkast, schemaläggning och förhandsgranskning för utvecklaren?",
  description:
    "Vad utkastläget betyder för kundsajten: API:t lämnar bara ut publicerat, webhooken skickas vid publicering och förhandsgranskningen visar sidornas utkast.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Med utkastläge sparas kundens ändringar som utkast, och API:t lämnar fortsatt bara ut det publicerade. Webhooken till sajten skickas när någon publicerar, eller när ett schemalagt utkast publiceras. Panelens förhandsgranskning av en sida visar utkasten plus osparade ändringar. Inget behöver ändras i sajtens kod, och äldre paket fungerar som förut.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "lage",
      heading: "Vad är utkastläge?",
      blocks: [
        {
          type: "p",
          text: "Utkastläget väljs per sajt av ägaren under Inställningar. Nya sajter har det på, befintliga av. Med läget på blir Spara ett utkast, och ändringen går ut på sajten när någon trycker Publicera eller när en schemalagd tidpunkt passerats.",
        },
        {
          type: "table",
          head: ["", "Utan utkastläge", "Med utkastläge"],
          rows: [
            ["Spara", "Skriver live och sparar en version", "Sparar ett utkast"],
            ["Webhooken till sajten", "Vid varje sparning", "Vid publicering och schemalagd publicering"],
            ["API:t", "Det sparade", "Det publicerade, aldrig utkastet"],
            ["Återställ en version", "Publiceras direkt", "Blir ett utkast"],
          ],
        },
        {
          type: "p",
          text: "Utkast finns för sidor, inlägg, tjänster, SEO-rader och poster i samlingar, och för varje språk separat. Ett nytt inlägg i utkastläge skapas opublicerat.",
        },
      ],
    },
    {
      id: "schemalagt",
      heading: "När publiceras ett schemalagt utkast?",
      blocks: [
        {
          type: "p",
          text: "Vid vald tid, inom någon minut. Tiden måste ligga minst två minuter och högst ett år fram. Ett jobb startas vid den schemalagda tiden och publicerar förfallna utkast, och varje anrop till content-, posts- och collections-API:t publicerar sajtens förfallna utkast först. När något publicerats skickas webhooken som vanligt. Kan ett utkast inte publiceras, till exempel för att ett obligatoriskt fält i en post är tomt, tas schemaläggningen bort och utkastet ligger kvar.",
        },
        {
          type: "warning",
          title: "Låst sajt",
          text: "En låst sajt publicerar inte schemalagda utkast. Sajten låses när provperioden eller abonnemanget är slut och kontot inte ryms på gratisnivån Hobby (en sajt, en medlem). Utkasten ligger kvar och publiceras när sajten låses upp. Innehålls-API:t fortsätter svara med det publicerade.",
        },
      ],
    },
    {
      id: "forhandsgranskning",
      heading: "Vad visar förhandsgranskningen?",
      blocks: [
        {
          type: "p",
          text: `När kunden förhandsgranskar en sida skickar paketet en preview-token som headern \`x-sitecms-preview\` till \`GET ${SITE_API_PATH}/content\`. Svaret innehåller då sparade utkast för sidor, tjänster och SEO ovanpå det publicerade, med kundens osparade ändringar överst, och \`"preview": true\`.`,
        },
        {
          type: "ul",
          items: [
            "Förhandsgranskningen visar bara utkast för de sidor som den inloggades roll får redigera. Övriga sidor visas som de är publicerade.",
            "Väljer kunden ett annat språk i panelen visar förhandsgranskningen det språkets utkast (sitecms-next 0.7 och paket byggda på sitecms-js). Äldre paket visar standardspråket.",
            "Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten; posts- och collections-API:t har ingen preview-header.",
            "Utan token, eller med en ogiltig, visas det publicerade. En ogiltig token ger `401` med `code: \"preview_invalid\"` och paketen faller tillbaka på vanligt innehåll.",
          ],
        },
        {
          type: "p",
          text: "Hur förhandsgranskningen sätts upp beror på ramverket: i Next.js gör du några steg själv, se [live-förhandsgranskning i Next.js](/docs/live-forhandsgranskning-nextjs); i Astro, Nuxt och SvelteKit gör paketet det mesta, se [dokumentationen](/docs#ramverk).",
        },
      ],
    },
    {
      id: "historik",
      heading: "Hur fungerar versionshistoriken?",
      blocks: [
        {
          type: "p",
          text: `Varje publicering sparas som en version. De ${LIMITS.revisionCount} senaste och alla från de senaste ${LIMITS.revisionDays} dagarna sparas per sida, inlägg, tjänstelista, SEO-rad och post. Kunden jämför fält för fält och återställer. Har två personer publicerat samtidigt visar panelen en konflikt i stället för att skriva över.`,
        },
        {
          type: "p",
          text: "För kundsajten är en återställning bara en publicering: utan utkastläge går den ut direkt och webhooken skickas, med utkastläge blir den ett utkast.",
        },
      ],
    },
    {
      id: "kod",
      heading: "Behöver jag ändra något i koden?",
      blocks: [
        {
          type: "p",
          text: "Nej. Svaren från API:t utan nya parametrar är oförändrade, och sitecms-next 0.6 och äldre fungerar mot servern. Det enda att tänka på är förväntningen: på en sajt med utkastläge syns en sparning inte på sajten förrän någon publicerar.",
        },
        {
          type: "p",
          text: "Roller utan behörigheten att publicera kan spara utkast och begära publicering, vilket kräver utkastläge. Se [roller och behörigheter](/docs/roller-och-behorigheter).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Syns utkast i API:t?",
      a: "Nej. Content, posts och collections lämnar bara ut publicerat innehåll. Utkast för sidor syns bara i panelens förhandsgranskning, med en preview-token.",
    },
    {
      q: "När skickas webhooken till sajten?",
      a: "Utan utkastläge när kunden sparar eller återställer en version. Med utkastläge när någon publicerar och när ett schemalagt utkast publiceras; en återställd version blir där ett utkast.",
    },
    {
      q: "Hur exakt publiceras ett schemalagt utkast?",
      a: "Vid vald tid, inom någon minut. Ett jobb startas vid den schemalagda tiden, och anrop till content-, posts- och collections-API:t publicerar förfallna utkast först.",
    },
    {
      q: "Kan inlägg förhandsgranskas på kundsajten?",
      a: "Nej, bara sidor (med tjänster och SEO). Inlägg och poster visas som publicerade i förhandsgranskningen.",
    },
  ],
  related: [
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering" },
    { href: "/funktioner/versionshistorik", label: "Versionshistorik" },
    { href: "/docs#utkast", label: "Utkast i den fullständiga dokumentationen" },
  ],
  cta: {
    title: "Låt kunden publicera när det är klart",
    text: "30 dagar gratis och inget kort. Utkast och schemaläggning ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
