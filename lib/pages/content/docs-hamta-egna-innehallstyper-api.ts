import { LIMITS } from "../../site-facts";
import { COLLECTION_LIMITS } from "../../collections/types";
import { collectionsConfigSnippet, entriesUsageSnippet, SITE_API_PATH, SNIPPET_FILES } from "../../integration-snippets";
import type { ContentPage } from "../types";

/** scripts/fixtures/i18n-collections-golden.json (site/collections/team/anna). */
const ENTRY_RESPONSE = `{
  "collection": {
    "key": "team",
    "label": "Team",
    "singular": "Medarbetare",
    "description": null,
    "titleField": "namn",
    "slug": true,
    "sortable": true,
    "fields": [
      {"key": "namn", "type": "text", "label": "Namn", "help": null, "required": true},
      {"key": "bio", "type": "richtext", "label": "Om mig", "help": null, "required": false},
      {
        "key": "roll",
        "type": "select",
        "label": "Roll",
        "help": null,
        "required": false,
        "options": [{"label": "Snickare", "value": "snickare"}, {"label": "Elektriker", "value": "el"}]
      },
      {"key": "bild", "type": "image", "label": "Porträtt", "help": null, "required": false},
      {"key": "timpris", "type": "number", "label": "Timpris", "help": null, "required": false},
      {"key": "aktiv", "type": "boolean", "label": "Aktiv", "help": null, "required": false}
    ]
  },
  "entry": {
    "id": "6f3c1a52-1111-4c8e-9a00-000000000001",
    "slug": "anna",
    "title": "Anna",
    "sortOrder": 0,
    "publishedAt": "2026-11-02T08:00:00.000Z",
    "updatedAt": "2026-11-02T08:00:00.000Z",
    "data": {
      "namn": "Anna",
      "bio": {"value": "Bygger **tak**.", "html": "<p>Bygger <strong>tak</strong>.</p>"},
      "roll": "snickare",
      "bild": {"value": "https://bilder.example.se/anna.jpg", "alt": "Anna på taket"},
      "timpris": 650,
      "aktiv": true
    }
  }
}`;

const page: ContentPage = {
  slug: "docs/hamta-egna-innehallstyper-api",
  title: "Hämta egna innehållstyper via API:t",
  h1: "Hur deklarerar och hämtar jag egna innehållstyper (samlingar)?",
  description:
    "Deklarera samlingar som medarbetare eller projekt i sitecms.config, synka med schemaversion 2 och hämta posterna med getEntries eller GET …/collections.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Deklarera samlingen under \`collections\` i \`${SNIPPET_FILES.config}\` och kör \`sync\`, som skickar schemaversion 2. Hämta sedan publicerade poster med \`getEntries(nyckel)\` och \`getEntry(nyckel, slugEllerId)\`, eller med \`GET ${SITE_API_PATH}/collections/<nyckel>\`. En sajt kan ha ${LIMITS.collections} samlingar med ${LIMITS.fields} fält och ${LIMITS.entries} poster var.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "deklarera",
      heading: "Hur deklarerar jag en samling?",
      blocks: [
        {
          type: "p",
          text: "Samlingar är upprepat innehåll med samma fält: medarbetare, referenser, projekt, recept. Du deklarerar dem i koden, och kunden får en menyrad per samling i panelen där hen skapar, sorterar och publicerar poster.",
        },
        { type: "code", lang: "ts", filename: SNIPPET_FILES.config, code: collectionsConfigSnippet() },
        {
          type: "ul",
          items: [
            `\`key\`: små bokstäver a–z, siffror, bindestreck och understreck (\`^[a-z0-9][a-z0-9_-]*$\`), högst ${COLLECTION_LIMITS.keyLength} tecken. Används i URL:en.`,
            "`label` krävs; `singular` är namnet på en post och blir `label` om det saknas.",
            "`titleField` måste vara ett fält av typen `text`. Utelämnat blir det första textfältet titel.",
            "`slug: true` ger posterna en egen slug. `sortable: true` låter kunden sortera dem manuellt.",
            `Fältnycklar börjar med en bokstav (\`^[a-zA-Z][a-zA-Z0-9_-]*$\`). 1–${COLLECTION_LIMITS.fields} fält per samling.`,
          ],
        },
        {
          type: "p",
          text: "`defineConfig` finns i alla paket (`sitecms-next`, `sitecms-astro`, `sitecms-nuxt`, `sitecms-sveltekit`, `sitecms-js`). `sync` skickar version 2 automatiskt när configen har `collections`. Hela formatet står under [schema-format](/docs#schema-samlingar).",
        },
      ],
    },
    {
      id: "falttyper",
      heading: "Vilka fälttyper finns?",
      blocks: [
        {
          type: "table",
          head: ["Typ", "Värde i API:t", "Regel"],
          rows: [
            ["`text`", "sträng", `Högst ${COLLECTION_LIMITS.textLength} tecken, eller \`maxLength\`. \`multiline\` tillåter radbrytningar.`],
            ["`richtext`", "`{ value, html }`", `Markdown, högst ${COLLECTION_LIMITS.richtextLength} tecken. \`html\` är färdig.`],
            ["`image`", "`{ value, alt }`", "URL med http(s) eller en sökväg som `/bild.jpg`."],
            ["`number`", "tal", "`min`, `max` och `integer`."],
            ["`boolean`", "true / false", "Tomt blir `false`."],
            ["`date`", "sträng", "ÅÅÅÅ-MM-DD, ett datum som finns."],
            ["`select`", "sträng (värdet)", `\`options\`: 1–${COLLECTION_LIMITS.selectOptions} alternativ, strängar eller \`{ value, label }\`.`],
            ["`url`", "sträng", "http(s), en sökväg som `/kontakt`, `mailto:` eller `tel:`."],
          ],
        },
        {
          type: "p",
          text: "Tomma fält är `null` i API:t. Ett lagrat värde som inte längre passar fälttypen eller alternativen, till exempel efter att du bytt typ, blir också `null`. `required: true` betyder att kunden måste fylla i fältet.",
        },
      ],
    },
    {
      id: "lasa",
      heading: "Hur läser jag posterna?",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/om-oss/page.tsx", code: entriesUsageSnippet() },
        {
          type: "ul",
          items: [
            `\`getEntries(nyckel, { limit, offset, locale })\`: publicerade poster. \`limit\` är 1–${COLLECTION_LIMITS.apiLimit}, standard ${COLLECTION_LIMITS.apiDefaultLimit}. Okänd samling ger ett \`SitecmsError\` med status 404.`,
            "`getEntry(nyckel, slugEllerId)`: en publicerad post, eller `null`.",
            "`getCollections()`: samlingarna med fält och antal publicerade poster.",
            "`createSitecms().getEntriesPage(nyckel, { limit, offset })`: hela svaret med `total`, för sidindelning.",
            "Astro: `getEntries()` från `sitecms-astro`. Nuxt: `useSitecmsEntries(key)` och `useSitecmsEntry(key, slug)`. SvelteKit: `sitecms(event).getEntries(...)`.",
          ],
        },
        {
          type: "p",
          text: "Ordningen är kundens manuella när samlingen är `sortable`, annars senast publicerad först.",
        },
      ],
    },
    {
      id: "rest",
      heading: "Hur ser REST-anropen ut?",
      blocks: [
        {
          type: "table",
          head: ["Anrop", "Svar"],
          rows: [
            [`\`GET ${SITE_API_PATH}/collections\``, "`{ collections: [{ key, label, singular, description, titleField, slug, sortable, fields, entryCount }] }`"],
            [`\`GET ${SITE_API_PATH}/collections/<key>?limit=&offset=\``, "`{ collection, entries, total, limit, offset }`"],
            [`\`GET ${SITE_API_PATH}/collections/<key>/<slugOrId>\``, "`{ collection, entry }`"],
          ],
        },
        {
          type: "p",
          text: "Alla kräver headern `x-api-key` och lämnar bara ut publicerade poster. Okänd samling eller post ger 404, ett ogiltigt `limit` eller `offset` ger 400. Med `?locale=` får posterna text- och richtext-fält på det språket. Svaret nedan är testfixturen i `scripts/fixtures/i18n-collections-golden.json`:",
        },
        { type: "code", lang: "json", filename: `GET ${SITE_API_PATH}/collections/team/anna`, code: ENTRY_RESPONSE },
      ],
    },
    {
      id: "andringar",
      heading: "Vad händer när jag ändrar en samling?",
      blocks: [
        {
          type: "ul",
          items: [
            "Kundens poster skrivs aldrig över av en synk.",
            "Ett fält du tar bort ur configen döljs i panelen och API:t, men datat ligger kvar. `sync --prune` tar bort fältet och datat.",
            "En samling som finns i sitecms men inte i configen rapporteras och ligger kvar; med `--prune` raderas den med sina poster.",
            "Saknas `collections` helt i configen rörs befintliga samlingar inte, inte ens med `--prune`.",
            `Gränsen på ${COLLECTION_LIMITS.collections} samlingar räknar även samlingar som bara finns kvar i sitecms.`,
            "Slår du på `slug` i efterhand får befintliga poster en slug från titeln.",
          ],
        },
      ],
    },
    {
      id: "begransningar",
      heading: "Vad går inte?",
      blocks: [
        {
          type: "ul",
          items: [
            "Det finns inga relationer mellan innehållstyper. Vill du koppla poster, spara en nyckel i ett textfält och slå upp den i koden.",
            "Poster kan inte förhandsgranskas på kundsajten.",
            "Select-alternativens etiketter översätts inte; värdet delas mellan språk.",
            `Högst ${LIMITS.entries} poster per samling.`,
          ],
        },
        {
          type: "p",
          text: "Utkast, schemaläggning och versionshistorik gäller poster precis som sidor, se [utkast och förhandsgranskning](/docs/utkast-och-forhandsgranskning).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur många samlingar kan en sajt ha?",
      a: `Högst ${LIMITS.collections} samlingar, ${LIMITS.fields} fält per samling och ${LIMITS.entries} poster per samling. Gränserna är desamma i alla planer.`,
    },
    {
      q: "Kan kunden skapa egna samlingar i panelen?",
      a: "Nej. Utvecklaren deklarerar samlingarna i `sitecms.config`. Kunden skapar, ändrar, sorterar och publicerar poster.",
    },
    {
      q: "Finns det relationer mellan samlingar?",
      a: "Nej, inte i release 1.0. Spara en nyckel eller slug i ett textfält och slå upp posten i koden om du behöver koppla ihop dem.",
    },
    {
      q: "Syns opublicerade poster i API:t?",
      a: "Nej. API:t lämnar bara ut publicerade poster, och en opublicerad post ger 404 när du hämtar den direkt.",
    },
  ],
  related: [
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" },
    { href: "/docs#samlingar", label: "Samlingar i den fullständiga dokumentationen" },
    { href: "/docs/flera-sprak-locale-api", label: "Flera språk med ?locale=" },
    { href: "/docs/roller-och-behorigheter", label: "Roller och behörigheter" },
  ],
  cta: {
    title: "Ge kunden egna innehållstyper",
    text: "30 dagar gratis och inget kort. Samlingar ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
