import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { AFTER_TRIAL, FRAMEWORKS, frameworkList, INIT_CMD, LIMITS, NEXT_MIN_VERSION, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const [, studio, byra] = PLANS;

const page: ContentPage = {
  slug: "for-utvecklare",
  title: "sitecms för utvecklare och byråer",
  h1: "Hur kopplar jag en kundsajt till sitecms?",
  description:
    "Koppla en sajt i Next.js, Astro, Nuxt eller SvelteKit till sitecms med ett kommando och en miljövariabel. Typad klient, live preview, pris och begränsningar.",
  eyebrow: "Jag bygger sajter åt kunder",
  answer: `Kör ramverkets kommando i projektet, till exempel \`${INIT_CMD}\` eller \`npx sitecms-astro init\`, och lägg in miljövariabeln CMS_API_KEY. Då skapas routes och en config-fil där du deklarerar fälten. Kunden bjuds in som redaktör, ändrar innehållet och sparar eller publicerar, och sajten hämtar det nya utan ny deploy. Det finns paket för ${frameworkList()}.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "koppla",
      heading: "Hur ser kopplingen ut?",
      blocks: [
        {
          type: "p",
          text: "Skapa en sajt i panelen, kopiera API-nyckeln (visas en gång) och kör ramverkets kommando i projektets rot. Det sparar nyckeln i `.env.local` (Nuxt: `.env`), installerar paketet, lägger till routes för uppdatering, förhandsgranskning och statistik, skapar `sitecms.config.ts` och lägger till schema-sync före varje build.",
        },
        {
          type: "table",
          caption: "Ett paket per ramverk",
          head: ["Ramverk", "Kommando", "Krav"],
          rows: FRAMEWORKS.map((f) => [f.name, `\`${f.init} <api-nyckel>\``, f.requires]),
        },
        { type: "p", text: "Sedan deklarerar du fälten och läser dem på serversidan. Så här ser det ut i Next.js:" },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts",
          code: `import { defineConfig } from "sitecms-next";

export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
        { key: "hero.image", type: "image", label: "Hero-bild" },
      ],
    },
  ],
});`,
        },
        {
          type: "code",
          lang: "tsx",
          filename: "app/page.tsx",
          code: `import { getContent, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  return <h1>{text(content, "home", "hero.title", "Välkommen")}</h1>;
}`,
        },
        {
          type: "p",
          text: "Samma sak i de andra ramverken står i [Astro](/docs/lagga-till-cms-i-astro), [Nuxt](/docs/lagga-till-cms-i-nuxt), [SvelteKit](/docs/lagga-till-cms-i-sveltekit) och [ren JavaScript](/docs/lagga-till-cms-med-javascript). Allt finns i [dokumentationen](/docs), inklusive API-referens, webhook-signatur och en färdig prompt till AI-assistenter.",
        },
      ],
    },
    {
      id: "vad-ingar",
      heading: "Vad får kunden och vad får du?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Redaktören:** fält per sida, inlägg, tjänster med priser, SEO per sida, mediabibliotek och aktivitetslogg.",
            `**Utkast, schemaläggning och historik:** med [utkastläge](/funktioner/utkast-och-publicering) går ändringar live när någon publicerar, eller vid en [schemalagd tid](/funktioner/schemalagd-publicering). Varje publicering sparas i [versionshistoriken](/funktioner/versionshistorik) (de ${LIMITS.revisionCount} senaste och allt från ${LIMITS.revisionDays} dagar).`,
            `**Egna innehållstyper:** deklarera [samlingar](/funktioner/egna-innehallstyper) som medarbetare eller referenser i \`sitecms.config\`, upp till ${LIMITS.collections} per sajt med ${LIMITS.fields} fält var. Hämta dem med \`getEntries\` och \`getEntry\`.`,
            `**Flera språk:** upp till ${LIMITS.locales} per sajt, hämtade med \`locale\` och reserv på standardspråket. Se [flera språk](/funktioner/flera-sprak).`,
            `**Roller:** ägare, redaktör och upp till ${LIMITS.roles} [egna roller](/funktioner/roller-och-behorigheter) per sajt, till exempel en skribent som sparar utkast och begär publicering.`,
            "**Live-förhandsgranskning:** den riktiga sajten visas bredvid fälten och uppdateras medan kunden skriver. Du markerar element med `editable()`.",
            "**Offertförfrågningar** med bilagor och **cookiefri trafikmätning**, båda via paketet.",
            "**Du:** typad klient, signerad webhook som tömmer cachen (eller anropar en deploy hook för statiska byggen), CLI för schema-sync och ett REST-API.",
          ],
        },
        {
          type: "p",
          text: "Paketen är MIT-licensierade och bygger på kärnpaketet `sitecms-js`, som inte har några beroenden. Själva tjänsten körs av oss och går inte att installera på egen server.",
        },
      ],
    },
    {
      id: "pris",
      heading: "Vad kostar det för en byrå eller frilansare?",
      blocks: [
        {
          type: "p",
          text: `Provperioden är ${TRIAL_DAYS} dagar gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter. Därefter: ${planSummary()}. Ingen moms tillkommer och årsbetalning kostar tio månader. Alla funktioner ingår i alla planer, och redaktörer kostar inget extra.`,
        },
        {
          type: "p",
          text: `Den som äger kontot betalar. Räknar du med ett abonnemang per sajt kan du lägga kostnaden på kunden. ${studio.name} och ${byra.name} är byggda för dig som driver flera sajter. Behöver du fler än ${byra.maxSites} sajter, mejla oss. Se [priserna](/priser). ${AFTER_TRIAL}`,
        },
      ],
    },
    {
      id: "begransningar",
      heading: "Vad gör sitecms inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "Ingen dra-och-släpp-sidbyggare. Redaktören fyller i fält, utvecklaren äger layouten.",
            "Inga relationer mellan innehållstyper och inget GraphQL-API. Behöver innehållsmodellen referenser mellan typer passar ett mer flexibelt system bättre.",
            "Routing, språkväljare och hreflang för flera språk bygger du själv på kundsajten. Etiketterna i valfält översätts inte.",
            "Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten. Sidor kan.",
            "Panelen och supporten är på svenska, och tjänsten går inte att köra på egen server.",
            "En ung produkt med en utvecklare bakom. Det finns inga stora kundcase eller certifieringar att luta sig mot.",
          ],
        },
        {
          type: "p",
          text: "Vi har jämfört oss ärligt med [WordPress, Sanity, Strapi, Payload, Contentful och Storyblok](/jamfor).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilka ramverk och versioner stöds?",
      a: `sitecms-next kräver Next.js ${NEXT_MIN_VERSION} eller senare med App Router, sitecms-astro Astro 5 eller senare, sitecms-nuxt Nuxt 4 och sitecms-sveltekit SvelteKit 2 med Svelte 5. Övriga miljöer använder kärnpaketet sitecms-js eller REST-API:t. Se [ramverk](/funktioner/ramverk).`,
    },
    {
      q: "Vilka miljövariabler behövs?",
      a: "Bara en: CMS_API_KEY. Den ska finnas i `.env.local` (Nuxt: `.env`) och hos webbhotellet. Nyckeln avgör vilken sajt innehållet hämtas från och verifierar webhooken.",
    },
    {
      q: "Hur uppdateras sajten när kunden sparar eller publicerar?",
      a: "sitecms skickar en signerad webhook till sajtens revalidate-route när kunden sparar, eller publicerar om sajten har utkastläge. I Next.js tömmer routen cache-taggen `sitecms`, och nästa besökare får det nya innehållet utan ny deploy. En statisk sajt byggs om via en deploy hook.",
    },
    {
      q: "Kan en kund ha en egen inloggning utan att bli ägare?",
      a: "Ja. Kunden bjuds in som redaktör och kan ändra innehåll men inte struktur, integration eller medlemmar. Du kan också ge kunden en egen roll med färre behörigheter. Medlemmar kostar inget.",
    },
    {
      q: "Vem betalar, jag eller kunden?",
      a: "Kontoägaren betalar. Du kan fakturera kunden vidare, eller låta kunden äga kontot och bjuda in dig. Se [priser](/priser).",
    },
  ],
  related: [
    { href: "/guider/lat-kunden-redigera-nextjs", label: "Låt kunden redigera en Next.js-sajt", note: "Alternativen jämförda." },
    { href: "/guider/overlamna-hemsida-till-kund", label: "Överlämna en hemsida till kund", note: "Checklista." },
    { href: "/jamfor", label: "Jämförelser", note: "sitecms mot andra CMS och hemsidebyggare." },
    { href: "/docs", label: "Dokumentation", note: "Allt om integrationen och API:t." },
    { href: "/for-byraer", label: "För byråer", note: "En plan för flera kundsajter." },
    { href: "/funktioner", label: "Alla funktioner", note: "Utkast, historik, språk, samlingar och roller." },
    { href: "/funktioner/ramverk", label: "Ramverk", note: "Paketen och vad som fungerar var." },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägg till ett CMS i en befintlig sajt" },
    { href: "/byta/wordpress-till-nextjs", label: "Byta från WordPress till Next.js" },
  ],
  cta: {
    title: "Prova på en kunds sajt",
    text: `${TRIAL_PHRASE}. Du kan koppla upp till ${TRIAL_MAX_SITES} sajter under provperioden.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
