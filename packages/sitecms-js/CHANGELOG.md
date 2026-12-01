# Ändringar i sitecms-js

## 0.1.1

Patch för CLI:t (`sitecms-js/cli`, och därmed `init`/`sync` i alla adaptrar). Inga API-ändringar
utöver tillägg.

- `init` mot en annan server än `https://sitecms.se` (`CMS_API_URL` satt, t.ex. en lokal
  panel): `CMS_API_URL` sparas i env-filen bredvid `CMS_API_KEY`, så att nästa kommando och
  bygget går mot samma server. En annan `CMS_API_URL` i filen kommenteras ut, inget raderas.
  "Nästa steg" nämner då båda variablerna.
- `init` när sajten redan har en struktur i sitecms: `sitecms.config` får även samlingarna
  (`collections` med fält, titelfält, slug och sortering), inte bara sidorna. Bara satta
  värden skrivs och dolda fält utelämnas, så en `sync` direkt efteråt ändrar inget. En sajt
  med bara samlingar räknas också som befintlig struktur.
- Varningen när panelen är låst länkar till abonnemangssidan i panelen som `CMS_API_URL`
  pekar på, inte alltid till sitecms.se. `lockedWarningLines(message, apiUrl)` tar adressen
  som andra argument (valfritt, default `https://sitecms.se`).

## 0.1.0

Första versionen: den ramverksoberoende kärnan i sitecms, utbruten ur
sitecms-next 0.6.1. Inga beroenden; Node 18.17+, Deno, Bun och Edge-runtimes.

- Förhandsgranskning på valt språk (sitecms 1.0): preview-routen sparar
  `?locale=` från panelens start-URL i cookien `sitecms_preview_locale`
  (rensas när panelen förhandsgranskar standardspråket och vid avslut).
  `readPreviewState()` får `locale` när cookien finns, nytt
  `getPreviewLocale(request)` i `sitecms-js/server`, ny klientoption
  `previewLocale`: `getContent()` i förhandsgranskning hämtar då det språket
  (anropets egen `locale` vinner). Utan cookien är allt som förut.
- Klient `createSitecms()`: `getContent`, `getPosts`, `getPost`, `health`,
  `submitQuoteRequest`, `uploadQuoteAttachment` — samma beteende som i
  sitecms-next 0.6.1 (nyckel- och slug-routes, env-regler, `SitecmsError` med
  `fields`, offertanrop bara på serversidan).
- Språk: `locale` på klienten eller per anrop, skickas som `?locale=` bara när
  det är satt.
- Samlingar: `getCollections`, `getEntries`, `getEntriesPage`, `getEntry` mot
  `…/collections[/key[/slugOrId]]`, med typerna exakt som serverns svar
  (`{ collections }` med `entryCount`, `{ collection, entries, total, limit,
  offset }`, `{ collection, entry }`; post `{ id, slug, title, sortOrder,
  publishedAt, updatedAt, data }`). Språksvarets `locale`, `locales`,
  `defaultLocale` och `fallback`/`fallbackFields` är typade.
- `sync` skickar `collections` i det format sitecms dokumenterat (schemaversion
  2) och skriver ut samlingsdelen av svaret (skapade/uppdaterade/borttagna,
  dolda fält och samlingar som bara finns i sitecms).
- `requestInit(kind)` för ramverkens cache-inställningar, `previewToken` för
  förhandsgranskning, `clientName` för felmeddelanden i adaptrar.
- `getContent({ previewToken })`: förhandsgranskningens token per anrop, så att
  en klient kan delas mellan samtidiga requests.
- Valfri läscache: `createSitecms({ cache: { ttlSeconds, maxEntries } })`,
  `cms.clearCache()`, och `clearCache()`/`cacheSize()` för hela processen. Av
  som standard; aldrig förhandsgranskning, offertanrop, `health()` eller fel.
- Hjälpare `text`, `image`, `block`, `seo`, `editable`; `defineConfig` med
  `collections`, `locales` och `defaultLocale`; `apiBase`.
- Webhook: `verifyWebhook`, `verifyWebhookDetailed`, `verifyRevalidateSecret`, `hashIp`.
- `sitecms-js/server`: `handleRevalidateWebhook`, `handlePreview`,
  `handlePreviewStart`, `handlePreviewStop`, `handleEvents`, `getPreviewToken`,
  `readPreviewState` — Web `Request` in, `Response` ut. Alla tar `env` (objekt
  eller funktion) som läses vid varje anrop före `process.env`, för plattformar
  utan `process.env`. `CMS_SITE` läses bara när `apiKey` inte anges uttryckligen.
- `sitecms-js/preview`: protokoll v1 (konstanter, typer, `parsePanelMessage`),
  `verifyPreviewToken` (med `env`), `safePreviewPath`, cookie-hjälpare,
  `previewFrameHeaders(origins, { env })` och `defaultPanelOrigins()` — panelens
  origin räknas när funktionen anropas.
- `sitecms-js/preview-client`: `startPreview()` i vanilla JS — overlay,
  klicka-för-att-redigera, `patch`/`refresh`/`highlight`/`overlays`, bar utanför iframe.
- `sitecms-js/analytics` och `sitecms-js/analytics-client`: `handleEvents` och
  `startAnalytics()` (inget i förhandsgranskning, på localhost, från webdriver
  eller bottar). Sidvisningar skickas som `application/json` (går igenom
  Astros och SvelteKits origin-skydd); `contentType` väljer annat, och
  `handleEvents` tar emot både JSON och `text/plain`.
- CLI `sitecms-js` (`npx sitecms-js init`; paketnamnet `sitecms` finns inte på
  npm): `init` (generiskt, tipsar om adaptern för Next.js, Astro, Nuxt och
  SvelteKit), `sync`, `pull`, `check`, `doctor`. Varningen för låst sajt från
  sitecms-next 0.6.1 ingår. `sitecms-js/cli` exporterar `runCli` (med
  `envFile` och `syncScripts`), `gitignoreMatches`, `today` och hjälparna för
  adaptrar; `addSyncToPrebuild` tar ett annat pre-script (t.ex. `pregenerate`).
- Dokumentation: README:n beskriver att sajten uppdateras när innehåll sparas eller publiceras (sajter med utkastläge skickar signalen vid publicering, inte vid sparat utkast).
