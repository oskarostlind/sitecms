import { formatKr, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { COLLECTION_FIELD_TYPE_KEYS, ENTITY_DESCRIPTION, FRAMEWORKS, frameworkList, keyFacts, LIMITS, PRICE_NOTE, RELEASE_DATE, RELEASE_FEATURES } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "fakta",
  pair: { sv: "/fakta", en: "/en/what-is-sitecms" },
  title: "Fakta om sitecms: pris, teknik, begränsningar",
  h1: "Fakta om sitecms",
  description:
    "Nyckelfakta om sitecms i en tabell: vad det är, för vem, pris per plan, teknik, vad som ingår, vad det inte gör och hur du når oss.",
  eyebrow: "Nyckelfakta",
  schema: "WebPage",
  answer: `sitecms är ett svenskt headless CMS för småföretagssajter byggda i ${frameworkList()}. Priset är ${PLANS.map((p) => `${formatKr(p.monthly)} i månaden för ${p.maxSites} ${p.maxSites === 1 ? "sajt" : "sajter"}`).join(", ")}, ingen moms tillkommer. De första ${TRIAL_DAYS} dagarna är gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter.`,
  published: "2026-11-30",
  modified: RELEASE_DATE,
  sections: [
    {
      id: "nyckelfakta",
      heading: "Vilka är de viktigaste fakta om sitecms?",
      blocks: [
        {
          type: "table",
          caption: "Uppgifterna hämtas ur produktens kod och prislista och uppdateras när de ändras.",
          head: ["Egenskap", "Fakta"],
          rows: keyFacts().map(([a, b]) => [a, b]),
        },
      ],
    },
    {
      id: "funktioner",
      heading: "Vilka funktioner och gränser har sitecms?",
      blocks: [
        {
          type: "table",
          caption: "Alla funktioner och gränser är desamma i alla planer. Siffrorna är hämtade ur koden.",
          head: ["Funktion", "Vad det innebär"],
          rows: RELEASE_FEATURES.map((f) => [`[${f.name}](/funktioner/${f.slug})`, f.summary]),
        },
        {
          type: "p",
          text: `Gränserna per sajt: ${LIMITS.locales} språk, ${LIMITS.collections} samlingar, ${LIMITS.fields} fält per samling, ${LIMITS.entries} poster per samling, ${LIMITS.roles} egna roller och ${LIMITS.permissions} behörigheter att välja bland. Fälttyperna i en egen innehållstyp är ${COLLECTION_FIELD_TYPE_KEYS.join(", ")}. Mer finns på [funktionssidan](/funktioner).`,
        },
      ],
    },
    {
      id: "ramverk",
      heading: "Vilka ramverk och versioner stöds?",
      blocks: [
        {
          type: "table",
          caption: "Versionerna och kraven är hämtade ur paketens package.json. Alla paket har licensen MIT.",
          head: ["Paket", "Version", "Krav", "Kopplas med"],
          rows: FRAMEWORKS.map((f) => [f.pkg, f.version, `${f.requires}. Node ${f.node} eller senare.`, `\`${f.init}\``]),
        },
        {
          type: "p",
          text: "Paketen är de enda som sitecms levererar. Vill du ha innehållet i ett annat system hämtar du det via det öppna REST-API:t. Mer står på [sidan om ramverk](/funktioner/ramverk).",
        },
      ],
    },
    {
      id: "priser",
      heading: "Vad kostar varje plan?",
      blocks: [
        {
          type: "table",
          caption: PRICE_NOTE,
          head: ["Plan", "Antal sajter", "Per månad", "Per år"],
          rows: PLANS.map((p) => [p.name, String(p.maxSites), formatKr(p.monthly), formatKr(p.yearly)]),
        },
        {
          type: "p",
          text: "Alla funktioner ingår i alla planer. Planerna skiljer sig bara i antal sajter. Behöver du fler än tjugo sajter, mejla oss. Mer om vad som ingår och hur provperioden fungerar står på [prissidan](/priser).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad är sitecms?",
      a: ENTITY_DESCRIPTION,
    },
    {
      q: "Vad kostar sitecms?",
      a: `${PLANS.map((p) => `${p.name} ${formatKr(p.monthly)} i månaden för ${p.maxSites} ${p.maxSites === 1 ? "sajt" : "sajter"}`).join(", ")}. Ingen moms tillkommer. Årsbetalning kostar tio månader.`,
    },
    {
      q: "Vilka ramverk fungerar med sitecms?",
      a: `${FRAMEWORKS.map((f) => `${f.name} (${f.pkg})`).join(", ")}. Kraven står i tabellen ovan.`,
    },
    {
      q: "Vilka gränser finns per sajt?",
      a: `${LIMITS.locales} språk, ${LIMITS.collections} samlingar med upp till ${LIMITS.fields} fält och ${LIMITS.entries} poster var, och ${LIMITS.roles} egna roller. Gränserna är desamma i alla planer. Versionshistoriken sparar de ${LIMITS.revisionCount} senaste versionerna per innehåll och alla från de senaste ${LIMITS.revisionDays} dagarna.`,
    },
    {
      q: "Finns det en gratisperiod?",
      a: `Ja, ${TRIAL_DAYS} dagar utan att ange kort.`,
    },
  ],
  related: [
    { href: "/funktioner", label: "Funktioner" },
    { href: "/funktioner/ramverk", label: "Ramverk och paket" },
    { href: "/priser", label: "Priser" },
    { href: "/om", label: "Om sitecms" },
    { href: "/jamfor", label: "Jämförelser" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
