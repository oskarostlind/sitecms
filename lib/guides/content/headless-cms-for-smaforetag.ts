import type { Guide } from "../types";
import { TRIAL_PHRASE } from "../../site-facts";

const guide: Guide = {
  slug: "headless-cms-for-smaforetag",
  audience: "utvecklare",
  title: "Headless CMS för småföretag: när lönar det sig?",
  h1: "Headless CMS för småföretag: vad det är och när det lönar sig",
  description:
    "Vad ett headless CMS är för ett litet företag, när det lönar sig jämfört med WordPress eller en hemsidebyggare, när det inte gör det och vad det kostar.",
  primaryQuery: "headless cms för småföretag",
  published: "2026-11-30",
  modified: "2026-11-30",
  intro: [
    "Ett headless CMS lönar sig för ett litet företag när sajten är byggd av en utvecklare i ett modernt ramverk och företagaren ändå ska kunna ändra texter, bilder och priser själv. Det lönar sig inte när en hemsidebyggare eller WordPress redan löser behovet, eller när sajten nästan aldrig ändras.",
    "Här förklaras vad som skiljer headless från ett vanligt CMS, när det är värt det, vilka nackdelarna är och hur du räknar på kostnaden.",
  ],
  summary: [
    "Headless betyder att CMS:et bara **lagrar innehållet**. Sajten är byggd separat och hämtar innehållet via ett API.",
    "Det lönar sig när sajten är **skräddarsydd** och kunden ändrar innehåll regelbundet.",
    "Det lönar sig **inte** för en sajt som sällan ändras, eller när en hemsidebyggare redan räcker.",
    "Du får ett system till att hålla ordning på, men slipper att kunden ringer för varje liten ändring.",
  ],
  sections: [
    {
      id: "vad-ar-det",
      heading: "Vad är skillnaden mellan headless och ett vanligt CMS?",
      blocks: [
        {
          type: "p",
          text: "I ett vanligt CMS som WordPress hänger innehåll och design ihop: samma system lagrar texterna och bygger sidorna. I ett headless CMS har man skilt dem åt. Innehållet ligger i CMS:et, och sajten är en egen applikation som hämtar det. Ordet headless kommer av att man har tagit bort huvudet, det vill säga den del som visar sajten. Mer om ordet i [vad är ett headless CMS](/guider/vad-ar-ett-headless-cms).",
        },
        {
          type: "table",
          caption: "Två sätt att ge kunden en panel",
          head: ["", "Vanligt CMS (t.ex. WordPress)", "Headless CMS"],
          rows: [
            ["Hur sajten byggs", "I systemet, med teman och tillägg", "Separat, i valfritt ramverk, till exempel Next.js"],
            ["Vem driftar", "Du, på ett webbhotell", "Oftast leverantören, om det är en tjänst"],
            ["Redaktörens vy", "Panelen i systemet", "Panelen i CMS:et"],
            ["Designfrihet", "Begränsad av tema och tillägg", "Total, eftersom sajten är egen kod"],
            ["Passar när", "Du vill ha en färdig plattform", "Sajten är skräddarsydd"],
          ],
        },
      ],
    },
    {
      id: "nar-det-lonar-sig",
      heading: "När lönar det sig för ett litet företag?",
      blocks: [
        {
          type: "ul",
          items: [
            "Sajten är byggd av en utvecklare i Next.js, React eller liknande och har en egen design som inte ska förstöras.",
            "Företagaren ändrar texter, priser, öppettider eller nyheter flera gånger per år och vill slippa fakturan för varje ändring.",
            "Du som utvecklare har flera kunder och vill ha ett system som du inte själv behöver drifta och uppdatera.",
            "Du vill kunna byta ut sajten bakom CMS:et utan att kunden förlorar sitt innehåll.",
          ],
        },
        {
          type: "p",
          text: "Exempel: en byggfirma med en sajt i Next.js behöver ändra tjänstelistan och byta referensbilder. Med ett headless CMS gör hen det själv i en panel. Utan måste utvecklaren ändra koden och publicera om sajten.",
        },
      ],
    },
    {
      id: "nar-det-inte-lonar-sig",
      heading: "När lönar det sig inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "Sajten är en enda sida som i princip aldrig ändras.",
            "Kunden redan har en hemsidebyggare och är nöjd med den. Då finns redigeringen redan inbyggd.",
            "Du behöver ett komplett system med bokning, butik och många tillägg. Då är WordPress eller en hemsidebyggare ofta enklare.",
            "Sajten är i ett tidigt skede och byggs om om några månader.",
          ],
        },
        {
          type: "p",
          text: "Läs [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) om du är osäker på vilken väg som passar.",
        },
      ],
    },
    {
      id: "nackdelar",
      heading: "Vilka nackdelar finns?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Fler delar.** Det finns nu en sajt och ett CMS som ska hänga ihop, och cachen på sajten måste tömmas när innehållet ändras.",
            "**Ingen färdig sidbyggare.** Ska redaktören bygga nya sidlayouter behövs ett CMS med en visuell editor, och då ökar uppsättningen.",
            "**Ett abonnemang till.** De flesta tjänster kostar per sajt, användare eller användning. Räkna in det.",
            "**Valet binder.** Ett byte senare kräver att kopplingen på sajten byggs om, även om innehållet går att flytta.",
          ],
        },
      ],
    },
    {
      id: "kostnad",
      heading: "Vad kostar det?",
      blocks: [
        {
          type: "p",
          text: "Det finns gratisplaner med tak och betalplaner som räknas per användare, per sajt eller efter användning, och öppen källkod där du betalar för drift. Jämför totalkostnaden: abonnemang, drift och din egen tid. En genomgång av modellerna finns i [vad kostar ett CMS för en företagssajt](/guider/vad-kostar-ett-cms-for-en-foretagssajt).",
        },
        {
          type: "p",
          text: `sitecms är ett svenskt headless CMS med pris per sajt och alla funktioner i alla planer. ${TRIAL_PHRASE}. Se [priserna](/priser) och [hur det jämförs med andra](/jamfor).`,
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är headless CMS bättre än WordPress?",
      a: "Inte generellt. Det passar bättre för skräddarsydda sajter, medan WordPress passar bättre när du vill ha en färdig plattform med många tillägg. Det är olika verktyg för olika behov.",
    },
    {
      q: "Vad är ett headless CMS enkelt förklarat?",
      a: "Ett CMS som bara lagrar innehållet. Sajten hämtar innehållet och visar det i sin egen design. För redaktören ser det ut som vilket CMS som helst.",
    },
    {
      q: "Måste kunden förstå vad headless betyder?",
      a: "Nej. Kunden ser en panel med fält att fylla i. Skillnaden märks bara av utvecklaren.",
    },
    {
      q: "Kan en liten sajt ha ett headless CMS?",
      a: "Ja, och det är en vanlig användning: en liten sajt som kunden ändrar själv. Det är inte storleken som avgör, utan hur ofta innehållet ändras och av vem.",
    },
    {
      q: "Vilket headless CMS är billigast?",
      a: "Det beror på användare, sajter och trafik. Öppen källkod kostar ingen licens men drift, och tjänster har olika prismodeller. Se [jämförelserna](/jamfor).",
    },
  ],
  sources: [
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Contentful – Pricing", url: "https://www.contentful.com/pricing/" },
    { title: "WordPress – Requirements", url: "https://wordpress.org/about/requirements/" },
  ],
  related: ["cms-for-nextjs-sa-valjer-du", "lat-kunden-redigera-nextjs", "overlamna-hemsida-till-kund"],
  seeAlso: [
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
    { href: "/ordlista", label: "Ordlista" },
    { href: "/jamfor", label: "Jämförelser" },
  ],
  cta: "utvecklare",
};

export default guide;
