import { COMPARISONS } from "../../compare";
import { LIMITS, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "basta-cms-for-nextjs",
  title: "Bästa CMS för Next.js: ärlig översikt",
  h1: "Vilket är det bästa CMS:et för en Next.js-sajt?",
  description:
    "Ingen enskild vinnare, men en ärlig översikt: Payload, Sanity, Strapi, Contentful, Storyblok, WordPress och sitecms, med när vart och ett passar.",
  eyebrow: "Översikt",
  pair: { sv: "/basta-cms-for-nextjs", en: "/en/nextjs-cms" },
  answer:
    "Det finns inget CMS som är bäst för alla Next.js-sajter. Payload passar om CMS och sajt ska ligga i samma app, Sanity om du vill modellera fritt och ha visuell redigering, Storyblok för visuell sidbyggnad och sitecms för småföretagssajter där kunden ändrar texter, bilder, listor och priser. Valet beror på innehållsmodell, drift och hur mycket redaktören ska få ändra.",
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "sa-valjer-du",
      heading: "Hur väljer jag CMS till en Next.js-sajt?",
      blocks: [
        { type: "p", text: "Sex frågor avgör mer än vilket namn som står överst i en lista:" },
        {
          type: "ol",
          items: [
            `**Ska sajten ha flera språk?** Då krävs inbyggd lokalisering. Sanity, Payload, Strapi, Contentful och Storyblok har det. sitecms har [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak), med översättning fält för fält.`,
            "**Behöver innehållet referenser mellan typer?** Sanity, Payload, Strapi och Contentful har relationer. sitecms har [egna innehållstyper](/funktioner/egna-innehallstyper) men inga relationer mellan dem.",
            "**Vill du drifta CMS:et själv?** Payload och Strapi körs hos dig. Sanity, Contentful, Storyblok och sitecms är tjänster.",
            "**Hur mycket ska redaktören få bygga?** Fält som utvecklaren deklarerar (sitecms) eller fria block och sidor (Storyblok, Sanity).",
            "**Hur många redaktörer och sajter?** Många tjänster prissätter per användare eller användning. sitecms prissätter per sajt.",
            "**Hur mycket tid vill du lägga?** Ju mer flexibelt system, desto mer att sätta upp.",
          ],
        },
      ],
    },
    {
      id: "oversikt",
      heading: "Hur skiljer sig alternativen åt?",
      blocks: [
        {
          type: "table",
          caption: "Ordnat efter behov, inte efter kvalitet. Vi bygger sitecms, så ta det med i beräkningen. Priserna beskrivs som modeller, belopp finns på respektive prissida.",
          head: ["Alternativ", "Vad det är", "Prismodell", "Passar bäst"],
          rows: [
            ...COMPARISONS.filter((c) => c.slug !== "bygga-eget-cms").map((c) => [
              `[${c.name}](/jamfor/${c.slug})`,
              c.summary,
              c.pricingModel,
              c.bestFor,
            ]),
            [
              "[sitecms](/for-utvecklare)",
              "Svenskt headless CMS som tjänst, med npm-paket för Next.js (App Router), Astro, Nuxt, SvelteKit och ren JavaScript.",
              `Pris per konto efter antal sajter. ${planSummary()}, ingen moms tillkommer. ${TRIAL_PHRASE}.`,
              "Småföretagssajter där kunden ändrar texter, bilder, nyheter, listor och priser, med utkast, historik och svensk panel.",
            ],
            [
              "[Bygga eget](/jamfor/bygga-eget-cms)",
              COMPARISONS.find((c) => c.slug === "bygga-eget-cms")!.summary,
              COMPARISONS.find((c) => c.slug === "bygga-eget-cms")!.pricingModel,
              COMPARISONS.find((c) => c.slug === "bygga-eget-cms")!.bestFor,
            ],
          ],
        },
      ],
    },
    {
      id: "vilket-ska-jag-valja",
      heading: "Vilket ska jag välja i min situation?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Liten företagssajt, kunden ändrar text och priser:** sitecms, eller ett annat enkelt CMS. Se [CMS för Next.js: så väljer du](/guider/cms-for-nextjs-sa-valjer-du).",
            "**CMS och sajt i samma app, du äger allt:** [Payload](/jamfor/payload).",
            "**Fri modellering, flera språk, visuell redigering:** [Sanity](/jamfor/sanity).",
            "**Redaktörer som bygger sidor visuellt:** [Storyblok](/jamfor/storyblok).",
            "**Stor organisation, flera team och språk:** [Contentful](/jamfor/contentful).",
            "**Du vill drifta själv och ha GraphQL:** [Strapi](/jamfor/strapi).",
            "**Du kan WordPress och vill behålla det:** [WordPress som innehållskälla](/jamfor/wordpress).",
          ],
        },
        {
          type: "p",
          text: "Vi har inte testat alternativens prestanda eller mätt hur lång tid uppsättningen tar. Översikten bygger på leverantörernas egna prissidor och dokumentation, kontrollerade den dag sidan uppdaterades. Priser och gränser ändras, så kontrollera på respektive prissida.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad är det billigaste CMS:et för Next.js?",
      a: "Programvara med öppen källkod som Payload och Strapi Community kostar ingen licens, men du betalar drift och tid. Flera tjänster har gratisplaner med tak. Jämför totalkostnaden för just din sajt.",
    },
    {
      q: "Vilket CMS har bäst stöd för Next.js App Router?",
      a: "Payload, Sanity och Contentful har dokumenterad integration med App Router, och sitecms-next kräver App Router. Alla fungerar, så skillnaden ligger mer i drift, modellering och pris.",
    },
    {
      q: "Finns det ett svenskt CMS för Next.js?",
      a: "sitecms är ett svenskt headless CMS med ett eget paket för Next.js, och paket för Astro, Nuxt och SvelteKit. Det är en liten produkt, så läs [vad vi inte gör](/for-utvecklare#begransningar) innan du väljer, och se [alla funktioner](/funktioner).",
    },
    {
      q: "Behöver jag ett headless CMS över huvud taget?",
      a: "Bara om någon annan än du ska ändra innehåll. Är du själv utvecklare och sajten sällan ändras kan innehållet ligga i koden. Se [vad är ett CMS](/vad-ar-ett-cms).",
    },
  ],
  sources: COMPARISONS.filter((c) => c.pricingUrl).map((c) => ({ title: `${c.name}: prissida`, url: c.pricingUrl as string })),
  related: [
    { href: "/jamfor", label: "Alla jämförelser" },
    { href: "/basta-cms-for-smaforetag", label: "Bästa CMS för småföretag" },
    { href: "/guider/cms-for-nextjs-sa-valjer-du", label: "CMS för Next.js: så väljer du" },
    { href: "/basta-cms-for-astro", label: "Bästa CMS för Astro" },
    { href: "/basta-cms-for-nuxt", label: "Bästa CMS för Nuxt" },
    { href: "/basta-cms-for-sveltekit", label: "Bästa CMS för SvelteKit" },
    { href: "/funktioner/ramverk", label: "Ramverk som fungerar med sitecms" },
    { href: "/priser", label: "Priser" },
  ],
};

export default page;
