/**
 * STUB (fas 6, förarbete): giltiga fält och kort sann platshållartext.
 * Fylls i av agenten som äger filen. Behåll slug (och pair) – de är registrerade
 * i lib/pages/index.ts, sitemap, llms och vitlistan i scripts/check-guides.ts.
 */
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/flera-sprak-locale-api",
  title: "Flera språk med ?locale= i sitecms API",
  h1: "Hur hämtar jag ett annat språk från sitecms?",
  description: "Så hämtar du översatt innehåll från sitecms med ?locale=: språkkoder, reserv på standardspråket, fallback-fälten i svaret och felkoden locale_unknown.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: "Lägg till ?locale=<språkkod> på content-, posts- och collections-anropen, eller ange locale i klienten. Svaret innehåller då locale, locales och defaultLocale, och fält som saknar översättning får standardspråkets text och markeras med fallback. Utan parametern är svaret exakt som förut. Ett okänt språk ger 400 med koden locale_unknown.",
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "api",
      heading: "Hur ser anropet ut?",
      blocks: [
        { type: "code", lang: "bash", code: 'curl -s -H "x-api-key: $CMS_API_KEY" "https://sitecms.se/api/v1/site/content?locale=en"' },
      ],
    },
  ],
  faq: [
    { q: "Bygger sitecms språkväljaren på min sajt?", a: "Nej. Routing, språkväljare och hreflang på kundsajten bygger utvecklaren. sitecms levererar innehållet per språk." },
  ],
  related: [
    { href: "/funktioner/flera-sprak", label: "Flera språk" },
    { href: "/docs", label: "Dokumentation" },
  ],
};

export default page;
