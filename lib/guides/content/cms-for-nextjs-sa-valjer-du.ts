import type { Guide } from "../types";
import { formatKr, PLANS, TRIAL_DAYS } from "../../billing/plans";
import { LIMITS } from "../../site-facts";

const solo = PLANS[0];

const guide: Guide = {
  slug: "cms-for-nextjs-sa-valjer-du",
  audience: "utvecklare",
  title: "CMS för Next.js: så väljer du",
  h1: "Vilket CMS ska jag välja till en Next.js-sajt? Fem frågor som avgör",
  description:
    "Så väljer du CMS till en Next.js-sajt: fem frågor om språk, drift, redigering, förhandsvisning och pris, och vilken typ av CMS som passar svaren.",
  primaryQuery: "cms för next.js",
  published: "2026-11-30",
  modified: "2026-12-01",
  intro: [
    "Välj CMS efter fem saker: om sajten ska ha flera språk, om du vill drifta det själv, hur mycket redaktören ska få ändra, om redaktören behöver se ändringen i sajten medan hen skriver och vad det får kosta per sajt. Svaren pekar nästan alltid ut en typ av CMS, och först därefter är det värt att jämföra namn.",
    "Guiden går igenom frågorna i den ordningen, visar vilka typer som finns och vad som skiljer dem åt när sajten är byggd med Next.js App Router.",
  ],
  summary: [
    "Behöver innehållet **referenser mellan typer** eller fri modellering? Då behöver du ett flexibelt headless CMS som Sanity, Payload, Contentful eller Storyblok.",
    "Flera språk, utkast och egna innehållstyper finns i dag även i enklare CMS. Kontrollera gränserna, till exempel antal språk och om routingen ingår.",
    "Vill du **slippa drifta** något? Välj en tjänst. Vill du **äga allt**? Välj öppen källkod som Payload eller Strapi.",
    "Ska kunden bara ändra texter, bilder och priser på en liten sajt räcker ett enkelt CMS med fasta fält.",
    "Jämför **totalpriset** per sajt, inte bara listpriset: användare, användning och din egen tid.",
  ],
  sections: [
    {
      id: "fem-fragor",
      heading: "Vilka fem frågor avgör valet?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Ska sajten ha flera språk?** Det är den fråga som oftast sorterar bort alternativ. Sanity, Payload, Strapi, Contentful och Storyblok har stöd för flera språk. Enklare CMS har det ibland, men med gränser: fråga hur många språk som ingår, om bilder och val kan skilja sig per språk och vem som bygger routing och hreflang.",
            "**Vill du drifta CMS:et själv?** Öppen källkod som Payload och Strapi Community kostar ingen licens, men du ansvarar för server, databas, uppdateringar och backup. Tjänster tar hand om det åt dig mot en avgift.",
            "**Hur mycket ska redaktören få ändra?** Fasta fält ger trygghet: redaktören kan inte ha sönder layouten. Fria block ger frihet men också fler sätt att göra fel.",
            "**Behöver redaktören se ändringen i sajten medan hen skriver?** Då är live preview viktigt. Det finns i flera system, men uppsättningen varierar från ett par rader till en egen integration.",
            "**Vad får det kosta per sajt och per år?** Räkna med licens eller abonnemang, drift och din egen tid för uppsättning och underhåll.",
          ],
        },
      ],
    },
    {
      id: "typer",
      heading: "Vilka typer av CMS finns för Next.js?",
      blocks: [
        {
          type: "table",
          caption: "Fyra sätt att ge kunden en redigeringspanel till en Next.js-sajt. Uppgifterna bygger på leverantörernas egna sidor, kontrollerade 30 november 2026.",
          head: ["Typ", "Exempel", "Vem driftar", "Passar när"],
          rows: [
            [
              "Headless-tjänst med fri modellering",
              "[Sanity](/jamfor/sanity), [Contentful](/jamfor/contentful), [Storyblok](/jamfor/storyblok)",
              "Leverantören",
              "Du vill modellera fritt, behöver flera språk eller visuell redigering, och är beredd att sätta upp det.",
            ],
            [
              "Öppen källkod som du driftar",
              "[Payload](/jamfor/payload), [Strapi](/jamfor/strapi)",
              "Du",
              "Du vill äga stacken och har någon som sköter driften.",
            ],
            [
              "Komplett sajtsystem som innehållskälla",
              "[WordPress](/jamfor/wordpress)",
              "Du, på ett webbhotell",
              "Redaktionen redan kan WordPress och du vill behålla det.",
            ],
            [
              "Enkelt CMS med fasta fält",
              "sitecms",
              "Leverantören",
              "Sajten är liten eller medelstor och kunden ska ändra texter, bilder, nyheter, priser och enkla listor, utan referenser mellan typer.",
            ],
          ],
        },
        {
          type: "p",
          text: "Alla typer kan fungera med Next.js. Skillnaden ligger i hur mycket du bygger själv, och i vad som händer om en uppgradering av Next.js eller av CMS:et inte passar ihop. Payload kräver till exempel vissa Next.js-versioner enligt sin installationsguide, medan ett CMS som körs som tjänst och nås via API inte binder dig på samma sätt.",
        },
      ],
    },
    {
      id: "nextjs-specifikt",
      heading: "Vad är specifikt för Next.js?",
      blocks: [
        {
          type: "p",
          text: "Med App Router renderas sidor ofta statiskt och cachas. Ett CMS måste därför kunna tala om för sajten när innehållet har ändrats, vanligtvis med en webhook som anropar en route som tömmer cachen med `revalidateTag` eller `revalidatePath`. Kontrollera att CMS:et har webhooks, och att någon har skrivit den delen åt dig. Annars blir det ditt jobb.",
        },
        {
          type: "p",
          text: "Förhandsvisning bygger på draft mode. Sanity, Contentful och Payload dokumenterar live preview, och Storyblok har en visuell editor som laddar sajten i en iframe. Kolla hur många steg det krävs i just den guiden. Att live preview finns betyder inte att det är gjort på tio minuter.",
        },
        {
          type: "tip",
          title: "Läs nästa Next.js-versions krav först",
          text: "Om CMS:et körs inuti din app, som Payload, bestämmer det också vilka Next.js-versioner du kan använda. Ser du fram emot en större uppgradering är det värt att kolla innan du väljer.",
        },
      ],
    },
    {
      id: "rekommendation",
      heading: "Vad passar i vilken situation?",
      blocks: [
        {
          type: "ul",
          items: [
            `**Liten företagssajt, kunden ändrar text och priser:** ett enkelt CMS med fasta fält. sitecms är ett svenskt alternativ för det, med [utkast](/funktioner/utkast-och-publicering), [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak) och [egna innehållstyper](/funktioner/egna-innehallstyper) men utan relationer mellan dem. Ett enklare upplägg med JSON-filer kan räcka om kunden aldrig loggar in.`,
            "**Referenser mellan innehållstyper eller fri modellering:** Sanity, Payload, Strapi, Contentful eller Storyblok.",
            "**Redaktörer som bygger sidor visuellt:** Storyblok eller Sanity med visuell redigering.",
            "**CMS och sajt i samma repo, full kontroll:** Payload.",
            "**Stor organisation med flera team:** Contentful eller Sanity.",
          ],
        },
        {
          type: "p",
          text: `Behöver du kunna sälja in det till kunden är priset en avgörande detalj. sitecms kostar från ${formatKr(solo.monthly)} i månaden per sajt, utan moms ovanpå, och ${TRIAL_DAYS} dagar är gratis utan kort. Det finns [jämförelser](/jamfor) med varje alternativ ovan, en [översikt över CMS för Next.js](/basta-cms-for-nextjs), och [priser](/priser) om du vill räkna på det.`,
        },
      ],
    },
    {
      id: "innan-du-bestammer-dig",
      heading: "Vad ska du testa innan du bestämmer dig?",
      blocks: [
        {
          type: "ol",
          items: [
            "Koppla en testsajt och mät hur lång tid det tar tills en ändring syns.",
            "Be en icke-teknisk person ändra en text, byta en bild och skriva en nyhet utan hjälp.",
            "Kontrollera hur ändringar ångras och vem som ändrat vad.",
            "Räkna ut kostnaden för tre kunder och fem användare, inte för en.",
            "Läs hur CMS:et hanterar API-nycklar och roller så att kunden inte kan ändra struktur.",
          ],
        },
        {
          type: "p",
          text: "Ett test på en timme visar mer än ett par dagar av läsande. Se även [låt kunden redigera en Next.js-sajt](/guider/lat-kunden-redigera-nextjs) för ett konkret exempel med kod.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilket är det enklaste CMS:et för Next.js?",
      a: "Det enklaste för redaktören är ett CMS med fasta fält och få val. Det enklaste för utvecklaren är ett som körs som tjänst, så att du slipper drifta det. Vilket som är enklast totalt beror på sajtens storlek.",
    },
    {
      q: "Behöver jag ett headless CMS till Next.js?",
      a: "Bara om någon annan än du ska ändra innehållet, eller om innehållet ofta ändras. Ändras sajten sällan kan texterna ligga i koden eller i markdown-filer i repot.",
    },
    {
      q: "Är Payload bättre än Sanity?",
      a: "De är olika. Payload körs i din egen app med din databas, och Sanity är en tjänst med en studio du bygger i kod. Det ena är inte bättre, men Payload ger mer kontroll och mer driftansvar. Se [jämförelsen av Payload](/jamfor/payload).",
    },
    {
      q: "Finns det ett svenskt CMS för Next.js?",
      a: "sitecms är ett svenskt headless CMS med ett eget paket för Next.js och paket för Astro, Nuxt och SvelteKit. Det är en ung produkt med en utvecklare bakom, och har inga relationer mellan innehållstyper och inget GraphQL. Läs [vad det inte gör](/for-utvecklare#begransningar).",
    },
    {
      q: "Hur lång tid tar det att koppla ett CMS till Next.js?",
      a: "Det varierar. Ett CMS med färdigt paket och kommando kan kopplas på ungefär tio minuter, medan ett som ska modelleras fritt med live preview kan ta dagar. Fråga efter tid för just din sajt och testa innan du lovar kunden något.",
    },
  ],
  sources: [
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
    { title: "Sanity – Visual Editing with Next.js App Router", url: "https://www.sanity.io/docs/nextjs/visual-editing-with-next-js-app-router" },
    { title: "Contentful – Live updates", url: "https://www.contentful.com/developers/docs/tutorials/preview/live-updates" },
    { title: "Storyblok – Visual Editor", url: "https://www.storyblok.com/docs/concepts/visual-editor" },
    { title: "Strapi – Pricing (self-hosted)", url: "https://strapi.io/pricing-self-hosted" },
    { title: "Next.js – revalidateTag", url: "https://nextjs.org/docs/app/api-reference/functions/revalidateTag" },
  ],
  related: ["lat-kunden-redigera-nextjs", "overlamna-hemsida-till-kund", "headless-cms-for-smaforetag"],
  seeAlso: [
    { href: "/jamfor", label: "sitecms jämfört med andra CMS" },
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js: översikt" },
    { href: "/priser", label: "Priser för sitecms" },
  ],
  cta: "utvecklare",
};

export default guide;
