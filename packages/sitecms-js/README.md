# sitecms-js

<!-- sitecms:intro -->
sitecms is a Swedish headless CMS for small businesses: the business owner edits
texts, images, news, services and prices on their own website, and the developer
connects the site with one npm package: `sitecms-next` (Next.js 14.2 or later),
`sitecms-astro` (Astro 5 or later), `sitecms-nuxt` (Nuxt 4), `sitecms-sveltekit`
(SvelteKit 2 or 3 with Svelte 5) or the framework-agnostic core `sitecms-js`, each a typed
client plus a one-command setup with live preview. Drafts, scheduled publishing,
version history, multiple languages, custom content types and custom roles are
included in every plan. The admin panel is in Swedish and English, support is in
Swedish, and prices are in SEK. There are 30 days free without a card. More at
[sitecms.se](https://sitecms.se).

sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar sajten med ett npm-paket för Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.
<!-- /sitecms:intro -->

**This package:** the framework-agnostic core: a typed `fetch` client, webhook verification, Web-standard `Request`/`Response` handlers (revalidate, live preview, cookie-free analytics), a vanilla live-preview script and the `sitecms-js` CLI (`npx sitecms-js init`). Zero dependencies; Node 18.17+, Deno, Bun, Cloudflare Workers and edge runtimes. Using a framework? Install its adapter instead; they are built on this package.

Den ramverksoberoende kärnan i sitecms. Allt som inte är knutet till ett
visst ramverk finns här, och adaptrarna (`sitecms-next`, `sitecms-astro`,
`sitecms-nuxt` och `sitecms-sveltekit`) är tunna lager ovanpå.

- **Klient** — `createSitecms()` med `getContent`, `getPosts`, `getPost`,
  `getCollections`, `getEntries`, `getEntry`, `health`, `submitQuoteRequest`,
  `uploadQuoteAttachment`. Språk med `locale`, förhandsgranskningens token per
  anrop och valfri läscache med `clearCache()`.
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
- **CLI** — `sitecms-js init`, `sitecms-js sync`, `sitecms-js doctor`, `sitecms-js check`,
  `sitecms-js pull` (`npx sitecms-js init` första gången). Paketet `sitecms` finns
  inte på npm — skriv alltid `sitecms-js` (eller ramverkspaketets eget kommando).

Inga beroenden. Node 18.17+ (Web Crypto: Node 20+ rekommenderas), Deno, Bun,
Cloudflare Workers och Edge-runtimes. Inga ramverksimporter.

## Kom igång

```bash
npx sitecms-js init <nyckel>
```

Nyckeln finns under Integration för sajten i sitecms-panelen. `init`
verifierar nyckeln, sparar `CMS_API_KEY` i `.env.local`, installerar
`sitecms-js`, skapar `sitecms.config.mjs` (eller `.ts`), lägger till
`"prebuild": "sitecms-js sync"` och synkar. Kör det igen när som helst — inget
skrivs över.

Använder du ett ramverk: `npx sitecms-next init`, `npx sitecms-astro init`,
`npx sitecms-nuxt init` eller `npx sitecms-sveltekit init` i stället (färdiga
routes och komponenter).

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

`createSitecms()` läser bara `process.env`, inte `.env.local` (det gör bara
CLI:t). Ett eget skript lokalt: `node --env-file=.env.local build.mjs` (Node 20.6+),
annars stoppar det med `sitecms-js: apiKey saknas (CMS_API_KEY).` Hos
webbhotellet finns variabeln i miljön.

**`site` och `CMS_SITE`:** utan `site` går anropen till nyckel-routerna
`/api/v1/site/…` — nyckeln identifierar sajten, och det är det rekommenderade.
`site` (eller `CMS_SITE`) väljer de äldre slug-routerna `/api/v1/sites/<slug>/…`
(som sitecms-next 0.2.x). `CMS_SITE` läses bara när `apiKey` *inte* anges
uttryckligen: en nyckel som skickas in gäller sin egen sajt och får inte krocka
med en gammal `CMS_SITE` i miljön. Samma regel gäller route-handlerna nedan.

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

Samlingar deklareras i `sitecms.config` och synkas med `sitecms-js sync`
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

### Förhandsgranskningens token per anrop

En klient kan delas mellan samtidiga requests: ge token till just det anropet.

```ts
import { getPreviewToken } from "sitecms-js/server";

const cms = createSitecms();                                    // en gång
const content = await cms.getContent({ previewToken: getPreviewToken(request) });
```

En sträng ersätter klientens `previewToken`-källa; `null`, `false` eller tom
sträng ger publicerat innehåll. Utelämnad används klientens `previewToken`.

### Läscache

```ts
const cms = createSitecms({ cache: { ttlSeconds: 300 } });   // av som standard
cms.clearCache();                                             // t.ex. i revalidate-webhooken
```

Lyckade läsanrop sparas i minnet `ttlSeconds` sekunder (högst `maxEntries`,
default 500). Förhandsgranskning, offertanrop, `health()` och fel cachas aldrig,
och varje anrop får ett eget objekt. `cms.clearCache()` tömmer klientens poster;
`clearCache()` från `sitecms-js` tömmer allt i processen (`cacheSize()` räknar).
Cachen finns per process: på serverless med flera instanser når webhooken bara
en av dem — använd då ingen cache eller en kort TTL.

### Cache i ramverket

`requestInit` lägger till fält i varje `fetch`-anrop per sort (`read`,
`preview`, `write`). Default: inget för läsningar, `cache: "no-store"` för
förhandsgranskning och offertanrop.

```ts
createSitecms({ requestInit: (kind) => (kind === "read" ? { next: { tags: ["sitecms"] } } : undefined) });
```

## Route-handlers (`sitecms-js/server`)

Alla tar en Web-standard `Request` och returnerar en `Response`. Utelämnade
värden (`CMS_API_KEY`, `CMS_API_URL`, `CMS_SITE`, `CMS_REVALIDATE_SECRET`) läses
vid varje anrop — aldrig vid bygget — först ur `env` och sedan ur `process.env`.
`env` är ett objekt med variablerna eller en funktion `(name) => värde`, för
plattformar utan `process.env` eller ramverkens egna env-moduler:

```ts
// Cloudflare Workers
export default {
  fetch: (request: Request, env: Env) => handlePreview(request, { env }),
};
// SvelteKit 2: import { env } from "$env/dynamic/private"; handleEvents(request, { env })
```

Uttryckliga värden (`apiKey`, `apiUrl`, `site`, `legacySecret`) går alltid före
`env`. `site`/`CMS_SITE` följer samma regel som klienten (se ovan).

```ts
import { handleRevalidateWebhook, handlePreview, handleEvents, getPreviewToken } from "sitecms-js/server";

// POST /api/sitecms/revalidate — sitecms anropar när kunden sparar eller publicerar (signerat med API-nyckeln)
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
ta bort `X-Frame-Options`. Utan egen lista används `defaultPanelOrigins()`:
origin för `CMS_API_URL` (annars https://sitecms.se) plus https://www.sitecms.se,
räknat när funktionen anropas — anropa den i en middleware/hook
(`previewFrameHeaders(undefined, { env })`) om adressen bara finns vid körning.

## Trafik (`sitecms-js/analytics-client`)

```ts
import { startAnalytics } from "sitecms-js/analytics-client";
startAnalytics(); // skickar till /api/sitecms/events
```

Inga cookies, ingen localStorage. Inget skickas i förhandsgranskningen,
från localhost, automatiserade webbläsare eller kända bottar. Följer
`history.pushState` automatiskt; sätt `history: false` och anropa `track()`
från ramverkets router om du hellre vill det. sitecms lagrar bara dagsaggregat.

Sidvisningarna skickas som `application/json` till sajtens egen route (samma
origin, ingen preflight). Ramverkens CSRF-/origin-skydd (Astros
`security.checkOrigin`, SvelteKits `csrf.checkOrigin`) stoppar `text/plain`-POST
när origin inte matchar, t.ex. bakom en proxy — men inte JSON. `contentType`
väljer en annan typ (`startAnalytics({ contentType: "text/plain;charset=UTF-8" })`,
som sitecms-next använder). `handleEvents` tar emot båda.

## CLI

```
sitecms-js init [nyckel] [--force] [--no-install]   Koppla projektet (npx sitecms-js init första gången)
sitecms-js sync [--prune] [--strict] [--config <fil>]
sitecms-js doctor                                   Node, paketet, nyckeln, configen, anslutningen, webhooken
sitecms-js check                                    Verifierar nyckeln och visar webhook-status
sitecms-js pull                                     Skriver ut strukturen i sitecms (JSON)
```

`sync` bryter aldrig ett bygge: saknas nyckeln hoppas steget över (varning i
CI, `--strict` för att faila), och är sajtens panel låst (inget abonnemang)
visas en varning och bygget fortsätter.

Adaptrar bygger sitt eget kommando ovanpå `runCli` från `sitecms-js/cli`:
`envFile` väljer filen som `init` sparar nyckeln i (default `.env.local`; Nuxt
använder `.env`) och `syncScripts` fler pre-scripts som ska köra sync (t.ex.
`["pregenerate"]`). `gitignoreMatches`, `today`, `addSyncToPrebuild(raw, bin,
script)`, `upsertEnvText` m.fl. exporteras också.

<!-- sitecms:pris -->
## Pris

- **30 dagar gratis, inget kort.** Under provperioden ingår allt, upp till 20 sajter.
- Därefter betalar kontot för en plan (priset gäller per konto, inte per sajt):
  **Solo** 1 sajt, 149 kr/mån · **Studio** upp till 5 sajter, 499 kr/mån · **Byrå** upp till 20 sajter, 1 490 kr/mån. Allt ingår i alla planer, de skiljer sig bara i antal sajter.
  Årsbetalning kostar tio månader i stället för tolv.
- **Ingen moms tillkommer** — priset är hela beloppet.
- Aktuella priser och planer: <https://sitecms.se/priser>

**Gratis efter provperioden:** Hobby gäller en sajt där kontot är enda medlem, med alla funktioner.

**Utan abonnemang:** har kontot fler sajter eller medlemmar när provperioden är slut och
inget aktivt abonnemang låses panelen så att ingen kan redigera. Innehålls-API:t
fortsätter svara, så sajten visar det innehåll som sparades senast. CLI:ts `sync`
(`sitecms-next sync`, `sitecms-astro sync`, `sitecms-nuxt sync`, `sitecms-sveltekit sync`
eller `sitecms-js sync`) hoppar då över synken med en varning i byggloggen och avslutas
ändå med exit-kod 0, så bygget går igenom. Abonnemang hanteras på
<https://sitecms.se/admin/abonnemang>.
<!-- /sitecms:pris -->

## Licens

MIT
