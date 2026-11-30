import type { Guide } from "../types";

const guide: Guide = {
  slug: "vad-ar-ett-headless-cms",
  audience: "smaforetag",
  title: "Vad är ett headless CMS? Utan teknikord",
  h1: "Vad är ett headless CMS? Förklarat utan teknikord",
  description:
    "Ett headless CMS är ett CMS som bara lagrar innehållet, medan sajten byggs separat. Här förklaras skillnaden med en enkel liknelse och vad det betyder.",
  primaryQuery: "vad är ett headless cms",
  published: "2026-11-30",
  modified: "2026-11-30",
  intro: [
    "Ett headless CMS är ett CMS som bara lagrar innehållet på din hemsida, som texter, bilder och priser. Själva hemsidan är byggd separat och hämtar innehållet därifrån. Ordet headless betyder utan huvud, och huvudet är det besökarna ser.",
    "För dig som ändrar innehållet märks ingen skillnad: du loggar in och fyller i fält. Skillnaden syns för den som bygger sajten.",
  ],
  summary: [
    "**CMS** är verktyget där du ändrar innehållet. **Headless** betyder att verktyget inte visar sajten själv.",
    "Sajten hämtar innehållet via ett **API**, en slags öppen dörr mellan två system.",
    "Du som redaktör märker ingen skillnad. Skillnaden ligger i hur sajten är **byggd**.",
    "Det passar sajter som är **byggda från grunden** av en utvecklare.",
  ],
  sections: [
    {
      id: "liknelse",
      heading: "Hur kan man förklara det med en liknelse?",
      blocks: [
        {
          type: "p",
          text: "Tänk på en restaurang. Köket lagar maten, servitören bär ut den och matsalen är där gästerna sitter. I ett vanligt CMS är köket och matsalen ett och samma rum: samma system lagrar innehållet och visar sidan.",
        },
        {
          type: "p",
          text: "I ett headless CMS är köket ett eget rum. Det lagar och förvarar maten, alltså innehållet, men det har ingen matsal. Servitören, API:et, bär maten till en matsal som någon annan har byggt och inrett, alltså din hemsida. Maten är densamma, men matsalen kan se ut hur som helst.",
        },
      ],
    },
    {
      id: "skillnaden",
      heading: "Vad är skillnaden mot ett vanligt CMS?",
      blocks: [
        {
          type: "table",
          head: ["", "Vanligt CMS", "Headless CMS"],
          rows: [
            ["Vad det gör", "Lagrar innehållet och visar sajten", "Lagrar bara innehållet"],
            ["Hur sajten byggs", "Med färdiga teman och tillägg", "Av en utvecklare, i valfri teknik"],
            ["Hur du ändrar innehåll", "I en panel", "I en panel. Ingen skillnad"],
            ["Exempel", "WordPress", "Sanity, Strapi, Payload, Contentful, Storyblok, sitecms"],
            ["Passar bäst", "Du vill ha en färdig plattform", "Sajten är byggd från grunden"],
          ],
        },
        {
          type: "p",
          text: "En tredje väg är hemsidebyggare som Squarespace, där hosting, mallar och redigerare ingår i samma tjänst enligt deras prissida. Läs mer i [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare).",
        },
      ],
    },
    {
      id: "vad-betyder-det-for-dig",
      heading: "Vad betyder det för dig som äger sajten?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Redigeringen är densamma.** Du fyller i fält och trycker spara.",
            "**Sajten behöver kopplas.** Utvecklaren gör det en gång, ofta på någon timme.",
            "**Designen är fri.** Eftersom sajten är byggd för dig, och inte ett färdigt tema, kan den se ut precis som du vill.",
            "**Det kan finnas två abonnemang.** Ett för CMS:et och ett för det som driftar sajten. Fråga utvecklaren vad det blir totalt.",
          ],
        },
        {
          type: "p",
          text: "Det är ofta så en skräddarsydd sajt ser ut idag. Om du undrar hur din är byggd, läs [ändra en hemsida byggd i Next.js](/guider/andra-hemsida-byggd-i-nextjs).",
        },
      ],
    },
    {
      id: "ordlista",
      heading: "Vad betyder orden jag möter?",
      blocks: [
        {
          type: "ul",
          items: [
            "**API:** en öppen dörr som låter ett program be ett annat om information.",
            "**Webhook:** ett automatiskt meddelande som säger att något har ändrats.",
            "**Deploy:** att publicera en ny version av sajten.",
            "**Redaktör:** den som får ändra innehållet.",
          ],
        },
        {
          type: "p",
          text: "Fler termer finns i [ordlistan](/ordlista) och i [vad är ett CMS](/vad-ar-ett-cms).",
        },
      ],
    },
    {
      id: "behover-jag-det",
      heading: "Behöver jag veta om jag har ett headless CMS?",
      blocks: [
        {
          type: "p",
          text: "Egentligen inte. Det viktiga är att du kan ändra det du behöver. Men det hjälper att veta, eftersom det avgör vilka verktyg som fungerar. Ett tillägg för WordPress fungerar till exempel inte på en sajt som är byggd med ett headless CMS, och tvärtom.",
        },
        {
          type: "p",
          text: "Frågar du din utvecklare hur du ändrar texten på sajten får du svaret. Svaret blir antingen att du loggar in i ett CMS, eller att utvecklaren gör det. Då vet du vad du behöver.",
        },
      ],
    },
    {
      id: "varfor-sa-har",
      heading: "Varför bygger man sajter på det här sättet?",
      blocks: [
        {
          type: "p",
          text: "Skälet är frihet. Ett färdigt tema begränsar hur sajten kan se ut och bete sig. När sajten byggs separat kan utvecklaren göra precis det som behövs, och CMS:et ser till att du ändå kan ändra innehållet själv. Samma innehåll kan dessutom användas på fler ställen, till exempel i en app, utan att skrivas om.",
        },
        {
          type: "p",
          text: "Priset är att fler delar ska hänga ihop. Sajten måste kopplas till CMS:et och veta när innehållet har ändrats. Det är utvecklarens jobb, och det görs en gång.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad betyder headless?",
      a: "Utan huvud. Huvudet är den del som visar sajten för besökarna. Ett headless CMS lagrar bara innehållet och överlåter visningen till en separat sajt.",
    },
    {
      q: "Är headless CMS svårare att använda?",
      a: "Inte för dig som redigerar innehåll. Panelen fungerar som vilken annan som helst. Det är utvecklaren som har lite mer att göra när sajten sätts upp.",
    },
    {
      q: "Är WordPress ett headless CMS?",
      a: "Normalt inte, eftersom det både lagrar innehållet och visar sajten. WordPress kan dock användas som innehållskälla till en separat sajt via sitt REST-API.",
    },
    {
      q: "Behöver en liten sajt ett headless CMS?",
      a: "Det beror på hur sajten är byggd. Är den byggd från grunden i ett ramverk som Next.js och du vill ändra innehållet själv, ja. Annars kan en hemsidebyggare eller WordPress vara enklare.",
    },
    {
      q: "Vad är ett API?",
      a: "En öppen dörr mellan två system. När sajten hämtar sina texter från CMS:et sker det via ett API.",
    },
  ],
  sources: [
    { title: "WordPress REST API Handbook", url: "https://developer.wordpress.org/rest-api/" },
    { title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" },
  ],
  related: ["andra-hemsida-byggd-i-nextjs", "andra-text-pa-hemsidan", "headless-cms-for-smaforetag"],
  seeAlso: [
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
    { href: "/ordlista", label: "Ordlista" },
    { href: "/for-foretag", label: "sitecms för företag" },
  ],
  cta: "kund",
};

export default guide;
