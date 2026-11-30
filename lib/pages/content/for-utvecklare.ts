import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { AFTER_TRIAL, INIT_CMD, NEXT_MIN_VERSION, planSummary, TRIAL_PHRASE } from "../../site-facts";
import { US_LIMITS } from "../../compare/us";
import type { ContentPage } from "../types";

const [, studio, byra] = PLANS;

const page: ContentPage = {
  slug: "for-utvecklare",
  title: "sitecms för utvecklare och byråer",
  h1: "Hur kopplar jag en Next.js-sajt till sitecms?",
  description:
    "Koppla en Next.js-sajt till sitecms med ett kommando och en miljövariabel. Config-fil, typad klient, revalidering, live preview, pris per sajt och begränsningar.",
  eyebrow: "Jag bygger sajter åt kunder",
  answer: `Kör \`${INIT_CMD}\` i projektet och lägg in miljövariabeln CMS_API_KEY. Då skapas revalidate-routen och en config-fil där du deklarerar fälten. Kunden bjuds in som redaktör och ändrar texter, bilder, nyheter och priser, och sajten uppdateras inom några sekunder. Kräver Next.js ${NEXT_MIN_VERSION} eller senare med App Router.`,
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "koppla",
      heading: "Hur ser kopplingen ut?",
      blocks: [
        {
          type: "p",
          text: "Skapa en sajt i panelen, kopiera API-nyckeln (visas en gång) och kör kommandot i projektets rot. Det sparar nyckeln i `.env.local`, installerar paketet, skapar revalidate-routen och `sitecms.config.ts`, och lägger till schema-sync före varje build.",
        },
        { type: "code", lang: "bash", code: `${INIT_CMD} <api-nyckel>` },
        { type: "p", text: "Sedan deklarerar du fälten och läser dem i serverkomponenter:" },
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
          text: "Allt finns i [dokumentationen](/docs), inklusive API-referens, webhook-signatur och en färdig prompt till AI-assistenter.",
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
            "**Redaktören:** fält per sida, inlägg, tjänster med priser, SEO per sida, mediabibliotek, ångra och aktivitetslogg.",
            "**Live-förhandsgranskning:** den riktiga sajten visas bredvid fälten och uppdateras medan kunden skriver. Du markerar element med `editable()`.",
            "**Offertförfrågningar** med bilagor och **cookiefri trafikmätning**, båda via paketet.",
            "**Du:** typad klient, signerad webhook som tömmer cache-taggen, CLI för schema-sync och ett REST-API.",
          ],
        },
        {
          type: "p",
          text: "Paketet `sitecms-next` är MIT-licensierat och har inga beroenden. Själva tjänsten körs av oss och går inte att installera på egen server.",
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
        { type: "ul", items: US_LIMITS },
        {
          type: "p",
          text: "Behöver sajten flera språk eller egna innehållstyper finns bättre alternativ. Vi har jämfört oss ärligt med [WordPress, Sanity, Strapi, Payload, Contentful och Storyblok](/jamfor).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vilka Next.js-versioner stöds?",
      a: `sitecms-next kräver Next.js ${NEXT_MIN_VERSION} eller senare med App Router. Andra ramverk kan hämta innehållet via REST-API:t och använda en deploy hook som revalidate-URL.`,
    },
    {
      q: "Vilka miljövariabler behövs?",
      a: "Bara en: CMS_API_KEY. Den ska finnas i `.env.local` och hos webbhotellet. Nyckeln avgör vilken sajt innehållet hämtas från och verifierar webhooken.",
    },
    {
      q: "Hur uppdateras sajten när kunden sparar?",
      a: "sitecms skickar en signerad webhook till sajtens revalidate-route, som tömmer cache-taggen `sitecms`. Nästa besökare får det nya innehållet utan ny deploy.",
    },
    {
      q: "Kan en kund ha en egen inloggning utan att bli ägare?",
      a: "Ja. Kunden bjuds in som redaktör och kan ändra innehåll men inte struktur, integration eller medlemmar. Redaktörer kostar inget.",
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
