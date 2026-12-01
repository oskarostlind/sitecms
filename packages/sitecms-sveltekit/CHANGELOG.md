# Ändringar i sitecms-sveltekit

## 0.1.1

Patch. Inga API-ändringar.

- Kräver `sitecms-js` ^0.1.1 (CLI:t): `init` sparar `CMS_API_URL` i `.env.local` när den
  inte är `https://sitecms.se`, tar med samlingarna när `sitecms.config` byggs från sajtens
  befintliga struktur, och varningen om låst panel länkar till den konfigurerade panelen.

## 0.1.0

Första versionen. Byggd ovanpå den ramverksoberoende kärnan `sitecms-js` (^0.1.0).

- `sitecms-sveltekit/server`: `sitecms(event, options?)` ger en typad klient (läser
  `CMS_API_KEY`/`CMS_API_URL`/`CMS_SITE`, preview-token ur requesten, `locale`);
  `sitecmsHandle` (och `createSitecmsHandle`) sätter `event.locals.sitecmsPreview` och
  `Content-Security-Policy: frame-ancestors` så att panelen får bädda in sajten;
  `sitecmsLayoutData` ger layouten förhandsgranskningens läge utan token.
- Färdiga endpoints att återexportera från `+server.ts`: `revalidate` (signerad webhook,
  valfri `onRevalidate`, deploy hook via `SITECMS_DEPLOY_HOOK_URL`, Vercel ISR-bypass via
  `SITECMS_ISR_BYPASS_TOKEN`), `events` (trafikpixeln, IP från `getClientAddress()`) och
  `preview` (`?token`/`?disable`, sätter `__prerender_bypass` när ISR-token finns).
  Fabriker: `createRevalidate`, `createEvents`, `createPreview`.
- Komponenter (Svelte 5): `SitecmsPreview` (`sitecms-sveltekit/preview`; laddar
  klientskriptet bara när förhandsgranskning är aktiv, `refreshAll` vid refresh — eller
  `invalidateAll` på Kit 2-versioner utan `refreshAll`, valt vid körning utan varningar —
  `ready` efter `afterNavigate`) och `SitecmsAnalytics` (`sitecms-sveltekit/analytics`).
- Hjälpare och typer i huvudingången: `text`, `image`, `block`, `seo`, `editable`,
  `defineConfig`. Inget importeras från SvelteKit där, så `sitecms.config.ts` kan läsas av Node.
- Paketet importerar inga virtuella SvelteKit-moduler. Miljövariabler: anrop → `configureSitecms({ env })`
  → `process.env`, lästa vid varje anrop och skickade till sitecms-js `env`-option (nyckel, adress,
  `CMS_SITE` och panelens origin räknas av kärnan). Trafikpixeln skickar `application/json`, så
  SvelteKits CSRF-skydd inte stoppar den bakom en proxy. `init` skriver hooken med `$app/env/private` (SvelteKit 3, tillsammans med
  `src/env.ts`) eller `$env/dynamic/private` (SvelteKit 2).
- CLI `sitecms-sveltekit` (`init`, `sync`, `pull`, `check`, `doctor`) via `runCli` i `sitecms-js/cli`.
  `init` skapar de tre endpoints, `hooks.server`, `src/env` (SvelteKit 3), `sitecms.config` och
  `prebuild`, och skriver aldrig över befintliga filer.
- Testat med SvelteKit 3.4 och 2.70.
- Dokumentation: README:n beskriver att sajten uppdateras när innehåll sparas eller publiceras (sajter med utkastläge skickar signalen vid publicering, inte vid sparat utkast).
