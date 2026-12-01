# Ändringar i sitecms-next

## 0.7.1

Patch för Next.js 16 med `cacheComponents` (standard i `create-next-app`). Inga API-ändringar.

- `<SitecmsAnalytics />` lägger klientkomponenten i en egen `<Suspense fallback={null}>`.
  Med `cacheComponents: true` stoppade annars `usePathname()` förrenderingen av varje
  dynamisk route i layouten (`usePathname() in a Client Component outside of <Suspense>`),
  även när sidan själv låg i Suspense. Komponenten renderar ingen markup, så inget ändras
  i Next.js 14–15 eller utan `cacheComponents`.
- README: avsnitt om `cacheComponents` (`"use cache"` + `cacheTag("sitecms")` runt
  hämtningen, så att revalidate-routen fortfarande tömmer cachen).
- Kräver `sitecms-js` ^0.1.1 (CLI:t): `init` sparar `CMS_API_URL` i `.env.local` när den
  inte är `https://sitecms.se`, tar med samlingarna när `sitecms.config` byggs från sajtens
  befintliga struktur, och varningen om låst panel länkar till den konfigurerade panelen.

## 0.7.0

Byggt ovanpå den nya ramverksoberoende kärnan `sitecms-js` (0.1), med
oförändrat publikt API: samma exporter från alla subpaths, samma svar från
routerna och samma CLI-utskrifter. Allt nytt är additivt.

- Förhandsgranskning på valt språk (sitecms 1.0): preview-routen sparar
  panelens `?locale=` i cookien `sitecms_preview_locale`; i draft mode läser
  `getContent()` den (option `previewLocale` för att ersätta eller stänga av)
  och hämtar innehållet på det språket, inklusive utkast på språket. Anropets
  egen `locale` vinner. Äldre paket ignorerar parametern.
- Nytt beroende: `sitecms-js@^0.1.0` (samma repo, inga egna beroenden). Klienten,
  hjälparna, webhook-verifieringen, `hashIp`, preview-protokollet, overlayn i
  `<SitecmsPreview />`, trafikpixelns regler och CLI-motorn kommer därifrån;
  kvar här är det Next-specifika (cache-taggar, draft mode, React-komponenterna,
  `revalidateTag`, routerna som `init` skapar).
- Trafikpixeln skickar fortfarande `text/plain` (uttryckligen; kärnans standard är
  `application/json`), så befintliga sajter ser exakt samma anrop.
- `locale`: `createSitecms({ locale: "en" })` eller per anrop
  `getContent({ locale })`, `getPosts({ locale })`, `getPost(slug, { locale })`.
  Skickas som `?locale=` bara när det är satt.
- Samlingar: `getEntries(key, { limit, offset, locale })`, `getEntry(key, slugOrId)`
  (null vid 404), `getCollections()`, och på klienten även `getEntriesPage()`.
  Nya typer `Entry`, `EntryValue`, `EntryList`, `Collection`, `CollectionField`, …
- `sitecms.config`: `collections` och `locales`/`defaultLocale` i `SitecmsConfig`
  (`version?: 1 | 2`). `sync` skickar schemaversion 2 när `collections` används,
  annars 1 som förut.
- `Content` kan ha `locale`, `locales`, `defaultLocale`; `Block` kan ha `fallback`.
- Nytt kommando `sitecms-next doctor`: Node, paketet, nyckeln, configen,
  anslutningen och webhooken i ett svep.
- Kräver en sitecms-server med stöd för språk/samlingar för att de nya anropen
  ska ge svar; befintliga anrop påverkas inte.
- Dokumentation: README:n beskriver att sajten uppdateras när innehåll sparas eller publiceras (sajter med utkastläge skickar signalen vid publicering, inte vid sparat utkast).

## 0.6.1

Patch: tydlig varning när sajtens panel är låst, pris i README och bättre metadata på npm. Inga API-ändringar.

- `sitecms-next sync` (och `init`, som kör sync, samt `prebuild`): svarar servern
  `locked: true` (kontot som äger sajten saknar aktivt abonnemang, inget skrevs)
  skrivs en varningsruta i stället för raden "Skapade 0 sidor": panelen är låst,
  inga fält synkades, sajten visar sparat innehåll, länk till
  https://sitecms.se/admin/abonnemang. Serverns `message` används om den finns.
  Exit-kod 0 även med `--strict`, så kundens bygge aldrig bryts. Äldre servrar
  utan fältet beter sig som förut.
- README: engelskt stycke överst, nytt avsnitt "Pris" (30 dagar gratis, planer, ingen moms,
  vad som händer utan abonnemang).
- package.json: engelsk + svensk `description`, `homepage` https://sitecms.se, fler keywords.
- Underhåll: prisraden under "Pris" i README är skriven för hand ur
  `lib/billing/plans.ts` i sitecms-repot (Solo 149 kr, Studio 499 kr, Byrå 1 490 kr per
  månad; 30 dagars provperiod). Ändras `plans.ts` måste prisraden i README uppdateras
  (och en ny patchversion publiceras för att npm-sidan ska visa det).

## 0.6.0

Trafik: egen cookiefri pixel som visar besökare, sidvisningar, sidor, källor,
länder och enheter i panelen under "SEO & Trafik". Allt är additivt — sajter
som inte lägger till routen och komponenten fungerar exakt som med 0.5.

- Ny subpath `sitecms-next/analytics`: `POST` (route för
  `app/api/sitecms/events/route.ts`), `createAnalyticsRoute(options?)`,
  `<SitecmsAnalytics />` (async serverkomponent för layouten, renderar null i
  förhandsgranskningen) och `ANALYTICS_ROUTE_PATH`.
- Ny subpath `sitecms-next/analytics-client` (`"use client"`): klienten som
  skickar `{ p, r, q }` vid mount och vid byte av pathname (`sendBeacon`,
  annars `fetch keepalive`), plus de rena hjälpfunktionerna `shouldTrack()` och
  `utmQuery()`. Skippar `localhost`, `navigator.webdriver` och dubbletter.
- Routen fyller på `ua`, `ip` (x-forwarded-for/x-real-ip) och `c`
  (x-vercel-ip-country/cf-ipcountry) och skickar vidare till `…/events` med
  `x-api-key`. Svarar alltid 204 till webbläsaren; utan `CMS_API_KEY` skickas
  inget vidare. sitecms lagrar bara dagsaggregat — aldrig IP, user agent
  eller råevents, inga cookies.
- `sitecms-next init` skapar även `app/api/sitecms/events/route.ts` (om den
  saknas) och skriver ut raden för layouten. Projekt med sitecms-next 0.5
  eller äldre uppgraderas till ^0.6.
- Fortfarande noll runtime-beroenden.

## 0.5.0

Offertförfrågningar: sajtens formulär skickas till sitecms (panelen under
Förfrågningar + mejl), med bilagor. Allt är additivt — sajter som inte använder
funktionerna fungerar exakt som med 0.4.

- `submitQuoteRequest(input, options?)` — `POST …/quote-requests` med
  `x-api-key` och `cache: "no-store"` → `{ id, emailStatus }`. Finns som
  standardexport (läser env) och på klienten från `createSitecms()`. Bara på
  serversidan: i webbläsaren kastas ett tydligt fel så att nyckeln aldrig läcker.
- `uploadQuoteAttachment(file, name, options?)` — laddar upp en bilaga
  (jpg/png/webp/heic/pdf, max 10 MB) → `{ url, name, contentType, size }`, som
  skickas i `attachments` på förfrågan.
- `hashIp(ip, salt)` — SHA-256 hex av `salt:ip` via Web Crypto, så att alla
  sajter skapar `ipHash` på samma sätt.
- `SitecmsError` har nu `fields: Record<string, string>` — fältfel på svenska
  vid HTTP 400. Vid 429 (och 413) är `message` serverns svenska meddelande,
  redo att visas för kunden. Nätverksfel → `SitecmsError` med `status: 0`.
- Nya typer: `QuoteRequestInput` (alla fält, nya som valfria: `customerType`,
  `budget`, `rot`, `postalCode`, `source`, `attachments`, `extra`),
  `QuoteRequestResult`, `QuoteAttachment`, `QuoteCustomerType`,
  `QuoteRequestOptions`, `QuoteAttachmentOptions`.
- README: avsnittet "Offertförfrågningar" med en komplett server action
  (honeypot, tidsfälla, bilagor, fältfel).
- Fortfarande noll runtime-beroenden.

## 0.4.0

Live-förhandsgranskning: sajten visas i en iframe i panelen och uppdateras
medan kunden skriver, innan något sparas. Allt är additivt — sajter som inte
lägger till routen och komponenten fungerar exakt som med 0.3.

- Ny subpath `sitecms-next/preview`: `GET` (route för
  `app/api/sitecms/preview/route.ts`), `createPreviewRoute(options?)`,
  `<SitecmsPreview />` (async serverkomponent för layouten),
  `previewFrameHeaders(panelOrigins?)` (CSP `frame-ancestors` för `next.config`),
  `isPreview()` och `safePreviewPath()`.
- Ny subpath `sitecms-next/preview-client` (`"use client"`): klientkomponenten
  som `<SitecmsPreview />` renderar — hover-ramar, klicka-för-att-redigera och
  postMessage-protokollet (v1) mot panelen.
- `editable(page, key)` i `sitecms-next` → `{ "data-sitecms": "page:key" }`.
- `getContent()` / `client.getContent()` är preview-medvetna: i draft mode med
  cookien `sitecms_preview` hämtas innehåll med osparade ändringar
  (`x-sitecms-preview`, `cache: "no-store"`). Vid 401/fel används vanligt
  innehåll. `next/headers` läses bara i serverkomponenter och route handlers,
  och `cookies()` bara när draft mode är på — statiska sidor förblir statiska.
  Ny option `createSitecms({ previewToken })`.
- `Content` har det valfria fältet `preview: true` när innehållet kommer från
  en förhandsgranskning.
- `sitecms-next init` skapar även `app/api/sitecms/preview/route.ts` (om den
  saknas) och skriver ut stegen för layouten, `editable()` och frame-headers.
  Projekt med sitecms-next 0.3 eller äldre uppgraderas till ^0.4.
- `react >=18` som valfri peer dependency. Fortfarande inga runtime-beroenden.

## 0.3.0

- Nyckelbaserade routes (`/api/v1/site/…`): `CMS_API_KEY` räcker, `CMS_SITE`
  och `CMS_API_URL` är valfria.
- Signerade webhooks (`x-sitecms-signature`), `verifyWebhook` och
  `verifyWebhookDetailed`.
- `npx sitecms-next init`, `check` och sajtens adress vid `sync`.
