# Ändringar i sitecms-js

## 0.1.0

Första versionen: den ramverksoberoende kärnan i sitecms, utbruten ur
sitecms-next 0.6.1. Inga beroenden; Node 18.17+, Deno, Bun och Edge-runtimes.

- Klient `createSitecms()`: `getContent`, `getPosts`, `getPost`, `health`,
  `submitQuoteRequest`, `uploadQuoteAttachment` — samma beteende som i
  sitecms-next 0.6.1 (nyckel- och slug-routes, env-regler, `SitecmsError` med
  `fields`, offertanrop bara på serversidan).
- Språk: `locale` på klienten eller per anrop, skickas som `?locale=` bara när
  det är satt.
- Samlingar: `getCollections`, `getEntries`, `getEntriesPage`, `getEntry` mot
  `…/collections[/key[/slug]]`.
- `requestInit(kind)` för ramverkens cache-inställningar, `previewToken` för
  förhandsgranskning, `clientName` för felmeddelanden i adaptrar.
- Hjälpare `text`, `image`, `block`, `seo`, `editable`; `defineConfig` med
  `collections`, `locales` och `defaultLocale`; `apiBase`.
- Webhook: `verifyWebhook`, `verifyWebhookDetailed`, `verifyRevalidateSecret`, `hashIp`.
- `sitecms-js/server`: `handleRevalidateWebhook`, `handlePreview`,
  `handlePreviewStart`, `handlePreviewStop`, `handleEvents`, `getPreviewToken`,
  `readPreviewState` — Web `Request` in, `Response` ut.
- `sitecms-js/preview`: protokoll v1 (konstanter, typer, `parsePanelMessage`),
  `verifyPreviewToken`, `safePreviewPath`, cookie-hjälpare, `previewFrameHeaders`.
- `sitecms-js/preview-client`: `startPreview()` i vanilla JS — overlay,
  klicka-för-att-redigera, `patch`/`refresh`/`highlight`/`overlays`, bar utanför iframe.
- `sitecms-js/analytics` och `sitecms-js/analytics-client`: `handleEvents` och
  `startAnalytics()` (inget i förhandsgranskning, på localhost, från webdriver
  eller bottar).
- CLI `sitecms` (även `sitecms-js`): `init` (generiskt), `sync`, `pull`,
  `check`, `doctor`. Varningen för låst sajt från sitecms-next 0.6.1 ingår.
  `sitecms-js/cli` exporterar `runCli` och hjälparna för adaptrar.
