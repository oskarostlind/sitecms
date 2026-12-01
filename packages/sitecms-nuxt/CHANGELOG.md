# Ändringslogg

## 0.1.1

Patch. Inga API-ändringar.

- Kräver `sitecms-js` ^0.1.1 (CLI:t): `init` sparar `CMS_API_URL` i `.env` när den inte är
  `https://sitecms.se`, tar med samlingarna när `sitecms.config` byggs från sajtens
  befintliga struktur, och varningen om låst panel länkar till den konfigurerade panelen.
- README: menyraden heter "SEO & Trafik" (stod "SEK & Trafik").

## 0.1.0

Första versionen.

- Nuxt-modul `sitecms-nuxt` (Nuxt 4) med inställningarna `apiUrl`, `analytics`, `preview`, `panelOrigins`, `frameHeaders` och `cacheSeconds`.
- Privat `runtimeConfig.sitecms`: API-nyckeln läses vid körning och når varken klientbunten, HTML:en eller serverpaketet.
- Composables: `useSitecmsContent`, `useSitecmsPosts`, `useSitecmsPost`, `useSitecmsEntries`, `useSitecmsEntry` (med `locale`).
- Server-utils: `useSitecms(event)` och `purgeSitecmsCache()`.
- Serverrutter: `/api/sitecms/revalidate` (signerad webhook, tömmer Nitro-cachen, valfri deploy hook via `SITECMS_DEPLOY_HOOK_URL`), `/api/sitecms/events` (trafikpixel) och `/api/sitecms/preview` (live-förhandsgranskning), samt interna datarutter för composables.
- Klientplugin för cookiefri trafikmätning och för live-förhandsgranskning (`refreshNuxtData`, `ready()` vid `page:finish`), samt `frame-ancestors`-header som servermiddlewaren sätter vid körning (origin ur `runtimeConfig`/`CMS_API_URL` i servermiljön, inte vid bygget).
- Datarutterna delar en klient per nyckel och skickar förhandsgranskningens token per anrop.
- Hjälpare från `sitecms-nuxt/helpers`: `text`, `image`, `block`, `seo`, `editable`, `hashIp`, `SitecmsError`, `defineConfig`.
- CLI `sitecms-nuxt` (`init`, `sync`, `pull`, `check`, `doctor`) ovanpå `sitecms-js`: nyckeln sparas i `.env` (Nuxt läser inte `.env.local`) och `init` lägger `sitecms-nuxt sync` i både `prebuild` och `pregenerate`.
- `nuxt generate` stöds: serverfunktioner stängs av automatiskt, uppdatering sker via deploy hook.
- Dokumentation: README:n beskriver att sajten uppdateras när innehåll sparas eller publiceras (sajter med utkastläge skickar signalen vid publicering, inte vid sparat utkast).
