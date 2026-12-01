import { LIMITS } from "../../site-facts";
import { localeUsageSnippet, SITE_API_PATH } from "../../integration-snippets";
import type { ContentPage } from "../types";

/**
 * GET …/content?locale=en för fixturen i scripts/fixtures/i18n-api-golden.json med
 * översättningarna i scripts/i18n-api-test.ts (värdena kontrolleras där).
 */
const CONTENT_EN = `{
  "site": {"name": "I18n API-fixture", "domain": "i18n.example.se"},
  "pages": [
    {
      "slug": "home",
      "title": "Startsida",
      "description": "Det besökaren ser först.",
      "blocks": [
        {"key": "hero.title", "type": "text", "value": "Welcome", "alt": null, "html": null, "label": "Rubrik", "help": null, "fallback": false},
        {
          "key": "hero.body",
          "type": "richtext",
          "value": "We build **houses**.",
          "alt": null,
          "html": "<p>We build <strong>houses</strong>.</p>",
          "label": null,
          "help": null,
          "fallback": false
        },
        {
          "key": "hero.image",
          "type": "image",
          "value": "https://bilder.example.se/hus.jpg",
          "alt": "A red house",
          "html": null,
          "label": null,
          "help": null,
          "fallback": false
        },
        {"key": "hero.cta", "type": "text", "value": "Kontakta oss", "alt": null, "html": null, "label": null, "help": null, "fallback": true}
      ]
    },
    {
      "slug": "om-oss",
      "title": "Om oss",
      "description": null,
      "blocks": [{"key": "about.title", "type": "text", "value": "Om företaget", "alt": null, "html": null, "label": null, "help": "Kort", "fallback": true}]
    }
  ],
  "services": [
    {"title": "Roof replacement", "description": "Vi byter tak.", "price": "From SEK 50,000", "fallback": true, "fallbackFields": ["description"]},
    {"title": "Fönster", "description": null, "price": null, "fallback": true, "fallbackFields": ["title"]}
  ],
  "seo": [
    {
      "pageSlug": "home",
      "title": "The builders",
      "description": "Vi bygger hus i Luleå.",
      "ogImage": "https://bilder.example.se/og.jpg",
      "fallback": true,
      "fallbackFields": ["description"]
    }
  ],
  "locale": "en",
  "locales": ["sv", "en"],
  "defaultLocale": "sv"
}`;

const page: ContentPage = {
  slug: "docs/flera-sprak-locale-api",
  title: "Flera språk i API:t med ?locale=",
  h1: "Hur hämtar jag innehåll på flera språk med ?locale=?",
  description:
    "Hämta översatt innehåll från sitecms med ?locale= eller locale i paketen: vad som översätts, hur fallback och fallbackFields fungerar och felet locale_unknown.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Skicka \`?locale=en\` till content, posts eller collections, eller \`locale: "en"\` till paketets läsfunktioner. Svaret får översatta fält, med standardspråkets värde där en översättning saknas och \`fallback\` som markerar det. Utan parameter är svaret exakt som förut. En sajt kan ha ${LIMITS.locales} språk, och routing och hreflang sköter du själv.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "sprak",
      heading: "Hur får en sajt fler språk?",
      blocks: [
        {
          type: "p",
          text: `Ägaren lägger till språk under Inställningar → Språk i panelen, högst ${LIMITS.locales} inklusive standardspråket. Koderna är BCP-47, till exempel \`en\`, \`en-GB\`, \`zh-Hant\`, \`es-419\` eller \`smj\`. Kunden översätter sedan fält för fält med standardspråkets text bredvid. Med utkastläge har varje språk egna utkast och en egen historik.`,
        },
        {
          type: "p",
          text: "`locales` och `defaultLocale` i `sitecms.config` styr ingenting i sitecms; språken bestäms i panelen.",
        },
      ],
    },
    {
      id: "hamta",
      heading: "Hur hämtar jag ett språk?",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/[lang]/page.tsx", code: localeUsageSnippet() },
        {
          type: "ul",
          items: [
            "Alla paket tar `locale` per anrop eller i `createSitecms({ locale })`. Nuxt: `useSitecmsContent({ locale })`. SvelteKit: `sitecms(event, { locale })`. Astro: `getContent({ request: Astro, locale })`.",
            "Paketen skickar `?locale=` bara när ett språk är satt.",
            `REST: \`?locale=\` på \`${SITE_API_PATH}/content\`, \`/posts\`, \`/posts/<slug>\`, \`/collections\`, \`/collections/<key>\` och \`/collections/<key>/<slugOrId>\`.`,
            "Koden tolkas utan hänsyn till versaler (`EN` blir `en`), och `_` godtas som `-`.",
          ],
        },
      ],
    },
    {
      id: "svar",
      heading: "Hur ser svaret ut?",
      blocks: [
        {
          type: "table",
          head: ["Anrop", "Svar"],
          rows: [
            ["Utan `?locale=` (eller tomt)", "Byte för byte samma som innan sajten fick fler språk"],
            ["Standardspråket", "Samma svar plus `locale`, `locales` och `defaultLocale` sist"],
            ["Ett annat språk", "Översatta fält, fallback per fält, och de tre fälten sist"],
            ["Ett språk sajten inte har", "`400` med `code: \"locale_unknown\"`"],
          ],
        },
        {
          type: "p",
          text: "Ett block får `fallback: true` när värdet är lånat från standardspråket. Tjänster, SEO-rader, inlägg och poster får `fallback` och `fallbackFields` med de lånade fälten; bara fält där standardspråket har ett värde räknas. Richtextens `html` och inläggets `bodyHtml` räknas om, och postens `title` följer titelfältet.",
        },
        { type: "code", lang: "json", filename: `GET ${SITE_API_PATH}/content?locale=en`, code: CONTENT_EN },
        {
          type: "code",
          lang: "json",
          filename: `GET ${SITE_API_PATH}/content?locale=de → 400`,
          code: `{ "error": "Språket \\"de\\" finns inte på sajten. Sajtens språk: sv, en.", "code": "locale_unknown" }`,
        },
      ],
    },
    {
      id: "vad-oversatts",
      heading: "Vad översätts och vad delas?",
      blocks: [
        {
          type: "table",
          head: ["Innehåll", "Översätts", "Delas mellan språk"],
          rows: [
            ["Block på sidor", "Text, formaterad text, alt-text", "Bild-URL"],
            ["Inlägg", "Titel, ingress, brödtext, omslagsbildens alt-text", "Slug, bild, publiceringsdatum"],
            ["Tjänster", "Titel, beskrivning, pris", "Ordning, synlighet"],
            ["SEO per sida", "Titel, beskrivning", "Delningsbild"],
            ["Poster i samlingar", "Text- och richtext-fält", "Bild, nummer, datum, ja/nej, val, länk, slug, ordning"],
          ],
        },
        {
          type: "p",
          text: "Sidtitlar, samlingarnas namn, fältetiketter och select-alternativens etiketter översätts inte. Ett select-värde är stabilt, så kundsajten kan översätta etiketten själv.",
        },
      ],
    },
    {
      id: "routing",
      heading: "Vad ansvarar jag för på kundsajten?",
      blocks: [
        {
          type: "ul",
          items: [
            "Routing per språk, till exempel `/[lang]/…` eller en egen domän per språk.",
            "`hreflang`, `lang`-attributet och språkväljaren. Listan `locales` i svaret säger vilka språk sajten har.",
            "Vad som händer vid ett okänt språk: fånga `SitecmsError` med status 400 och visa till exempel en 404.",
          ],
        },
        {
          type: "p",
          text: "Live-förhandsgranskningen visar det språk som är valt i panelen när sajten använder sitecms-next 0.7 eller ett annat paket byggt på sitecms-js. Äldre paket visar standardspråket.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur många språk kan en sajt ha?",
      a: `Högst ${LIMITS.locales}, inklusive standardspråket. Det gäller alla planer.`,
    },
    {
      q: "Ändras svaret för befintliga sajter?",
      a: "Nej. Utan `?locale=` är svaret byte för byte detsamma som innan, även på en sajt med flera språk. Det kontrolleras mot golden-filer i testerna.",
    },
    {
      q: "Vad händer om en text inte är översatt?",
      a: "Standardspråkets värde används och fältet markeras: `fallback: true` på blocket, eller fältets namn i `fallbackFields` för tjänster, SEO, inlägg och poster.",
    },
    {
      q: "Sköter sitecms hreflang och språkadresser?",
      a: "Nej. sitecms lämnar ut innehållet per språk; routing, hreflang och språkväljare bygger du på kundsajten.",
    },
  ],
  related: [
    { href: "/funktioner/flera-sprak", label: "Flera språk" },
    { href: "/docs#api-locale", label: "?locale= i API-referensen" },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper via API:t" },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och förhandsgranskning" },
  ],
  cta: {
    title: "Bygg en sajt på flera språk",
    text: "30 dagar gratis och inget kort. Flera språk ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
