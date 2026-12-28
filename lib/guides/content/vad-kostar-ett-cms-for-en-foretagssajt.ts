import type { Guide } from "../types";
import { formatKr, PLANS, TRIAL_DAYS } from "../../billing/plans";
import { PRICE_NOTE } from "../../site-facts";

const [solo, studio, byra] = PLANS;
const perSiteStudio = Math.round(studio.monthly / studio.maxSites);
const perSiteByra = Math.round(byra.monthly / byra.maxSites);

const guide: Guide = {
  slug: "vad-kostar-ett-cms-for-en-foretagssajt",
  audience: "smaforetag",
  title: "Vad kostar ett CMS för en företagssajt?",
  h1: "Vad kostar ett CMS för en företagssajt? Prismodellerna förklarade",
  description:
    "Vad ett CMS kostar för en företagssajt beror på prismodellen: gratis programvara med drift, pris per användare, per sajt eller efter användning. Så räknar du.",
  primaryQuery: "vad kostar ett cms",
  published: "2026-11-30",
  modified: "2026-12-28",
  intro: [
    "Vad ett CMS kostar beror mindre på listpriset och mer på prismodellen. Det finns fyra vanliga: gratis programvara där du betalar drift, pris per användare, pris per sajt och pris efter användning. Räkna därför alltid totalen, inte bara listpriset: abonnemang, drift och tiden det tar att sätta upp och underhålla.",
    "Guiden går igenom modellerna utan att ange konkurrenters priser, eftersom de ändras. Du får i stället länkar till deras prissidor och ett sätt att räkna själv.",
  ],
  summary: [
    "Fyra prismodeller: **gratis programvara + drift**, **per användare**, **per sajt** och **efter användning**.",
    "Räkna **totalkostnaden**: abonnemang, webbhotell, utvecklarens uppsättning och den tid underhåll tar.",
    "För en liten sajt är **antal redaktörer** ofta det som driver priset i per-användare-modeller.",
    "Fråga alltid om priset är **exklusive eller inklusive moms** och om det finns bindningstid.",
  ],
  sections: [
    {
      id: "modellerna",
      heading: "Vilka prismodeller finns?",
      blocks: [
        {
          type: "table",
          caption: "Prismodeller hos vanliga CMS. Belopp ändras, så kontrollera varje leverantörs prissida.",
          head: ["Modell", "Så fungerar den", "Exempel", "Räkna med"],
          rows: [
            [
              "Gratis programvara, du driftar",
              "Ingen licens. Du betalar webbhotell och lägger tid på uppdateringar och säkerhet.",
              "WordPress, Payload och Strapi Community, enligt [WordPress licens](https://wordpress.org/about/license/) och [Strapis prissida](https://strapi.io/pricing-self-hosted)",
              "Webbhotell, eventuella betalda tillägg och din tid.",
            ],
            [
              "Per användare",
              "Du betalar per person som får logga in och redigera.",
              "Sanity räknar per användarplats på betalplanen, enligt [Sanitys prissida](https://www.sanity.io/pricing)",
              "Antal redaktörer gånger priset, plus användning.",
            ],
            [
              "Planer med gränser",
              "Fasta planer med tak på användare, språk eller anrop, och ofta avgift för överskridande.",
              "Storyblok och Contentful, enligt [Storybloks](https://www.storyblok.com/pricing) och [Contentfuls](https://www.contentful.com/pricing/) prissidor",
              "Vilken plan din användning hamnar på, och vad som händer över taket.",
            ],
            [
              "Per sajt",
              "Ett pris för att ha en sajt uppkopplad, oavsett antal redaktörer.",
              "sitecms",
              "Antal sajter. Redaktörer kostar inget extra.",
            ],
          ],
        },
        {
          type: "p",
          text: "Modellerna kan blandas. En hemsidebyggare som Squarespace tar ett abonnemang där hosting, mallar och redigerare ingår i alla planer, enligt [deras prissida](https://www.squarespace.com/pricing), vilket ger ett annat slags kostnad än ett CMS som kopplas till en separat sajt.",
        },
      ],
    },
    {
      id: "total-kostnad",
      heading: "Vad ingår i totalkostnaden?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Abonnemang eller licens** för själva CMS:et.",
            "**Webbhotell eller server**, om du driftar själv.",
            "**Uppsättning:** utvecklarens tid att koppla sajten och deklarera fälten.",
            "**Underhåll:** uppdateringar, säkerhet, backup och att åtgärda fel.",
            "**Tillägg:** extra användare, fler språk eller mer användning.",
            "**Utbildning:** tiden att visa kunden hur panelen fungerar.",
          ],
        },
        {
          type: "p",
          text: "Gratis programvara är sällan gratis i praktiken. Den flyttar kostnaden från en faktura till din tid. Det är rätt val om du har tiden, men räkna in den. Många småföretag är bättre betjänta av ett fast pris som de kan förutse.",
        },
      ],
    },
    {
      id: "exempel-sitecms",
      heading: "Exempel: vad kostar sitecms?",
      blocks: [
        {
          type: "p",
          text: `sitecms har pris per konto efter antal sajter. ${solo.name} kostar ${formatKr(solo.monthly)} i månaden för ${solo.maxSites} sajt, ${studio.name} ${formatKr(studio.monthly)} för ${studio.maxSites} sajter och ${byra.name} ${formatKr(byra.monthly)} för ${byra.maxSites} sajter. ${PRICE_NOTE}`,
        },
        {
          type: "p",
          text: `Delar du ${studio.name} på sajterna blir det ${formatKr(perSiteStudio)} per sajt och månad, och i ${byra.name} ${formatKr(perSiteByra)}, förutsatt att alla platser används. De första ${TRIAL_DAYS} dagarna är gratis och kräver inget kort. Alla funktioner ingår i alla planer, även [utkast, flera språk och egna roller](/funktioner), och redaktörer kostar inget extra. Fler detaljer finns på [prissidan](/priser).`,
        },
        {
          type: "tip",
          title: "Vem betalar?",
          text: "Den som äger kontot betalar. För en enskild kund är det ofta utvecklaren, som lägger kostnaden i sitt abonnemang till kunden.",
        },
      ],
    },
    {
      id: "rakna-sjalv",
      heading: "Hur räknar jag för min sajt?",
      blocks: [
        {
          type: "ol",
          items: [
            "Räkna redaktörer: hur många ska logga in? Det avgör mycket i en per-användare-modell.",
            "Uppskatta trafik och innehållsmängd. Användningsbaserade modeller har tak där det kan bli dyrare.",
            "Fråga om språk. Flera språk kräver ofta en högre plan eller ett annat system.",
            "Fråga vad som händer om du slutar betala: låses panelen, eller försvinner innehållet?",
            "Jämför med vad du betalar i dag för små ändringar. Läs [vad en textändring kostar](/guider/vad-kostar-en-textandring).",
          ],
        },
      ],
    },
    {
      id: "fraga-leverantoren",
      heading: "Vad ska jag fråga om innan jag beställer?",
      blocks: [
        {
          type: "ul",
          items: [
            "Är priset exklusive eller inklusive moms?",
            "Finns det bindningstid, och vad kostar årsbetalning jämfört med månadsbetalning?",
            "Får jag ut mitt innehåll om jag vill byta?",
            "Vad händer med sajten om abonnemanget upphör? Hos sitecms fortsätter en sajt med en enda medlem gratis. Annars låses panelen, men sajten visar sitt innehåll.",
            "Vad kostar en extra användare, ett extra språk eller en extra sajt?",
          ],
        },
        {
          type: "p",
          text: "Läs gärna också [vad ett CMS är](/vad-ar-ett-cms) och [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare) om du fortfarande väljer väg.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad är det billigaste CMS:et?",
      a: "Programvara med öppen källkod kostar ingen licens, men du betalar webbhotell och din tid. Flera tjänster har gratisplaner med tak. Det billigaste för just din sajt beror på antal redaktörer, trafik och hur mycket du kan sköta själv.",
    },
    {
      q: "Är WordPress gratis?",
      a: "Programvaran är gratis och släpps under GPL. Du betalar för webbhotell och eventuella betalda teman och tillägg, och tiden för uppdateringar och säkerhet.",
    },
    {
      q: "Vad kostar sitecms?",
      a: `${solo.name} ${formatKr(solo.monthly)} i månaden för ${solo.maxSites} sajt, ${studio.name} ${formatKr(studio.monthly)} för ${studio.maxSites} sajter och ${byra.name} ${formatKr(byra.monthly)} för ${byra.maxSites} sajter, ingen moms tillkommer. ${TRIAL_DAYS} dagar är gratis utan kort.`,
    },
    {
      q: "Måste jag betala per användare?",
      a: "Inte alltid. Vissa tjänster räknar per användare, andra per sajt eller efter användning. sitecms räknar per sajt, och antalet redaktörer är obegränsat.",
    },
    {
      q: "Kostar det extra att byta CMS senare?",
      a: "Ja, främst utvecklarens tid att bygga om kopplingen på sajten. Innehållet går oftast att flytta. Fråga därför om du får ut ditt innehåll innan du väljer.",
    },
  ],
  sources: [
    { title: "WordPress – License", url: "https://wordpress.org/about/license/" },
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Storyblok – Pricing", url: "https://www.storyblok.com/pricing" },
    { title: "Contentful – Pricing", url: "https://www.contentful.com/pricing/" },
    { title: "Strapi – Pricing (self-hosted)", url: "https://strapi.io/pricing-self-hosted" },
    { title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" },
  ],
  related: ["vad-kostar-en-textandring", "andra-hemsida-byggd-i-nextjs", "headless-cms-for-smaforetag"],
  seeAlso: [
    { href: "/priser", label: "Priser för sitecms" },
    { href: "/jamfor", label: "Jämförelser mellan CMS" },
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
  ],
  cta: "kund",
};

export default guide;
