import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "wordpress",
  name: "WordPress",
  title: "sitecms eller WordPress",
  h1: "sitecms eller WordPress: vad passar en företagssajt?",
  description:
    "Ärlig jämförelse mellan WordPress och sitecms: pris, drift, redigering, Next.js och flera språk. Vi säger när WordPress är det bättre valet.",
  published: "2026-11-30",
  modified: "2026-12-01",
  reviewed: "2026-12-01",
  answer:
    "Välj WordPress om du vill ha ett färdigt system med sidbyggare, tillägg och eget webbhotell, eller om allt ska köras på din egen server. Välj sitecms om sajten redan är byggd i kod (Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript) och kunden bara ska ändra texter, bilder, nyheter och priser utan att kunna ändra layouten. De löser olika problem: WordPress är en hel sajtplattform, sitecms är bara redigeringsdelen.",
  summary:
    "Öppen programvara under GPL som körs på eget webbhotell, med blockeditor, teman och plugins. Kan även användas som innehållskälla till en separat sajt via REST-API:t.",
  pricingModel:
    "Programvaran är fri. Kostnaden är webbhotell, eventuella betalda teman och plugins samt tiden för uppdateringar och säkerhet.",
  bestFor: "Den som vill ha en komplett sajtplattform med många färdiga tillägg, på sitt eget webbhotell.",
  officialUrl: "https://wordpress.org/",
  pricingUrl: null,
  rows: [
    {
      aspect: "Vad det är",
      them: "Sajtplattform och CMS i ett. Programvaran släpps under GPLv2 eller senare.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Programvaran är gratis. Du betalar för webbhotell och det du köper till (teman, plugins, support).",
      us: US.pricing,
    },
    {
      aspect: "Drift och underhåll",
      them: "Du driftar själv på ett webbhotell med PHP, MariaDB eller MySQL och HTTPS. WordPress rekommenderar i dag PHP 8.3 eller senare. Uppdateringar och säkerhet är ditt ansvar.",
      us: US.ops,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Blockeditor där sidor byggs av block, plus ett stort utbud av teman och plugins.",
      us: US.edit,
    },
    {
      aspect: "Utkast och versionshistorik",
      them: "Ingår i kärnan: varje sparat utkast och varje publicerad uppdatering sparas som en revision som går att jämföra och återställa. Hur många som sparas styrs av inställningen WP_POST_REVISIONS, och som standard sparas alla.",
      us: `${US.drafts} ${US.history}`,
    },
    {
      aspect: "Next.js",
      them: "WordPress kan användas som innehållskälla via REST-API:t, men då bygger du själv frontenden och hanterar förhandsvisning och cache.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Ingår inte i kärnan. Det löses med plugins eller med en installation per språk.",
      us: US.i18n,
    },
    {
      aspect: "Flexibilitet",
      them: "Mycket hög. Egna innehållstyper, enorma plugin-utbud, men fler delar som kan krångla.",
      us: US.model,
    },
  ],
  chooseThem: [
    "Du bygger en ny sajt från grunden och vill ha tema, sidbyggare och funktioner färdiga.",
    "Du behöver ett stort ekosystem av plugins, till exempel för bokning eller butik.",
    "Du vill äga och köra allt själv, på ditt eget webbhotell.",
    "Redaktören ska kunna bygga om sidors uppbyggnad och inte bara fylla i fält.",
  ],
  chooseUs: [
    "Sajten är redan byggd i kod, till exempel i Next.js eller Astro, och du vill behålla den.",
    "Kunden ska ändra texter, bilder, nyheter och priser, men aldrig layouten.",
    "Du vill slippa drifta ett CMS och hålla plugins och PHP uppdaterade åt varje kund.",
    "Du vill ha ett fast, förutsägbart pris per sajt utan extra kostnader för användare.",
  ],
  sections: [
    {
      id: "skillnaden",
      heading: "Vad är egentligen skillnaden?",
      blocks: [
        {
          type: "p",
          text: "WordPress är både systemet där innehållet bor och systemet som visar sajten. sitecms gör bara det första. Din sajt är en vanlig app i Next.js, Astro, Nuxt eller SvelteKit som hämtar texter, bilder och inlägg från sitecms och visar dem i din egen design.",
        },
        {
          type: "p",
          text: "Det betyder att WordPress ger dig mer färdigt, och sitecms ger dig färre delar att underhålla. Har du en Next.js-sajt och väljer WordPress som innehållskälla får du båda systemen att driftsätta. Det kan vara rätt om du redan kan WordPress väl, men det är mer arbete än ett CMS som bara är en tjänst.",
        },
      ],
    },
    {
      id: "wordpress-som-headless",
      heading: "Går det att använda WordPress med Next.js?",
      blocks: [
        {
          type: "p",
          text: "Ja. WordPress har ett REST-API som lämnar ut inlägg, sidor och andra inbyggda innehållstyper som JSON, och det är gjort för att man ska kunna visa innehållet i en helt separat applikation. Egna innehållstyper och metadata exponeras inte automatiskt utan kräver konfiguration. Förhandsvisning av utkast, cache-tömning och bildhantering får du bygga själv.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är sitecms ett alternativ till WordPress?",
      a: "Bara för en viss sorts sajt. sitecms ersätter inte WordPress som helhet, eftersom det inte bygger eller visar sajten. Det ersätter redigeringsdelen för sajter som redan är byggda i kod, med Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.",
    },
    {
      q: "Är WordPress gratis?",
      a: "Programvaran är gratis och släpps under GPLv2 eller senare. Du betalar för webbhotell och för betalda teman och plugins, och din tid går åt till uppdateringar och säkerhet.",
    },
    {
      q: "Kan jag byta från WordPress till sitecms?",
      a: "Inte direkt. sitecms är inte ett sajtsystem, så sajten måste byggas om i kod först, till exempel i Next.js eller Astro. Innehållet kan du flytta över genom att deklarera fälten och lägga in texterna i panelen.",
    },
    {
      q: "Vilket är enklast för en kund som inte är tekniskt kunnig?",
      a: "Det beror på hur sajten är byggd. I sitecms ser kunden bara de fält utvecklaren har släppt fram, vilket gör det svårt att ha sönder något. I WordPress har kunden mer frihet och därmed mer att hålla ordning på.",
    },
    {
      q: "Har sitecms utkast och versionshistorik som WordPress?",
      a: `Ja. Med [utkastläge](/funktioner/utkast-och-publicering) sparas ändringar som utkast tills någon publicerar dem, och varje ändring som går live sparas som en [version](/funktioner/versionshistorik) som går att jämföra och återställa. sitecms sparar de ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna. WordPress sparar som standard alla revisioner.`,
    },
  ],
  sources: [
    { title: "WordPress – License", url: "https://wordpress.org/about/license/" },
    { title: "WordPress – Requirements", url: "https://wordpress.org/about/requirements/" },
    { title: "WordPress REST API Handbook", url: "https://developer.wordpress.org/rest-api/" },
    { title: "WordPress – Revisions", url: "https://wordpress.org/documentation/article/revisions/" },
    { title: "WordPress – Multilingual WordPress", url: "https://developer.wordpress.org/advanced-administration/multilingual/" },
  ],
};

export default entry;
