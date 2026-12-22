import { TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { frameworkList, LIMITS, planSummary, RELEASE_DATE, RELEASE_FEATURES, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner",
  title: "Funktioner i sitecms",
  h1: "Vad kan sitecms? Alla funktioner",
  description:
    "Funktionerna i sitecms: utkast och publicering, schemaläggning, versionshistorik, flera språk, egna innehållstyper, egna roller och fem ramverk.",
  eyebrow: "Funktioner",
  schema: "WebPage",
  pair: { sv: "/funktioner", en: "/en/features" },
  answer: `I sitecms redigerar kunden texter, bilder, inlägg, tjänster med priser och SEO på sin hemsida i strukturerade fält. Ändringar kan sparas som utkast, schemaläggas och återställas från historiken. En sajt kan ha upp till ${LIMITS.locales} språk, egna innehållstyper och egna roller, och kopplas med ett npm-paket för ${frameworkList()}. Allt ingår i alla planer.`,
  published: RELEASE_DATE,
  modified: "2026-12-22",
  sections: [
    {
      id: "nya-i-1-0",
      heading: "Vilka funktioner kom i release 1.0?",
      blocks: [
        {
          type: "p",
          text: "Release 1.0 kom i december 2026. Varje funktion har en egen sida med steg för steg i panelen, vad utvecklaren behöver göra, gränserna i siffror och vad funktionen inte gör.",
        },
        { type: "ul", items: RELEASE_FEATURES.map((f) => `**[${f.name}](/funktioner/${f.slug}).** ${f.summary}`) },
      ],
    },
    {
      id: "grunden",
      heading: "Vad kan kunden redigera?",
      blocks: [
        {
          type: "table",
          caption: "Det kunden redigerar i panelen",
          head: ["Innehåll", "Så fungerar det"],
          rows: [
            ["Sidor", "Fält som utvecklaren har deklarerat per sida: text, formaterad text och bild med alt-text"],
            ["Inlägg", "Nyheter eller blogginlägg med rubrik, utdrag, brödtext och omslagsbild"],
            ["Tjänster och priser", "En lista som kunden lägger till i, ändrar och sorterar"],
            ["SEO", "Titel, beskrivning och delningsbild per sida, med en SEO-poäng"],
            ["Samlingar", "Egna innehållstyper som medarbetare, referenser eller meny"],
            ["Media", "Ett bibliotek med uppladdade bilder"],
            ["Förfrågningar", "Offertförfrågningar från sajtens formulär, med bilagor"],
            ["Trafik", "Cookiefri besöksstatistik"],
          ],
        },
        {
          type: "p",
          text: "När kunden redigerar en sida kan den riktiga sajten visas bredvid fälten och uppdateras medan hen skriver (live-förhandsgranskning). Ändringen syns på sajten inom sekunder när kunden sparar, eller publicerar om sajten har [utkastläge](/funktioner/utkast-och-publicering). Panelen finns på svenska och engelska.",
        },
      ],
    },
    {
      id: "granser",
      heading: "Vilka gränser gäller?",
      blocks: [
        {
          type: "table",
          caption: "Gränserna i release 1.0, desamma i alla planer",
          head: ["Gräns", "Värde"],
          rows: [
            ["Språk per sajt", `${LIMITS.locales}`],
            ["Samlingar per sajt", `${LIMITS.collections}`],
            ["Fält per samling", `${LIMITS.fields}`],
            ["Poster per samling", `${LIMITS.entries}`],
            ["Egna roller per sajt", `${LIMITS.roles}, byggda av ${LIMITS.permissions} behörigheter`],
            ["Versionshistorik", `De ${LIMITS.revisionCount} senaste versionerna och allt från de senaste ${LIMITS.revisionDays} dagarna`],
            ["Schemaläggning", "Minst två minuter och högst ett år fram"],
            ["Redaktörer och medlemmar", "Obegränsat"],
          ],
        },
      ],
    },
    {
      id: "planer",
      heading: "Vilka funktioner ingår i vilken plan?",
      blocks: [
        {
          type: "p",
          text: `Alla funktioner ingår i alla planer. Planerna skiljer sig bara i hur många sajter kontot får ha: ${planSummary()}. Provperioden är ${TRIAL_DAYS} dagar gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter. Se [priser](/priser).`,
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad gör utvecklaren och vad gör kunden?",
      blocks: [
        {
          type: "table",
          caption: "Vem gör vad",
          head: ["Utvecklaren", "Kunden"],
          rows: [
            ["Bygger sajten och layouten i koden", "Ändrar texter, bilder, inlägg, tjänster och SEO"],
            ["Deklarerar sidor, fält och samlingar i `sitecms.config`", "Fyller i fält och poster"],
            ["Kopplar sajten med ett kommando och en miljövariabel", "Sparar, publicerar och schemalägger"],
            ["Bygger språkväljare och adresser per språk", "Översätter texterna fält för fält"],
            ["Är ofta ägare och skapar roller", "Bjuds in som redaktör eller med en egen roll"],
          ],
        },
        {
          type: "p",
          text: "Paketen per ramverk står på [ramverk](/funktioner/ramverk), och hela integrationen i [dokumentationen](/docs). För den som bygger sajter åt kunder finns [sitecms för utvecklare](/for-utvecklare) och [sitecms för byråer](/for-byraer).",
        },
      ],
    },
    {
      id: "gor-inte",
      heading: "Vad gör sitecms inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Ingen hemsidebyggare och ingen sidbyggare med dra och släpp.** Layouten ligger i sajtens kod.",
            "**Inget e-handelssystem.**",
            "**Inget GraphQL-API och inga relationer mellan innehållstyper.**",
            "**Fungerar inte för WordPress, Wix eller Squarespace.** sitecms är för sajter byggda i kod.",
            "**Supporten finns bara på svenska.**",
            "**Erbjuds som tjänst och går inte att köra på egen server.**",
          ],
        },
        {
          type: "p",
          text: "Hur det står sig mot andra system har vi skrivit ärligt om i [jämförelserna](/jamfor).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kostar de nya funktionerna extra?",
      a: "Nej. Utkast, schemaläggning, versionshistorik, flera språk, egna innehållstyper, egna roller och alla ramverkspaket ingår i alla planer. Planerna skiljer sig bara i antal sajter.",
    },
    {
      q: "Har sitecms utkast och versionshistorik?",
      a: `Ja. Med utkastläge sparas ändringar som utkast och syns först när någon publicerar. Varje publicering sparas som en version, och de ${LIMITS.revisionCount} senaste och alla från de senaste ${LIMITS.revisionDays} dagarna går att återställa.`,
    },
    {
      q: "Stöder sitecms flera språk?",
      a: `Ja, upp till ${LIMITS.locales} språk per sajt. Texter översätts fält för fält, och kundsajten hämtar ett språk med ?locale=. Routing och hreflang bygger utvecklaren.`,
    },
    {
      q: "Vilka ramverk fungerar med sitecms?",
      a: `Det finns npm-paket för ${frameworkList()}. Andra miljöer kan läsa REST-API:t direkt från servern.`,
    },
    {
      q: "Påverkas befintliga sajter av release 1.0?",
      a: "Nej. Befintliga sajter har utkastläget av tills ägaren slår på det, API:t svarar som förut utan de nya parametrarna och äldre versioner av sitecms-next fungerar som tidigare.",
    },
  ],
  related: [
    { href: "/priser", label: "Priser", note: TRIAL_PHRASE },
    { href: "/docs", label: "Dokumentation", note: "Integrationen och API:t." },
    { href: "/fakta", label: "Fakta om sitecms", note: "Kort och citerbart." },
    { href: "/jamfor", label: "Jämförelser", note: "sitecms mot andra CMS." },
  ],
  cta: {
    title: "Prova alla funktioner",
    text: `${TRIAL_PHRASE}. Allt ingår i alla planer.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
