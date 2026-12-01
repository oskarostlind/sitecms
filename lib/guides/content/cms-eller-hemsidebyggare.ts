import type { Guide } from "../types";
import { TRIAL_PHRASE } from "../../site-facts";

const guide: Guide = {
  slug: "cms-eller-hemsidebyggare",
  audience: "smaforetag",
  title: "CMS eller hemsidebyggare: vad passar?",
  h1: "CMS eller hemsidebyggare: vad passar ett litet företag?",
  description:
    "Hemsidebyggare, WordPress eller ett CMS till en skräddarsydd sajt? Så väljer ett litet företag, med en jämförelsetabell och frågor att ställa först.",
  primaryQuery: "cms eller hemsidebyggare",
  published: "2026-11-30",
  modified: "2026-12-01",
  intro: [
    "En hemsidebyggare passar när du vill göra sajten själv och mallarna räcker. Ett CMS passar när sajten byggs av en utvecklare och du ändå ska kunna ändra innehållet. WordPress ligger mitt emellan: ett komplett system som du själv driftar.",
    "Valet handlar om tre saker: vem som bygger sajten, hur mycket du vill kunna ändra och vem som ska sköta tekniken efteråt.",
  ],
  summary: [
    "**Hemsidebyggare** (Squarespace, Wix): du bygger själv, allt ingår, men du håller dig till deras mallar.",
    "**WordPress:** gratis programvara med många tillägg, men du ansvarar för drift och uppdateringar.",
    "**CMS till skräddarsydd sajt:** utvecklaren bygger, du ändrar innehållet i en panel.",
    "Har du redan en sajt, börja med att ta reda på **hur den är byggd**.",
  ],
  sections: [
    {
      id: "tabell",
      heading: "Hur skiljer de sig åt?",
      blocks: [
        {
          type: "table",
          caption: "Tre sätt att kunna ändra en hemsida själv",
          head: ["", "Hemsidebyggare", "WordPress", "CMS till skräddarsydd sajt"],
          rows: [
            ["Vem bygger sajten", "Du, i byggaren", "Du eller en byrå, med tema och tillägg", "En utvecklare"],
            ["Vem driftar", "Leverantören", "Du, på ett webbhotell", "Utvecklaren, och CMS:et driftas oftast av leverantören"],
            ["Design", "Mallar", "Teman, anpassningsbara", "Helt egen"],
            ["Redigering", "Direkt i byggaren", "I WordPress-panelen", "I CMS-panelen, i färdiga fält"],
            ["Passar när", "Du vill göra det själv och snabbt", "Du vill ha många tillägg och kan underhålla", "Sajten är skräddarsydd"],
          ],
        },
        {
          type: "p",
          text: "Squarespace uppger på sin prissida att hosting, mallar och en dra-och-släpp-redigerare ingår i alla planer. WordPress är gratis programvara under GPL, och körs på ett webbhotell med bland annat PHP och en databas, enligt [WordPress krav](https://wordpress.org/about/requirements/). Ett CMS till en skräddarsydd sajt, som sitecms, löser bara redigeringsdelen.",
        },
      ],
    },
    {
      id: "valj-hemsidebyggare",
      heading: "När är en hemsidebyggare rätt?",
      blocks: [
        {
          type: "ul",
          items: [
            "Du vill göra sajten själv och ha den live snabbt.",
            "Du har inga särskilda funktioner som mallarna saknar.",
            "Du vill ha en leverantör som sköter hosting, säkerhet och uppdateringar.",
            "Du accepterar att sajten ser ut som en variant av en mall.",
          ],
        },
        {
          type: "p",
          text: "Exempel: en frisör som vill ha en snygg sajt med bokningslänk och några bilder, och som själv uppdaterar priser och öppettider.",
        },
      ],
    },
    {
      id: "valj-cms",
      heading: "När är ett CMS till en skräddarsydd sajt rätt?",
      blocks: [
        {
          type: "ul",
          items: [
            "Sajten byggs av en byrå eller frilansare med en helt egen design.",
            "Du vill ha särskilda funktioner, till exempel en offertförfrågan som går in i ditt system.",
            "Du vill kunna ändra texter, bilder och priser utan att betala för varje ändring.",
          ],
        },
        {
          type: "p",
          text: `Exempel: en byggfirma med en sajt i Next.js som ska kunna ändra tjänstelistan och lägga upp referensjobb själv. sitecms är ett svenskt CMS för sådana sajter, med paket för Next.js, Astro, Nuxt, SvelteKit och ren JavaScript. ${TRIAL_PHRASE}, och [priserna finns här](/priser). Det passar bara sajter som en utvecklare har byggt i kod, så fråga din utvecklare först. Vad det kan och inte kan står på [funktionssidan](/funktioner).`,
        },
      ],
    },
    {
      id: "har-du-redan-en-sajt",
      heading: "Vad gör jag om jag redan har en sajt?",
      blocks: [
        {
          type: "p",
          text: "Ta reda på hur den är byggd, innan du väljer något. Är den i Wix, Squarespace eller WordPress redigerar du den redan i det systemets egen panel. Är den byggd från grunden finns ofta ingen inloggning, och ett CMS kan kopplas in. Läs [ändra en hemsida byggd i Next.js](/guider/andra-hemsida-byggd-i-nextjs).",
        },
        {
          type: "tip",
          title: "Fråga om flytt",
          text: "Fråga leverantören hur du får ut ditt innehåll om du vill byta. Det är en bra fråga oavsett system.",
        },
      ],
    },
    {
      id: "fragor-att-stalla",
      heading: "Vilka frågor ska jag ställa innan jag väljer?",
      blocks: [
        {
          type: "ol",
          items: [
            "Vem ska bygga sajten, jag eller en utvecklare?",
            "Hur ofta ändras innehållet, och av hur många?",
            "Behöver sajten funktioner som en mall inte har?",
            "Vem sköter uppdateringar och säkerhet?",
            "Vad kostar det totalt det första året, inklusive allt?",
          ],
        },
        {
          type: "p",
          text: "Läs mer om kostnaderna i [vad kostar ett CMS för en företagssajt](/guider/vad-kostar-ett-cms-for-en-foretagssajt), och om begreppen i [vad är ett CMS](/vad-ar-ett-cms).",
        },
      ],
    },
    {
      id: "kostnad-och-underhall",
      heading: "Hur skiljer sig kostnad och underhåll?",
      blocks: [
        {
          type: "p",
          text: "De tre vägarna har olika sorters kostnad. En hemsidebyggare tar ett löpande abonnemang där det mesta ingår. WordPress har ingen licenskostnad, men du betalar för webbhotell och för din egen eller en byrås tid till uppdateringar och säkerhet. Ett CMS till en skräddarsydd sajt har ett abonnemang för CMS:et och en engångskostnad för utvecklarens arbete med sajten.",
        },
        {
          type: "p",
          text: "Jämför därför inte månadsavgifterna rakt av. Räkna ut vad det kostar det första året när allt är med, och fråga vad som tillkommer när du vill ha något extra, som en ny funktion eller ett nytt språk. Priserna ändras, så kontrollera alltid leverantörens egen prissida.",
        },
        {
          type: "tip",
          title: "Vanligt misstag",
          text: "Att välja efter vad som är billigast i månaden, och sedan upptäcka att varje ändring ändå går via en utvecklare. Fråga först hur ofta du själv kommer att ändra något.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är en hemsidebyggare ett CMS?",
      a: "I praktiken ja, eftersom du redigerar innehåll i den. Skillnaden är att byggaren även levererar mallarna och hostingen, medan ett CMS ofta bara hanterar innehållet.",
    },
    {
      q: "Vad är enklast för ett litet företag?",
      a: "En hemsidebyggare är enklast att komma igång med, om mallarna räcker. Har du en skräddarsydd sajt är ett CMS med färdiga fält enklast.",
    },
    {
      q: "Är WordPress bättre än Wix?",
      a: "De är olika. WordPress ger mer frihet och många tillägg, men kräver underhåll. En hemsidebyggare tar hand om det åt dig, men du håller dig till deras mallar.",
    },
    {
      q: "Kan jag byta från hemsidebyggare till CMS?",
      a: "Ja, men det innebär oftast att sajten byggs om, eftersom designen hör ihop med byggarens mallar. Innehållet kan flyttas över.",
    },
  ],
  sources: [
    { title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" },
    { title: "WordPress – License", url: "https://wordpress.org/about/license/" },
    { title: "WordPress – Requirements", url: "https://wordpress.org/about/requirements/" },
  ],
  related: ["andra-hemsida-byggd-i-nextjs", "vad-kostar-en-textandring", "vad-ar-ett-headless-cms"],
  seeAlso: [
    { href: "/basta-cms-for-smaforetag", label: "Bästa CMS för småföretag" },
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
    { href: "/ordlista", label: "Ordlista" },
  ],
  cta: "kund",
};

export default guide;
