import { formatKr, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { AFTER_TRIAL, FRAMEWORKS, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const [solo] = PLANS;

/**
 * /cms-for-hobbyprojekt. För utvecklare som bygger något eget och vill testa innan de betalar.
 * sitecms har ingen gratisnivå, bara en provperiod: sidan ska säga det rakt ut.
 */
const page: ContentPage = {
  slug: "cms-for-hobbyprojekt",
  title: "Gratis CMS för hobbyprojekt: så väljer du",
  h1: "Vilket CMS passar ett hobbyprojekt?",
  description:
    "CMS till ett eget projekt i Next.js, Astro, Nuxt eller SvelteKit: vad som är gratis på riktigt, vad du driftar själv och när en provperiod räcker.",
  eyebrow: "Jag bygger något eget",
  answer: `Är du den enda som redigerar räcker ofta Markdown-filer i repot. Vill du ha en panel gratis är Decap CMS, Payload eller gratisplanerna hos Sanity och Storyblok rimliga val. sitecms är gratis i ${TRIAL_DAYS} dagar utan kort och kostar sedan från ${formatKr(solo.monthly)} i månaden, så det passar bäst när någon annan ska redigera.`,
  published: "2026-12-21",
  modified: "2026-12-21",
  sections: [
    {
      id: "gratis",
      heading: "Vilka CMS är gratis för ett hobbyprojekt?",
      blocks: [
        {
          type: "table",
          caption: "Gratisvägar, granskade 2026-12-21",
          head: ["Alternativ", "Vad som är gratis", "Vad du gör själv"],
          rows: [
            ["Markdown i repot", "Allt", "Redigerar i kodeditorn och deployar"],
            ["Decap CMS", "Programvaran (MIT). Innehållet ligger i ditt Git-repo", "Sätter upp inloggning och bygge"],
            ["Payload", "Programvaran (MIT)", "Kör den i din Next.js-app med MongoDB, Postgres eller SQLite"],
            ["Sanity", "Gratisplan med upp till 20 platser och 10 000 dokument. Dataseten är publika", "Bygger redigeringsschemat och frågorna"],
            ["Storyblok", "Gratisplanen Starter: ett space och en plats", "Bygger komponenterna"],
            ["sitecms", `Provperiod: ${TRIAL_DAYS} dagar, alla funktioner, upp till ${TRIAL_MAX_SITES} sajter`, "Kör ett init-kommando och deklarerar fälten"],
          ],
        },
        {
          type: "p",
          text: "Leverantörerna ändrar sina gränser, så kontrollera deras prissidor (länkade under Källor) innan du bestämmer dig. Längre genomgångar finns i jämförelserna med [Decap CMS](/jamfor/decap-cms), [Payload](/jamfor/payload), [Sanity](/jamfor/sanity) och [Storyblok](/jamfor/storyblok).",
        },
      ],
    },
    {
      id: "testa",
      heading: "Hur testar jag sitecms på ett eget projekt?",
      blocks: [
        {
          type: "ol",
          items: [
            "[Skapa ett konto](/signup). Inget kort behövs.",
            "Skapa en sajt i panelen och kopiera API-nyckeln, som visas en gång.",
            "Kör ramverkets kommando i projektets rot. Det sparar nyckeln, installerar paketet och skapar config-filen.",
            "Deklarera ett par fält, hämta dem på serversidan och ändra en text i panelen.",
          ],
        },
        {
          type: "table",
          caption: "Kommando per ramverk",
          head: ["Ramverk", "Kommando", "Krav"],
          rows: FRAMEWORKS.map((f) => [f.name, `\`${f.init}\``, f.requires]),
        },
        {
          type: "p",
          text: "Stegen i detalj: [Next.js](/docs/lagga-till-cms-i-nextjs), [Astro](/docs/lagga-till-cms-i-astro), [Nuxt](/docs/lagga-till-cms-i-nuxt), [SvelteKit](/docs/lagga-till-cms-i-sveltekit) och [ren JavaScript](/docs/lagga-till-cms-med-javascript).",
        },
      ],
    },
    {
      id: "efter",
      heading: `Vad händer efter ${TRIAL_DAYS} dagar?`,
      blocks: [
        {
          type: "p",
          text: `${AFTER_TRIAL} Vill du fortsätta redigera kostar ${solo.name} ${formatKr(solo.monthly)} i månaden för en sajt. Alla planer står på [priser](/priser).`,
        },
        {
          type: "p",
          text: "Vill du sluta helt är det enklast att lägga tillbaka texterna i koden. Skriv ett standardvärde för varje fält när du hämtar det, så fungerar sidan även utan innehåll från CMS:et.",
        },
      ],
    },
    {
      id: "passar-inte",
      heading: "När passar sitecms inte ett hobbyprojekt?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Du vill inte betala alls.** Det finns ingen gratisnivå efter provperioden. Välj filer i repot, Decap CMS eller en gratisplan.",
            "**Du vill drifta själv.** sitecms finns bara som tjänst. Payload, Strapi och Directus går att köra på egen server.",
            "**Du behöver GraphQL eller relationer mellan innehållstyper.** Det har sitecms inte.",
            "**Den som redigerar läser inte svenska.** Panelen finns bara på svenska.",
          ],
        },
        {
          type: "p",
          text: "Det passar bättre när projektet får en redaktör som inte kodar: föreningen, en kompis företag eller din första kund. Då är nästa steg [sitecms för utvecklare](/for-utvecklare).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Är sitecms gratis för hobbyprojekt?",
      a: `Bara under provperioden, som är ${TRIAL_DAYS} dagar utan kort med alla funktioner. Därefter kostar en sajt ${formatKr(solo.monthly)} i månaden. Ingen gratisnivå finns.`,
    },
    {
      q: "Behöver jag ett CMS till min portfolio?",
      a: "Oftast inte om du själv är den enda som ändrar. Då är Markdown eller texter direkt i koden enklare. Ett CMS lönar sig när du vill ändra utan att deploya eller när någon annan ska skriva.",
    },
    {
      q: "Försvinner innehållet om jag inte betalar?",
      a: "Panelen låses så att ingen kan redigera, men sajten fortsätter visa det som sparades senast.",
    },
    {
      q: "Kan jag testa på flera projekt samtidigt?",
      a: `Ja, upp till ${TRIAL_MAX_SITES} sajter under provperioden. Provperioden räknas från kontot, så en ny sajt ger inte nya ${TRIAL_DAYS} dagar.`,
    },
  ],
  sources: [
    { title: "Sanity – Pricing", url: "https://www.sanity.io/pricing" },
    { title: "Storyblok – Pricing", url: "https://www.storyblok.com/pricing" },
    { title: "Decap CMS – Overview", url: "https://decapcms.org/docs/intro/" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
  ],
  related: [
    { href: "/basta-cms-for-nextjs", label: "Bästa CMS för Next.js" },
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro" },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt" },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit" },
    { href: "/for-utvecklare", label: "sitecms för utvecklare", note: "När du bygger åt andra." },
    { href: "/docs", label: "Dokumentation" },
  ],
  cta: {
    title: "Testa på ditt eget projekt",
    text: `${TRIAL_PHRASE}. Ett kommando och en miljövariabel.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs", label: "Läs dokumentationen" },
  },
};

export default page;
