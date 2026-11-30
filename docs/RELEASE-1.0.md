# Release 1.0 — arkitekturkontrakt (beslutat 2026-11-30)

Sex funktioner i EN release (branch `release/1.0`, mergas först när allt är klart och e2e-verifierat):
utkast/publicering, versionshistorik, schemaläggning, flera språk, egna innehållstyper,
egna roller, fler ramverk. Self-hosting, plugins och GraphQL ingår INTE.

## Järnregler (gäller alla faser)

1. **Befintliga sajter får inte märka något.** Svaret från `GET …/content`, `…/posts`,
   `…/posts/[slug]`, `…/health` utan nya parametrar ska vara byte-kompatibelt med idag
   (nya fält får läggas till, inga tas bort eller byter betydelse). `sitecms-next` ≤ 0.6.x
   ska fungera mot servern utan ändring.
2. **Live-tabellerna är fortsatt sanningen för publicerat innehåll på standardspråket**
   (`blocks`, `posts`, `services`, `seo_meta`). Allt nytt läggs bredvid, inte i stället.
3. Varje ny skrivväg går genom billing-guarden (`requireSiteWrite`/`isSiteLocked`,
   docs/BILLING.md) OCH behörighetsguarden (fas 4). Inget nytt får fungera på en låst sajt
   utöver det BILLING.md redan tillåter.
4. Migrationer: `drizzle-manual/NNNN_*.sql`, idempotenta, additiva. Aldrig DROP/RENAME på
   befintliga kolumner i den här releasen.
5. Svensk UI-text, befintligt designsystem (docs/DESIGN.md), server actions-mönstret
   (docs/SELF-SERVICE.md). Inga nya npm-beroenden i panelen utan att motivera dem i fasrapporten.
6. Varje fas avslutas med: `tsc`, alla `test:*`, `next build`, nya enhetstester för rena regler,
   och e2e-scenarier i harnessen från fas 0 — gröna — plus en commit per fas.
7. Rör inte marknadssidor (`app/(publika)`, lib/pages, lib/compare, lib/guides) förrän fas 6.

## Fas 0 — e2e-harness

`npm run e2e` startar en lokal Postgres (driver `DATABASE_DRIVER=pg`, se lib/db/index.ts),
kör migrationerna, seedar en testsajt + konton (admin, ägare, redaktör), bygger och startar
panelen på en ledig port, startar en minimal kundsajt (Next.js-fixture som använder
`packages/sitecms-next` från arbetskatalogen) och kör Playwright (redan devDependency).
Scenarier skrivs som små filer under `e2e/`. Baslinje: inloggning, redigera block → syns på
kundsajten, inlägg skapa/publicera, medlemsinbjudan, låst sajt (billing), schema-sync via CLI.
Utan Stripe-nycklar. Ska gå att köra i en ren container utan nätverk utöver npm-registret.

## Fas 1 — utkast, publicering, versionshistorik, schemaläggning

**Enheter** (`entity_type`): `page` (alla block på en sida som en enhet), `post`,
`services` (hela listan för sajten), `seo` (per page_slug), senare `entry` (fas 2).

Nya tabeller:
- `content_drafts (id, site_id, entity_type, entity_id, locale, data jsonb, base_revision_id,
  updated_by, updated_at, scheduled_at, scheduled_by)` — unik `(site_id, entity_type, entity_id, locale)`.
  `data` har samma form som revisionens.
- `content_revisions (id, site_id, entity_type, entity_id, locale, data jsonb, kind, created_by,
  created_by_email, created_at)` — `kind`: `publish | direct | scheduled | restore | import`.
  En revision = ögonblicksbild av enhetens publicerade läge EFTER händelsen. Behåll de 50 senaste
  per enhet och allt yngre än 90 dagar (rensas i dagliga cronen).
- `sites.draft_mode boolean not null default false`. Migrationen sätter inget på befintliga
  sajter; `createSite` sätter `true` för nya. Växlas av ägaren under Inställningar.

Beteende:
- `draft_mode = false`: Spara skriver live som idag + en revision (`direct`). Ingen utkastrad.
- `draft_mode = true`: Spara skriver bara `content_drafts`. Sparraden visar "Utkast sparat ·
  Publicera · Schemalägg · Förkasta". Publicera = transaktion: applicera på live-tabellerna,
  skriv revision, ta bort utkastet, skicka revalidate-webhooken (som idag). Sidlistan och
  översikten visar märket "Utkast" / "Schemalagd 20 dec 08:00".
- Schemaläggning: `scheduled_at` på utkastet (svensk tid i UI, UTC i DB, minst 2 min fram, högst
  1 år). Publiceras av `GET /api/cron/publish` (CRON_SECRET, var 5:e minut i vercel.json) OCH
  lat: varje anrop till content-/posts-API:t och varje panelladdning för sajten publicerar
  förfallna utkast först (billig indexerad fråga, max 20 per anrop). Går cronen inte att köra
  så ofta på Vercel-planen ska lat publicering + dagliga cronen räcka för korrekthet.
  En låst sajt publicerar INTE schemalagda utkast (de ligger kvar och markeras "väntar – sajten är låst").
- Inlägg: `posts.published` finns kvar och betyder "syns på sajten". Utkast för ett redan
  publicerat inlägg ändrar inte det publicerade förrän Publicera. Nytt inlägg i draft_mode
  skapas opublicerat. Schemalagd publicering av inlägg sätter `published=true, published_at`.
- Live-förhandsgranskningen (docs/LIVE-PREVIEW.md) visar utkastet: preview-sessionens underlag
  är utkast ovanpå live, osparade ändringar ovanpå det.
- Versionshistorik: knapp "Historik" på sida, inlägg, tjänster, SEO och (fas 2) poster. Lista
  (vem, när, typ), fältvis jämförelse mot nuvarande, "Återställ den här versionen" → i
  draft_mode skapas ett utkast, annars publiceras direkt med revision `restore`.
- Befintliga "Ångra" (audit-snapshot) ska fortsätta fungera och får byggas om ovanpå revisioner
  om beteendet är oförändrat för användaren.
- Samtidighet: publicering kontrollerar `base_revision_id` mot senaste revisionen; har någon
  annan publicerat emellan → visa konflikt med val "Publicera ändå" / "Visa skillnad".
- Audit: `content.draft_saved` (högst en per enhet och 10 min), `content.published`,
  `content.scheduled`, `content.schedule_canceled`, `content.draft_discarded`, `content.restored`.

## Fas 2 — egna innehållstyper (samlingar)

Deklareras i kundsajtens `sitecms.config` (SCHEMA_VERSION höjs, v1 accepteras fortfarande):
```ts
collections: [{
  key: "medarbetare", label: "Medarbetare", singular: "Medarbetare",
  titleField: "namn", slug: true, sortable: true,
  fields: [{ key: "namn", type: "text", label: "Namn", required: true }, …]
}]
```
Fälttyper: `text, richtext, image, number, boolean, date, select (options), url`.
Gränser: 20 samlingar, 30 fält, 2 000 poster per samling.

Tabeller: `collections (id, site_id, key, label, singular, title_field, has_slug, sortable,
fields jsonb, sort_order, …)` unik `(site_id, key)`; `entries (id, site_id, collection_id, slug,
data jsonb, sort_order, published, published_at, …)` unik `(collection_id, slug)` när slug finns.
Schema-sync skapar/uppdaterar samlingar; kundens poster skrivs aldrig över; fält som försvinner
ur deklarationen döljs men datat ligger kvar (orphans rapporteras, `--prune` tar bort).

API (nya routes, båda varianterna key/slug): `GET …/collections` (lista samlingar),
`GET …/collections/[key]` (publicerade poster, sorterade; `?limit&offset`), `GET …/collections/[key]/[slug|id]`.
Richtext levereras med `html`, bilder med `alt`, precis som block.
Panel: en menyrad per samling under Innehåll; lista (sök, dra-och-släpp när sortable), skapa,
redigera med samma fältkomponenter som block, radera. Utkast/publicera/historik/schemaläggning
från fas 1 gäller poster (`entity_type = entry`).

## Fas 3 — flera språk

- `sites.default_locale text not null default 'sv'`, `sites.locales text[] not null default '{sv}'`.
  Ägaren lägger till/tar bort språk under Inställningar (BCP-47, högst 10).
- Standardspråket ligger kvar i live-tabellerna. Översättningar publiceras i
  `content_translations (id, site_id, entity_type, entity_id, locale, data jsonb, updated_at)`
  unik `(site_id, entity_type, entity_id, locale)`. Utkast och revisioner har redan `locale`.
- Översättbart: blockvärden + alt, inläggets titel/utdrag/brödtext/omslagsbildens alt (slug delas),
  tjänsters titel/beskrivning/pris, SEO titel/beskrivning, text/richtext/select-etikett-fält i poster.
  Icke översättbart (delas): bilder (URL), nummer, datum, boolean, ordning, synlighet.
- API: `?locale=en` på content/posts/collections. Saknas en översättning för ett fält faller det
  tillbaka på standardspråket (svaret anger `locale`, `locales`, `defaultLocale` och per block
  `fallback: true` när värdet är lånat). Utan parameter = exakt som idag. Okänt språk → 400.
- Panel: språkväljare i redigeringsvyerna när sajten har fler än ett språk; standardspråkets
  text visas som referens bredvid; översikt "X av Y fält översatta" per sida och språk.
- Live-förhandsgranskning och SEO-poäng: standardspråket (poängen) respektive valt språk (preview).

## Fas 4 — egna roller

- Fasta roller kvar: `owner`, `editor` (editor = alla innehållsbehörigheter + publicera).
- `site_roles (id, site_id, name, description, permissions jsonb, created_at, updated_at)` unik
  `(site_id, lower(name))`, högst 20 per sajt. `memberships.custom_role_id uuid null → site_roles`
  (ON DELETE: medlemmen faller tillbaka till `editor`? NEJ — radering av en roll som används
  blockeras; ägaren måste flytta medlemmarna först).
- Behörigheter (allt-eller-inget per rad om inget annat sägs):
  `pages.edit` (alla eller lista av page-slugs), `posts.edit`, `services.edit`, `seo.edit`,
  `media.manage`, `collections.edit` (alla eller lista av samlingsnycklar), `content.publish`
  (utan den kan rollen bara spara utkast och begära publicering — kräver draft_mode, annars
  varnar rollformuläret), `quotes.view`, `quotes.manage`, `traffic.view`, `history.restore`.
  Ägarsaker (inställningar, medlemmar, roller, integration, struktur, abonnemang) går ALDRIG
  att dela ut via egen roll.
- En central `can(access, permission, target?)` (ren, testad) + `requirePermission(siteId, …)`.
  Varje action och varje panelsida byter från dagens guard till rätt behörighet. Menyn döljer
  det rollen inte får. Inbjudan och rollbyte väljer bland Ägare, Redaktör och sajtens egna roller.
- "Begär publicering": en medlem utan `content.publish` markerar utkastet; ägare/redaktörer med
  publiceringsrätt ser det i översikten och får mejl (Resend, ett per enhet och timme).

### Så blev det (fas 4, grunden — branch `fas4`)

Byggt i den här grenen; det som kräver fas 1:s nya spar-actions kopplas in vid integrationen
(tabellen "Integration med fas 1/2" nedan).

- **Migration `drizzle-manual/0016_site_roles.sql`** (idempotent, additiv): `site_roles`
  (unik `(site_id, lower(name))`, CHECK att `permissions` är ett objekt), `memberships.custom_role_id`
  och `auth_tokens.custom_role_id`. Båda har en **sammansatt** främmande nyckel
  `(custom_role_id, site_id) → site_roles(id, site_id)` med `ON DELETE NO ACTION`: en roll från sajt A
  kan inte ens lagras på ett medlemskap/en inbjudan i sajt B, och en roll som används går inte att
  radera. CHECK `custom_role_id IS NULL OR role = 'editor'` (en ägare har alltid allt). Att radera en
  hel sajt fungerar som förut (NO ACTION kontrolleras i slutet av satsen). `publish_requests`
  (samma nyckel som `content_drafts` + `last_notified_at`) för "Begär publicering".
- **`lib/permissions` (ren, inga importer)**: `PERMISSION_KEYS` exakt enligt listan ovan,
  `validatePermissions` (strikt, för skrivningar: okända nycklar och ägarsaker kastar, max 200 mål,
  max 16 kB), `parsePermissions` (tolerant, för läsning: slänger allt okänt), `resolveAccess`
  (admin → ägare överallt; ägare → allt; redaktör utan egen roll → alla 11 behörigheter, dvs. precis
  vad redaktörer kan idag; egen roll → rollens), `can(access, permission, target?)`,
  `OWNER_CAPABILITIES` (settings, members, roles, integration, structure, billing — aldrig via egen
  roll), svenska etiketter/förklaringar, regler för spara/publicera/återställa/begär publicering och
  rollformulärets varning. `quotes.manage` kräver `quotes.view`.
  **`can` utan target för `pages.edit`/`collections.edit` betyder "minst något mål"** — bara för meny
  och listvyer; actions skickar alltid target.
- **`lib/permissions/guard.ts`**: `getSiteAccess(user, siteId)` → `{ user, siteRole, isOwner, isAdmin,
  customRole, permissions }` (rollen joinas med `site_roles.site_id = memberships.site_id`;
  `custom_role_id` utan hittad roll ger inga behörigheter, aldrig redaktörens),
  `requirePermission` / `requireAnyPermission` (redirect `?error=forbidden-permission`),
  `requireWritePermission` (behörighet + `isSiteLocked` i samma anrop), `checkWritePermission` /
  `checkUploadPermission` (utan redirect, för actions som returnerar resultat och API-routes),
  färdiga hjälpare för integrationen (`requirePageEdit`, `requirePageEditById`, `requirePageViewById`,
  `requirePostEdit`, `requireServicesEdit`, `requireSeoEdit`, `requireMediaManage`,
  `requireCollectionEdit`, `requireEntityWrite(siteId, entity, "save"|"publish"|"restore"|"discard",
  draftMode)`), `getCustomRoleNav` (menyn), `readDraftMode` / `readCollections` (rå SQL i try/catch
  tills fas 1/2 är sammanslagna — byt mot `sites.draftMode` / tabellen `collections`).
  `lib/guard.ts` är orörd.
- **Roller-UI** `/admin/sites/[siteId]/roller` (+ `/ny`, `/[roleId]`), bara ägare/admin: lista,
  skapa, redigera (namn, beskrivning, kryssrutor med förklaring, alla/valda sidor och samlingar),
  varning när rollen får redigera men inte publicera på en sajt utan utkastläge, radera (blockerat
  när rollen används — visar medlemmar och väntande inbjudningar). Högst 20. Menyrad "Roller".
  Actions i `lib/actions/roles.ts` via `requireSiteOwnerWrite`; formuläret läses av
  `permissionsFromForm` (`lib/permissions/form.ts`) som bara känner till `perm.*`, `scope.*`,
  `target.*` och filtrerar mål mot sajtens sidor/samlingar. Audit `roles.create|update|delete`.
- **Medlemmar**: inbjudan och rollbyte väljer bland Ägare, Redaktör och egna roller
  (`owner | editor | custom:<uuid>`, `parseRoleChoice`). Rollen slås alltid upp med `site_id`
  (`findSiteRole`). Inbjudningstoken bär `custom_role_id` och accept skapar medlemskapet med den;
  "Skicka om" behåller rollen och faller aldrig tillbaka på redaktör. Medlemslistan, väntande
  inbjudningar, `/invite` och mejlet visar rollnamnet. Säkerhetsventilen (ta bort medlem,
  återkalla inbjudan på låst sajt) oförändrad.
- **Tillämpat nu**: Media (`media.manage`; `deleteMedia` med billing), `POST /api/upload`
  (`media.manage` eller någon innehållsbehörighet — bildfälten laddar upp där), Förfrågningar
  (`quotes.view`; status/radera `quotes.manage`, ingen billing som förut), SEO & Trafik (sidan:
  `seo.edit` eller `traffic.view`; trafikdelen laddas bara med `traffic.view`, poäng/lista med
  `seo.edit`), översikten (statistik, förslag, genvägar och trafikdata efter behörighet, meddelande
  för `forbidden-permission`), menyn (döljer rader för egna roller; ägarsaker som förut).
- **Begär publicering** (grund): `canRequestPublish`, `publishRequestRecipients`,
  `publishRequestMailDue`, mejlmallen `publishRequestEmail` (lib/emails.ts) och
  `notifyPublishRequest` / `clearPublishRequest` / `listPublishRequests`
  (`lib/permissions/publish-request.ts`, atomisk spärr: ett mejl per enhet och timme).
- Tester: `npm run test:permissions` (64).

**Beslut värda att känna till**
- Redaktör = alla 11 behörigheter (inklusive förfrågningar, trafik och återställ) — så märker
  befintliga redaktörer ingenting.
- Utan utkastläge kräver Spara även `content.publish` (`canSaveEntity`) — annars vore
  "får inte publicera" verkningslöst. Rollformuläret varnar.
- Aktivitetsloggen (sidan och översiktens "Senaste aktivitet") visas för alla medlemmar som förut;
  `detail` kan nämna namn från förfrågningar.

**Integration med fas 1/2 — action/sida → behörighet** (lägg in vid sammanslagningen; varje
skrivande rad ska gå via `requireWritePermission`/`requireEntityWrite` så billing följer med):

| Action / sida | Behörighet + target |
|---|---|
| `pages/page.tsx` (lista) | `requirePermission(siteId, "pages.edit")`; filtrera listan med `hasPermission(a, "pages.edit", page.slug)` |
| `pages/[pageId]/page.tsx` | `requirePageViewById(siteId, pageId)` |
| `updateBlocks` / spara sida (utkast eller live) | `requireEntityWrite(siteId, {type:"page", pageSlug}, "save", draftMode)` (slug via `requirePageEditById` eller uppslag med site_id) |
| `startPreviewSession` / `setPreviewOverrides` | `requirePageEditById` (eller `checkPermission` med `canEditAnyContent` om sessionen inte är sidbunden) |
| `posts/page.tsx`, `posts/new`, `posts/[postId]` | `requirePermission(siteId, "posts.edit")` |
| `savePost`, `deletePost` | `requireEntityWrite(siteId, {type:"post"}, "save", draftMode)` (radera: `requirePostEdit`) |
| `services/page.tsx` | `requirePermission(siteId, "services.edit")` |
| `createService`, `updateService`, `deleteService`, `moveService` | `requireEntityWrite(siteId, {type:"services"}, "save", draftMode)` |
| `seo/[seoId]/page.tsx` | `requirePermission(siteId, "seo.edit")` |
| `createSeoMeta`, `updateSeoMeta`, `deleteSeoMeta` | `requireEntityWrite(siteId, {type:"seo"}, "save", draftMode)` |
| `runSeoScoreNow` | oförändrad (`requireSiteOwnerWrite`) |
| Publicera / Schemalägg / Avbryt schemaläggning (alla enheter) | `requireEntityWrite(…, "publish", draftMode)`; efter publicering `clearPublishRequest(...)` |
| Förkasta utkast | `requireEntityWrite(…, "discard", draftMode)`; sedan `clearPublishRequest(...)` |
| Historik: lista/jämför | `requirePermission(siteId, <entityPermission(entity)>)` |
| Historik: återställ | `requireEntityWrite(…, "restore", draftMode)` |
| `undoActivity` (Ångra) | behörigheten för enheten som undo_data gäller + `history.restore`, via `requireEntityWrite(…, "restore", draftMode)` |
| "Begär publicering"-knappen (sparraden i draft_mode) | visas när `canRequestPublish(access, entity, draftMode)`; action: `requireEntityWrite(…, "save", true)` + kontroll `canRequestPublish` → `notifyPublishRequest({...})` |
| Översiktens lista "Väntar på publicering" | `listPublishRequests(siteId)`, visas för den som `can(access, "content.publish")`, filtrera per enhet med `canPublishEntity` |
| Samlingar: meny/lista/poster (fas 2) | `requirePermission(siteId, "collections.edit", key)`; skriv: `requireEntityWrite(siteId, {type:"entry", collectionKey}, …)`; menyraden per samling döljs med `can(access, "collections.edit", key)` |
| Språkväljaren (fas 3) | samma behörighet som enheten; inget eget |
| Inställningar → utkastläge (fas 1) | ägarsak, `requireSiteOwnerWrite` (oförändrat) |

## Fas 5 — fler ramverk

- `packages/sitecms-js` (ny, noll beroenden): klient (`createSitecms`, getContent/getPosts/
  getPost/getEntries/getEntry/health, `locale`-stöd), typer, hjälpare (`text/image/block/seo`),
  `defineConfig`, webhook-verifiering, offertförfrågningar, `hashIp`, förhandsgranskningens
  protokoll + en ramverksoberoende klientskript-modul, analytics-klient (vanilla), CLI
  `npx sitecms` (`init` generiskt, `sync`, `doctor`).
- `packages/sitecms-next` byggs om ovanpå `sitecms-js` med OFÖRÄNDRAT publikt API (alla 80+
  befintliga tester ska gå igenom oförändrade) + nytt: `locale`, `getEntries`, `getEntry`,
  `collections` i config. Version 0.7.0.
- `packages/sitecms-astro`, `packages/sitecms-nuxt`, `packages/sitecms-sveltekit`: `init`
  (env, config, webhook-/revalidate-endpoint eller deploy hook för statiska byggen,
  events-endpoint, preview-endpoint), analytics-komponent, `editable()`-attribut och
  live-förhandsgranskning i SSR-läge, exempel i README. Version 0.1.0.
- Varje paket: egna tester + en fixture-app under `e2e/fixtures/<ramverk>` som byggs och körs
  mot den lokala panelen i `npm run e2e` (hämtar innehåll, visar en ändring efter publicering).
- Publicering: `.github/workflows` utökas till alla paket (samma mönster: publicera när
  versionen inte finns på npm). Publicera ingenting härifrån.

## Fas 6 — dokumentation och marknadssidor

`/docs`, `llms.txt`, `llms-full.txt`, integrations-snippets, README:er, CHANGELOG, guider och
jämförelsesidor uppdateras så varje påstående stämmer med vad som nu finns (särskilt "ett språk",
"bara Next.js", "ingen versionshistorik"). `lib/site-facts.ts` är källan för nyckelfakta.

## Slutkontroll

Oberoende granskning (agent som inte sett koden skrivas) av säkerhet (behörighet × billing ×
tenant-isolering på varje ny route/action), datamodell och bakåtkompatibilitet. Full `npm run e2e`.
Efter merge: rökprov i produktion på sajten "E2E Test (kan raderas)".
