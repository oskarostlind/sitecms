import { frameworkList, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "basta-cms-for-smaforetag",
  title: "Bästa CMS för småföretag: vad passar dig?",
  h1: "Vilket är det bästa CMS:et för ett litet företag?",
  description:
    "Hemsidebyggare, WordPress eller ett CMS kopplat till en skräddarsydd sajt? En ärlig översikt för småföretag, med när vilken väg passar.",
  eyebrow: "Översikt",
  answer:
    "För ett litet företag finns tre vägar: en hemsidebyggare som Squarespace där allt ingår, WordPress om du vill ha ett färdigt sajtsystem med många tillägg, eller ett CMS kopplat till en skräddarsydd sajt, till exempel sitecms för sajter byggda i Next.js, Astro, Nuxt eller SvelteKit. Rätt väg beror på om du redan har en sajt och vem som ska ändra den.",
  published: "2026-11-30",
  modified: "2026-12-22",
  sections: [
    {
      id: "tre-vagar",
      heading: "Vilka vägar finns för ett litet företag?",
      blocks: [
        {
          type: "table",
          caption: "Vi bygger sitecms, så ta det med i beräkningen. Uppställningen är ordnad efter behov.",
          head: ["Väg", "Så fungerar det", "Passar när", "Passar inte när"],
          rows: [
            [
              "Hemsidebyggare (Squarespace, Wix)",
              "Du bygger och ändrar sajten själv på ett ställe. Hosting, mallar och redigerare ingår.",
              "Du vill göra sajten själv, utan utvecklare, och mallarna räcker.",
              "Du vill ha en helt egen design eller särskilda funktioner.",
            ],
            [
              "WordPress",
              "Ett komplett system med teman och tillägg. Programvaran är gratis, du betalar för webbhotell.",
              "Du vill ha många färdiga tillägg, till exempel bokning, och är beredd att underhålla.",
              "Du inte vill bry dig om uppdateringar och säkerhet.",
            ],
            [
              "CMS till en skräddarsydd sajt (sitecms m.fl.)",
              "En utvecklare bygger sajten, CMS:et gör att du själv kan ändra innehållet.",
              "Sajten är byggd i ett modernt ramverk och du vill ändra texter, bilder och priser själv.",
              "Du inte har en utvecklare, eller sajten ska byggas i en hemsidebyggare.",
            ],
          ],
        },
        {
          type: "p",
          text: "Skillnaden förklaras mer i [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) och i [vad är ett CMS](/vad-ar-ett-cms).",
        },
      ],
    },
    {
      id: "har-du-redan-en-sajt",
      heading: "Jag har redan en hemsida. Vad passar?",
      blocks: [
        {
          type: "p",
          text: "Börja med att ta reda på hur den är byggd. Är den i WordPress, Wix eller Squarespace har du redan ett sätt att redigera, och du behöver inte ett till. Är den byggd från grunden av en webbyrå eller frilansare, ofta i Next.js eller liknande, finns det inget inloggningsställe, och då är ett CMS som kopplas in det som passar. Läs [ändra en hemsida byggd i Next.js](/guider/andra-hemsida-byggd-i-nextjs).",
        },
      ],
    },
    {
      id: "ny-hemsida",
      heading: "Jag ska skaffa en ny hemsida. Vad passar?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Du vill göra den själv och ha den snabbt:** en hemsidebyggare.",
            "**Du anlitar en byrå som kan WordPress:** WordPress kan vara rätt, men fråga vem som sköter uppdateringarna.",
            "**Du anlitar en utvecklare som bygger skräddarsytt:** fråga hur du ska kunna ändra innehållet själv. Be om ett CMS, så slipper du betala för varje liten ändring.",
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
          text: `Jämför totalkostnaden, inte bara månadsavgiften: licens, webbhotell, uppdateringar och utvecklarens tid. Hos sitecms är priset ${planSummary()}, utan moms ovanpå, och ${TRIAL_PHRASE}. Alla funktioner, som utkast, versionshistorik, flera språk och egna roller, ingår i alla planer. Det är den som äger kontot som betalar, ofta utvecklaren. Läs [vad kostar ett CMS för en företagssajt](/guider/vad-kostar-ett-cms-for-en-foretagssajt).`,
        },
      ],
    },
    {
      id: "vad-ska-cms-kunna",
      heading: "Vad ska ett CMS kunna för ett litet företag?",
      blocks: [
        {
          type: "table",
          caption: "Funktioner som brukar spela roll för småföretag, och hur sitecms löser dem",
          head: ["Behov", "Varför", "I sitecms"],
          rows: [
            ["Granska innan det syns", "Ett stavfel eller ett fel pris ska inte hamna på sajten", "[Utkast och publicering](/funktioner/utkast-och-publicering)"],
            ["Ångra en ändring", "Någon råkar radera en text", "[Versionshistorik](/funktioner/versionshistorik)"],
            ["Publicera vid en viss tid", "Kampanjer, julöppettider, nyheter", "[Schemalagd publicering](/funktioner/schemalagd-publicering)"],
            ["Egna listor", "Personal, referensjobb, meny", "[Egna innehållstyper](/funktioner/egna-innehallstyper)"],
            ["Flera språk", "Turister eller internationella kunder", "[Flera språk](/funktioner/flera-sprak)"],
            ["Olika behörigheter", "En medarbetare ska bara skriva nyheter", "[Roller och behörigheter](/funktioner/roller-och-behorigheter)"],
          ],
        },
        {
          type: "p",
          text: "Panelen i sitecms finns på svenska och engelska, supporten på svenska. Det sitecms inte har är en sidbyggare där du flyttar block fritt, e-handel och tillägg som bokningssystem. Behöver du det passar en hemsidebyggare eller WordPress bättre.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad är enklast för en företagare utan teknisk kunskap?",
      a: "En hemsidebyggare är enklast att komma igång med, eftersom allt ligger på ett ställe. Har du redan en skräddarsydd sajt är ett CMS med färdiga fält enklast, eftersom du bara fyller i formulär.",
    },
    {
      q: "Är WordPress bäst för småföretag?",
      a: "Det är det mest använda, men inte automatiskt bäst. Det ger mycket frihet, men kräver att någon sköter uppdateringar och säkerhet. För en liten sajt som sällan ändras kan en enklare lösning vara bättre.",
    },
    {
      q: "Kan jag byta från hemsidebyggare till sitecms?",
      a: `Inte direkt. sitecms kräver en sajt byggd i kod med ${frameworkList()}, så sajten behöver byggas om först. Innehållet kan du flytta över.`,
    },
    {
      q: "Finns det ett svenskt CMS för småföretag?",
      a: "sitecms är ett svenskt CMS för småföretagssajter som en utvecklare har byggt i Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript. Det passar inte alla, och på [fakta-sidan](/fakta) står vad det gör och inte gör.",
    },
  ],
  sources: [
    { title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" },
    { title: "WordPress – License", url: "https://wordpress.org/about/license/" },
  ],
  related: [
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js", note: "För utvecklare." },
    { href: "/for-foretag", label: "sitecms för företag" },
    { href: "/for", label: "sitecms för olika branscher" },
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
    { href: "/priser", label: "Priser" },
  ],
};

export default page;
