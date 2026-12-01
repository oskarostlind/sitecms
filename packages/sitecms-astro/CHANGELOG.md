# Changelog

## 0.1.1

Patch. Inga API-ändringar.

- Revalidate-routen skriver förklaringen till serverloggen (`console.error`) när den svarar
  500 (statisk sajt utan deploy hook) eller 502 (deploy hooken svarade fel). Panelens felrad
  visar för 5xx bara "Svarade HTTP 500 … kolla dess loggar", och loggen var tom. Bara
  hookens värdnamn loggas, aldrig URL:en.
- `init` i Astros minimal-mall (`defineConfig({})`): `integrations: [sitecms()],` hamnar på
  en egen rad med `})` på nästa, i stället för `integrations: [sitecms()],});`.
- Dokumentation: `getStaticPaths` med `output: "server"` kräver `export const prerender = true`,
  och felraden i panelen för en statisk sajt utan deploy hook beskrivs som den ser ut.
- `init`: finns det bara samlingar (inga sidor) i sitecms byggs `sitecms.config` från sitecms
  i stället för att gissas ur koden.
- Kräver `sitecms-js` ^0.1.1 (CLI:t): `init` sparar `CMS_API_URL` i `.env.local` när den
  inte är `https://sitecms.se`, tar med samlingarna när `sitecms.config` byggs från sajtens
  befintliga struktur, och varningen om låst panel länkar till den konfigurerade panelen.

## 0.1.0

Första versionen.

- Klient: `getContent`, `getPosts`, `getPost`, `getCollections`, `getEntries`, `getEntriesPage`,
  `getEntry`, `health`, `submitQuoteRequest`, `uploadQuoteAttachment`, `createSitecms`, med `locale`
  och valfri minnescache (`cacheSeconds` / `SITECMS_CACHE_SECONDS`, kärnans läscache).
  Förhandsgranskningens token tas från `request` eller från middlewarens kontext och skickas per
  anrop (en delad klient). Typerna följer serverns svar (`CollectionSummary`, `EntryList`, …).
- Rutterna och middlewaren läser `locals.runtime.env` (Cloudflare) eller en egen `env` före
  `process.env`, vid varje anrop; panelens origin för `frame-ancestors` räknas vid körning.
- Trafikpixeln skickar `application/json`, så Astros origin-kontroll inte stoppar den bakom en proxy.
- Hjälpare: `text`, `image`, `block`, `seo`, `editable`, `defineConfig`, `isPreview`.
- Integration `sitecms()` (`sitecms-astro/integration`): injicerar `/api/sitecms/revalidate`,
  `/api/sitecms/events` och `/api/sitecms/preview` när det finns en adapter (eller i `astro dev`),
  middleware för förhandsgranskning, klientskript för trafik och förhandsgranskning, och läser `.env`
  till `process.env` i dev och build.
- Revalidate: signaturkontroll, töm cache, anropa deploy hook (`SITECMS_DEPLOY_HOOK_URL`); tydligt fel för
  statisk utdata utan hook.
- `<SitecmsAnalytics />` som alternativ till automatisk injicering.
- CLI `sitecms-astro`: `init` (inkl. `astro.config`), `sync`, `check`, `pull`, `doctor`.
- Testat mot Astro 7.4.13 (fullt) samt 5.18.2 och 6.4.8 (bygge och rökprov, delvis).
- Dokumentation: README:n beskriver att sajten uppdateras när innehåll sparas eller publiceras (sajter med utkastläge skickar signalen vid publicering, inte vid sparat utkast).
