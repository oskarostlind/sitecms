import { formatKr, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "../../billing/plans";
import { keyFacts, PRICE_NOTE } from "../../site-facts";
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
  answer: `sitecms är ett svenskt headless CMS för småföretagssajter byggda i Next.js. Priset är ${PLANS.map((p) => `${formatKr(p.monthly)} i månaden för ${p.maxSites} ${p.maxSites === 1 ? "sajt" : "sajter"}`).join(", ")}, ingen moms tillkommer. De första ${TRIAL_DAYS} dagarna är gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter.`,
  published: "2026-11-30",
  modified: "2026-11-30",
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
      a: "Ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar en Next.js-sajt med npm-paketet sitecms-next.",
    },
    {
      q: "Vad kostar sitecms?",
      a: `${PLANS.map((p) => `${p.name} ${formatKr(p.monthly)} i månaden för ${p.maxSites} ${p.maxSites === 1 ? "sajt" : "sajter"}`).join(", ")}. Ingen moms tillkommer. Årsbetalning kostar tio månader.`,
    },
    {
      q: "Finns det en gratisperiod?",
      a: `Ja, ${TRIAL_DAYS} dagar utan att ange kort.`,
    },
  ],
  related: [
    { href: "/priser", label: "Priser" },
    { href: "/om", label: "Om sitecms" },
    { href: "/jamfor", label: "Jämförelser" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
