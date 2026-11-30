# sitecms-js

**English:** Framework-agnostic core for [sitecms](https://sitecms.se), a Swedish headless CMS for small businesses. A typed `fetch` client (content, posts, collections, locales, quote requests), webhook verification, Web-standard `Request`/`Response` handlers for revalidation, live preview and cookie-free analytics, a vanilla live-preview script (click-to-edit inside the sitecms panel) and the `sitecms` CLI (`init`, `sync`, `doctor`). Zero dependencies; runs on Node 18+, Deno, Bun, Cloudflare Workers and Vercel/Netlify Edge. Using Next.js? Install [`sitecms-next`](https://www.npmjs.com/package/sitecms-next), which is built on this package. Docs (Swedish): https://sitecms.se/docs

---

Den ramverksoberoende kärnan i sitecms. Allt som inte är knutet till ett
visst ramverk finns här, och adaptrarna (`sitecms-next`, och snart Astro, Nuxt
och SvelteKit) är tunna lager ovanpå.

- **Klient** — `createSitecms()` med `getContent`, `getPosts`, `getPost`,
  `getCollections`, `getEntries`, `getEntry`, `health`, `submitQuoteRequest`,
  `uploadQuoteAttachment`. Språk med `locale`.
- **Hjälpare** — `text`, `image`, `block`, `seo`, `editable`, `defineConfig`.
- **Webhook** — `verifyWebhook`, `verifyWebhookDetailed`, `verifyRevalidateSecret`, `hashIp`.
- **Route-handlers** (`sitecms-js/server`) — `handleRevalidateWebhook`,
  `handlePreview`/`handlePreviewStart`/`handlePreviewStop`, `handleEvents`,
  `getPreviewToken`. Web-standard `Request` in, `Response` ut.
- **Live-förhandsgranskning** (`sitecms-js/preview-client`) — klientskript i
  vanilla JS: hover-ramar, klicka-för-att-redigera, direkt textbyte och
  omladdning när kunden skriver i panelen.
- **Trafik** (`sitecms-js/analytics-client` + `handleEvents`) — cookiefri
  sidvisningspixel.
- **CLI** — `sitecms init`, `sitecms sync`, `sitecms doctor`, `sitecms check`, `sitecms pull`.

Inga beroenden. Node 18.17+ (Web Crypto: Node 20+ rekommenderas), Deno, Bun,
Cloudflare Workers och Edge-runtimes. Inga ramverksimporter.

## Kom igång

```bash
npx sitecms-js init <nyckel>
```

Nyckeln finns under Integration för sajten i sitecms-panelen. `init`
verifierar nyckeln, sparar `CMS_API_KEY` i `.env.local`, installerar
`sitecms-js`, skapar `sitecms.config.mjs` (eller `.ts`), lägger till
`"prebuild": "sitecms sync"` och synkar. Kör det igen när som helst — inget
skrivs över.

Använder du Next.js: `npx sitecms-next init` i stället (färdiga routes och
komponenter).

## Hämta innehåll

På serversidan — API-nyckeln får aldrig nå webbläsaren.

```ts
import { createSitecms, text, image, seo } from "sitecms-js";

const cms = createSitecms(); // läser CMS_API_KEY (+ valfria CMS_API_URL, CMS_SITE)
const content = await cms.getContent();

text(content, "home", "hero.title");        // "Välkommen"
image(content, "home", "hero.image");       // { src, alt } eller null
seo(content, "home");                       // { title, description, ogImage } eller null

const posts = await cms.getPosts();         // publicerade inlägg, nyast först
const post = await cms.getPost("nyhet-1");  // eller null
```

I runtimes utan `process.env` (t.ex. Cloudflare Workers): skicka värdena
uttryckligen, `createSitecms({ apiKey: env.CMS_API_KEY })`.

### Språk

```ts
const cms = createSitecms({ locale: "en" });   // alla anrop på engelska
await cms.getContent({ locale: "de" });         // eller per anrop
```

`?locale=` skickas bara när ett språk är satt — utan det levereras
standardspråket exakt som tidigare. Med språk får svaret `locale`, `locales`
och `defaultLocale`. Saknas en översättning lånas värdet från standardspråket:
blocket får `fallback: true`, tjänster, SEO-rader och inlägg får
`fallback: true` och `fallbackFields` (t.ex. `["title"]`). Ett okänt språk ger
`SitecmsError` med status 400. Kräver en sitecms-server med stöd för flera språk.

### Samlingar (egna innehållstyper)

```ts
const team = await cms.getEntries("medarbetare", { limit: 20 });
const anna = await cms.getEntry("medarbetare", "anna");     // slug eller id, eller null
const page = await cms.getEntriesPage("projekt", { limit: 10, offset: 10 }); // { collection, entries, total, limit, offset }
const types = await cms.getCollections();                    // [{ key, label, …, fields, entryCount }]
```

En post är `{ id, slug, title, sortOrder, publishedAt, updatedAt, data }`.
Varje synligt fält finns i `data` (null när det är tomt): richtext som
`{ value, html }`, bild som `{ value, alt }`, nummer som tal, boolean som
true/false och övriga som sträng. `limit` är 1–200 (default 100).

Samlingar deklareras i `sitecms.config` och synkas med `sitecms sync`
(schemaversion 2). `sync` skriver ut vad som skapades/uppdaterades och vilka
fält eller samlingar som bara finns kvar i sitecms (de döljs men datat
behålls; `--prune` tar bort dem). Fälttyper: `text`, `richtext`, `image`,
`number`, `boolean`, `date`, `select` (`options`), `url`. Kräver en
sitecms-server med stöd för samlingar.

```ts
import { defineConfig } from "sitecms-js";

export default defineConfig({
  pages: [{ slug: "home", title: "Startsida", blocks: [{ key: "hero.title", label: "Rubrik" }] }],
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      slug: true,
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true },
        { key: "bild", type: "image", label: "Porträtt" },
        { key: "bio", type: "richtext", label: "Om" },
      ],
    },
  ],
});
```

### Cache och ramverk

`requestInit` lägger till fält i varje `fetch`-anrop per sort (`read`,
`preview`, `write`). Default: inget för läsningar, `cache: "no-store"` för
förhandsgranskning och offertanrop.

```ts
createSitecms({ requestInit: (kind) => (kind === "read" ? { next: { tags: ["sitecms"] } } : undefined) });
```

## Route-handlers (`sitecms-js/server`)

Alla tar en Web-standard `Request` och returnerar en `Response`. Utelämnade
värden läses från miljön (`CMS_API_KEY`, `CMS_API_URL`, `CMS_SITE`,
`CMS_REVALIDATE_SECRET`).

```ts
import { handleRevalidateWebhook, handlePreview, handleEvents, getPreviewToken } from "sitecms-js/server";

// POST /api/sitecms/revalidate — sitecms anropar när kunden sparar (signerat med API-nyckeln)
export const POST = (request: Request) =>
  handleRevalidateWebhook(request, { onRevalidate: async (payload) => purgeMyCache() });

// GET /api/sitecms/preview — panelen öppnar sajten i en iframe härifrån
export const GET = (request: Request) => handlePreview(request);

// POST /api/sitecms/events — trafikpixeln
export const POST = (request: Request) => handleEvents(request, { ip: clientAddress });
```

- `handleRevalidateWebhook` svarar 500 utan nyckel/hemlighet, 401 vid fel
  signatur eller klockfel (med `reason`) och 200 `{ revalidated: true }` efter
  `onRevalidate`. Fel i `onRevalidate` kastas vidare.
- `handlePreview` = `handlePreviewStart` (verifierar token, sätter cookiesen
  `sitecms_preview` + `sitecms_preview_origin`, 307) eller vid `?disable=1`
  `handlePreviewStop`. Cookiesen är `Secure; SameSite=None; Partitioned`
  (lax på http://localhost) så att de fungerar i panelens iframe.
- Utanför Next.js finns inget "draft mode": en sida som ser cookien är i
  förhandsgranskning. Rendera den dynamiskt, cacha den inte, och hämta innehåll med token:

```ts
const cms = createSitecms({ previewToken: () => getPreviewToken(request) });
```

## Live-förhandsgranskning i webbläsaren (`sitecms-js/preview-client`)

Markera redigerbara element och ladda klientskriptet bara när sidan visas i
förhandsgranskningen:

```ts
import { editable } from "sitecms-js";
// <h1 data-sitecms="home:hero.title">  ← editable("home", "hero.title")["data-sitecms"]
```

```ts
import { readPreviewState } from "sitecms-js/preview";
const preview = readPreviewState(request); // { token, panelOrigin } eller null
```

```html
<script type="module">
  import { startPreview } from "sitecms-js/preview-client";
  startPreview({ panelOrigin: "https://sitecms.se" /* preview.panelOrigin */ });
</script>
```

`startPreview` ritar hover-ramar, skickar klick till panelen, byter text och
bild direkt medan kunden skriver och laddar om sidan när ändringen är sparad
(skicka `onRefresh` för att i stället hämta om data i ett SPA). Utanför
iframen visas en liten bar med "Avsluta". Låt panelen bädda in sajten med
`previewFrameHeaders()` från `sitecms-js/preview` (CSP `frame-ancestors`) och
ta bort `X-Frame-Options`.

## Trafik (`sitecms-js/analytics-client`)

```ts
import { startAnalytics } from "sitecms-js/analytics-client";
startAnalytics(); // skickar till /api/sitecms/events
```

Inga cookies, ingen localStorage. Inget skickas i förhandsgranskningen,
från localhost, automatiserade webbläsare eller kända bottar. Följer
`history.pushState` automatiskt; sätt `history: false` och anropa `track()`
från ramverkets router om du hellre vill det. sitecms lagrar bara dagsaggregat.

## CLI

```
sitecms init [nyckel] [--force] [--no-install]   Koppla projektet (npx sitecms-js init första gången)
sitecms sync [--prune] [--strict] [--config <fil>]
sitecms doctor                                   Node, paketet, nyckeln, configen, anslutningen, webhooken
sitecms check                                    Verifierar nyckeln och visar webhook-status
sitecms pull                                     Skriver ut strukturen i sitecms (JSON)
```

`sync` bryter aldrig ett bygge: saknas nyckeln hoppas steget över (varning i
CI, `--strict` för att faila), och är sajtens panel låst (inget abonnemang)
visas en varning och bygget fortsätter.

Adaptrar bygger sitt eget kommando ovanpå `runCli` från `sitecms-js/cli`.

## Pris

30 dagar gratis, inget kort. Därefter **Solo** 1 sajt 149 kr/mån, **Studio** upp
till 5 sajter 499 kr/mån eller **Byrå** upp till 20 sajter 1 490 kr/mån (per
konto, ingen moms tillkommer). Utan abonnemang låses panelen men innehålls-API:t
fortsätter svara, och `sitecms sync` bryter aldrig bygget. Aktuella priser:
<https://sitecms.se/priser>.

## Licens

MIT
