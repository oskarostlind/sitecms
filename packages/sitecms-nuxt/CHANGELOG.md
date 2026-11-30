# Ändringslogg

## 0.1.0

Första versionen.

- Nuxt-modul `sitecms-nuxt` (Nuxt 4) med inställningarna `apiUrl`, `analytics`, `preview`, `panelOrigins`, `frameHeaders` och `cacheSeconds`.
- Privat `runtimeConfig.sitecms`: API-nyckeln läses vid körning och når varken klientbunten, HTML:en eller serverpaketet.
- Composables: `useSitecmsContent`, `useSitecmsPosts`, `useSitecmsPost`, `useSitecmsEntries`, `useSitecmsEntry` (med `locale`).
- Server-utils: `useSitecms(event)` och `purgeSitecmsCache()`.
- Serverrutter: `/api/sitecms/revalidate` (signerad webhook, tömmer Nitro-cachen, valfri deploy hook via `SITECMS_DEPLOY_HOOK_URL`), `/api/sitecms/events` (trafikpixel) och `/api/sitecms/preview` (live-förhandsgranskning), samt interna datarutter för composables.
- Klientplugin för cookiefri trafikmätning och för live-förhandsgranskning (`refreshNuxtData`, `ready()` vid `page:finish`), samt `frame-ancestors`-header.
- Hjälpare från `sitecms-nuxt/helpers`: `text`, `image`, `block`, `seo`, `editable`, `hashIp`, `SitecmsError`, `defineConfig`.
- CLI `sitecms-nuxt` (`init`, `sync`, `pull`, `check`, `doctor`) ovanpå `sitecms-js`.
- `nuxt generate` stöds: serverfunktioner stängs av automatiskt, uppdatering sker via deploy hook.
