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

**Så fungerar harnessen (implementerad):** `embedded-postgres` (riktig PG 18, pinnad i `e2e/package.json` med eget lås — inte i rotens beroenden; installeras av harnessen första gången) →
bas-schema via `drizzle-kit export --sql` + `drizzle-manual/` via `scripts/migrate.ts` (pg-läge) → `e2e/seed.ts`
(slumpade lösenord/nycklar) → `next build`/`next start` av panelen → fixturen i `e2e/fixtures/next` →
10 scenarier i `e2e/scenarios/` med egen minirunner och Playwright-biblioteket. Testspecifik kod (mejl-utkorg,
billing utan Stripe, loopback-webhook) ligger bakom `lib/e2e.ts` och kräver `SITECMS_E2E=1`, pg-driver,
loopback-databas och att `VERCEL*` saknas. Flaggor: `--only`, `--keep`, `--attach`, `--list`, `--skip-build`.
Se README, avsnittet "E2E". Känd begränsning: bas-schemat genereras från `lib/db/schema.ts`, så en saknad
migration upptäcks inte av harnessen.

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
  1 år). Publiceras vid den schemalagda tiden av `POST /api/cron/publish`, som Upstash QStash
  anropar (händelsestyrt, ingen pollning — se "Schemalagd publicering via QStash" nedan), OCH
  lat: varje anrop till content-/posts-API:t och varje panelladdning för sajten publicerar
  förfallna utkast först (billig indexerad fråga, max 20 per anrop). Utan QStash-nycklar räcker
  lat publicering + dagliga cronen för korrekthet (med längre fördröjning).
  `GET /api/cron/publish` (CRON_SECRET) finns kvar för manuell körning och e2e.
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

### Så blev det (fas 1, 2026-11-30)

Byggt enligt kontraktet. Kärnan: `lib/content/model.ts` (rena regler, `npm run test:content`),
`lib/content/store.ts` (DB, `npm run test:content:db` mot Postgres), actions i
`lib/actions/content.ts`, migration `drizzle-manual/0013_content_drafts.sql`.
Avvikelser och preciseringar:
- **Extra kolumner:** `content_revisions.parent_revision_id` med unikt index på
  (enhet, coalesce(parent)) — gör publiceringen konfliktsäker utan interaktiva
  transaktioner (en samtidig publicering får unique violation och hela batchen rullas
  tillbaka). `content_drafts.logged_at` styr "högst en `content.draft_saved` per enhet
  och 10 min". `content_drafts.created_at`.
- **Baslinje `import`:** första gången en enhet ändras efter fas 1 sparas dess dåvarande
  läge som revision `import`, så att "läget före första ändringen" alltid går att återställa.
  Nya inlägg och SEO-poster får en `direct`-revision när de skapas.
- **Entitetsid:** `page` = pages.id, `post` = posts.id, `services` = sajtens id
  (ändrat från `"all"` vid integrationen, se "Arkitektbeslut" nedan), `seo` = page_slug. Sidans `data` är block per blocknyckel (`{ blocks: { "hero.title":
  { value, alt } } }`); block som tagits bort efter att utkastet sparades hoppas över vid
  publicering/återställning.
- **Spara i utkastläge** som gör utkastet identiskt med live (och inte är schemalagt) tar
  bort utkastet i stället för att lämna ett tomt utkast.
- **Inlägg:** i utkastläge döljs kryssrutan Publicerad; Publicera sätter `published=true`
  och `published_at` (behålls om det redan fanns). Ett opublicerat inlägg utan utkast kan
  publiceras/schemaläggas direkt. "Avpublicera" (utkastläge) skriver live direkt med
  revision och Ångra. Ta bort inlägg/sida/SEO-post är fortfarande direkt och tar bort utkastet.
- **Schemalagd publicering vinner över konflikt** (`force`): användaren bad uttryckligen
  om den. Två samtidiga körningar (cron + lat) kan ändå aldrig publicera samma utkast två gånger:
  publiceringens transaktion börjar med att ta bort utkastraden och fäller hela batchen
  (division med noll, 22012) om den redan är borta — eller har ändrats sedan den lästes
  (versionsmarkören `updated_at`, se "Granskning och rättningar") (`claimDraft` i lib/content/store.ts).
  Radlåset gör att den andra väntar och sedan ser att raden är borta — även när den läste
  senaste revisionen efter att den första skrivit (rättat i release-final; tidigare räckte inte
  det unika indexet på föregångaren i det fallet). Den andra får `code: "no-draft"`.
- **Återställ i utkastläge** ersätter ett befintligt utkast och tar bort dess schemaläggning.
- **Slå av utkastläget** med utkast kvar: ägaren väljer "Publicera alla" eller "Förkasta
  alla"; misslyckas någon publicering förblir utkastläget på.
- **Ångra** (aktivitetsloggen) är oförändrat för användaren och skriver nu även en revision.
  Ångra i sparraden finns bara i direktläge (i utkastläge fyller Förkasta den rollen).
- **Lat publicering:** content-/posts-API:t (EXISTS-frågan körs parallellt med
  preview-uppslaget) samt panelens sajtlayout, översikt, listor, redigerare och historik.
- **Panelen:** `updateBlocks` svarar additivt med `mode` och `draft`. Historik är en egen
  vy `/admin/sites/[siteId]/historik?typ=&id=&version=`. Konfliktdialogen visar skillnaden
  mellan det som är publicerat nu och utkastet.
- **Inte i fas 1:** förhandsgranskning av inläggsutkast på kundsajten (posts-API:t har
  ingen preview-header), dirty-spårning i SEO-formuläret (Publicera där publicerar det
  senast sparade utkastet). E2E-scenarierna skrevs som lista i fasrapporten eftersom
  harnessen (fas 0) byggdes parallellt.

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

### Så blev det (Fas 2, branch `fas2`)

Byggt parallellt med Fas 1: poster sparas än så länge DIREKT (`entries.published`/`published_at`,
som inlägg). Utkast/revisioner kopplas in på ett ställe efter merge (se "Fas 1-kopplingen").

**Datamodell** — migration `drizzle-manual/0014_collections.sql` (idempotent, additiv), tabellerna
i slutet av `lib/db/schema.ts`:
- `collections (id, site_id → sites cascade, key, label, singular, description, title_field, has_slug,
  sortable, fields jsonb, sort_order, created_at, updated_at)`, unik `(site_id, key)`.
- `entries (id, site_id → sites cascade, collection_id → collections cascade, slug null, data jsonb,
  sort_order, published, published_at, created_by, updated_by, created_at, updated_at)`, unik
  `(collection_id, slug) WHERE slug IS NOT NULL`, index `(collection_id, sort_order)`,
  `(collection_id, published, published_at)`, `(site_id)`.
- `fields` = deklarationen i ordning. Ett fält som försvinner ur configen ligger kvar med
  `hidden: true` (orphan) — datat i posterna rörs inte, panelen och API:t visar det inte.

**Moduler** (`lib/collections/`): `types.ts` (typer, gränser), `validate.ts` (ren validering av
deklarationer och postdata per fälttyp), `rules.ts` (ren: fältsammanslagning vid sync, ordning),
`serialize.ts` (ren: dokument ↔ rad, formulärvärden, API-form), `sync.ts` (schema-sync-planen),
`queries.ts` (läsning, site_id i varje WHERE), `store.ts` (ALLA skrivningar av poster).
Server actions: `lib/actions/collections.ts`. Tester: `npm run test:collections` (29).

**Deklaration** (schema-sync v2, `SCHEMA_VERSION = 2`; `version: 1` och scheman utan
`collections` beter sig exakt som förut — saknas `collections` rörs befintliga samlingar inte,
inte ens med `prune`):
```json
{ "version": 2, "pages": [ … ], "prune": false,
  "collections": [{
    "key": "medarbetare", "label": "Medarbetare", "singular": "Medarbetare",
    "description": "Visas på /om-oss", "titleField": "namn", "slug": true, "sortable": true,
    "fields": [
      { "key": "namn", "type": "text", "label": "Namn", "required": true, "maxLength": 80 },
      { "key": "bio", "type": "richtext", "label": "Om mig" },
      { "key": "bild", "type": "image", "label": "Porträtt" },
      { "key": "timpris", "type": "number", "min": 0, "max": 5000, "integer": true },
      { "key": "aktiv", "type": "boolean" },
      { "key": "anstalld", "type": "date" },
      { "key": "avdelning", "type": "select", "options": ["Bygg", { "value": "el", "label": "El" }] },
      { "key": "hemsida", "type": "url" }
    ] }] }
```
Nycklar: samling `^[a-z0-9][a-z0-9_-]*$`, fält `^[a-zA-Z][a-zA-Z0-9_-]*$` (≤ 64). `singular` saknas →
`label`; `titleField` saknas → första textfältet (måste vara `text`). Fältvalidering: text ≤ 2 000
(eller `maxLength`, `multiline`), richtext ≤ 100 000 (markdown, CRLF → LF), image `{ value, alt }`
(http(s) eller `/sökväg`), number (decimalkomma godtas, `min`/`max`/`integer`), boolean,
date `ÅÅÅÅ-MM-DD` (riktigt datum), select (värde bland `options`), url (http(s), `/sökväg`,
`mailto:`, `tel:`). Svaret från `POST …/schema` får fältet `collections`
`{ created, updated, pruned: { collections, fields }, orphans: [{ collection, field }], orphanCollections }`
(bara när deklarationen hade `collections`, även på låst sajt — då nollor). `GET …/schema` får
`collections` (inkl. dolda fält och `entryCount`), `version` är fortsatt 1 i GET-svaret.
Gräns 20 samlingar räknar även kvarvarande orphan-samlingar → 400 med förklaring. Allt i samma
batch som sidorna. Audit `collections.sync` utöver `schema.sync`. Slug påslaget i efterhand →
befintliga poster får slug från titeln.

**API** (samma auth och `Cache-Control: private, no-store` som content; bara publicerade poster):
- `GET /api/v1/site/collections` + `/api/v1/sites/[slug]/collections` →
  `{ collections: [{ key, label, singular, description, titleField, slug, sortable, fields, entryCount }] }`
- `GET …/collections/[key]?limit=100&offset=0` (limit 1–200, över 200 → 200; ogiltigt → 400) →
  `{ collection, entries: [ApiEntry], total, limit, offset }`. Ordning: sortable → manuell,
  annars senast publicerad först.
- `GET …/collections/[key]/[slugOrId]` → `{ collection, entry }`. 404 för okänd samling/post.
- `ApiEntry = { id, slug, title, sortOrder, publishedAt, updatedAt, data }`; varje synligt fält
  finns i `data` (null när tomt): richtext `{ value, html }`, image `{ value, alt }`, number,
  boolean (false när tomt), övrigt sträng. Värden som inte längre passar fälttypen/alternativen → null.

**Panel**: menyrad per samling direkt efter "Inlägg" (`AdminShell` prop `collectionNav`, laddas i
`app/admin/layout.tsx`); ägare utan samlingar ser raden "Samlingar" med tomläge + kodexempel.
`/admin/sites/[id]/samlingar`, `…/samlingar/[key]` (sök på titelfältet, filter Alla/Publicerade/Utkast,
50 per sida, upp/ner-knappar + HTML5-dra-och-släpp när sortable och listan inte är sökt/filtrerad),
`…/[key]/ny`, `…/[key]/[entryId]` (fält per typ — RichTextEditor och ImageField återanvänds, nya
enkla för number/boolean/date/select/url —, slug, Spara, Publicera/"Spara och publicera",
Avpublicera, Ta bort med bekräftelse). `data-testid`: `collection-entry-list`, `collection-entry-row`
(`data-entry-id`), `entry-new`, `entry-save`, `entry-publish`, `entry-unpublish`, `entry-status`,
`entry-delete`, `entry-move-up`, `entry-move-down`, `entry-search`, `collections-empty`; fält har id
`entry-field-<key>`. Inga nya beroenden.

**Guards**: sidor `requireSiteAccess`; actions `requireSiteAccess` + `isSiteLocked`
(resultat-actions) eller `requireSiteWrite` (radera). Revalidate-webhooken skickas när en
publicerad post ändras/publiceras/avpubliceras/raderas/flyttas. Audit `entries.create|update|
publish|unpublish|delete|reorder`, `collections.sync` med svenska etiketter.

**Fas 1-kopplingen**: `writeEntryContent()` i `lib/collections/store.ts` är det enda stället där
postens innehåll skrivs; det får ett `EntryDocument = { slug, data }` (`lib/collections/serialize.ts`,
`documentFromRow` / `columnsFromDocument` / `parseEntryDocument`) — den formen lagras som
`content_drafts.data` / `content_revisions.data` för `entity_type = "entry"`. Markerade `FAS 1:`
i `publishEntry` (applicera utkast + revision) och `deleteEntry` (ta bort utkast).

**Verifierat** (lokalt, Postgres 16 med `DATABASE_DRIVER=pg`): `tsc`, alla `test:*` utom
`test:preview` (kräver databas och faller likadant på basgrenen), `check-guides`, `next build`;
migration 0014 körd två gånger mot tom databas och identisk med `drizzle-kit push`; skriptad
rökprovning av sync/store/API (v1 orört, v2 skapa/uppdatera/dölja/prune, tenant-isolering, 404,
limit/offset, slug-backfill, gräns 20) och Playwright mot `next start` (16 steg: meny, fältfel,
skapa/publicera/avpublicera/radera, upp/ner med tangentbord + fokus, dra-och-släpp, sök, 375 px,
tomläge, redaktör på annan sajt). E2E-scenarierna ska föras in i Fas 0-harnessen vid merge.

**Avvikelser**: ingen "Ångra" för poster (UndoData i `lib/undo-data.ts` utökades inte — historiken
kommer med Fas 1); radering bekräftas och kan inte ångras. `GET …/schema` behåller `version: 1`.

## Fas 3 — flera språk

- `sites.default_locale text not null default 'sv'`, `sites.locales text[] not null default '{sv}'`.
  Ägaren lägger till/tar bort språk under Inställningar (BCP-47, högst 10).
- Standardspråket ligger kvar i live-tabellerna. Översättningar publiceras i
  `content_translations (id, site_id, entity_type, entity_id, locale, data jsonb, updated_at)`
  unik `(site_id, entity_type, entity_id, locale)`. Utkast och revisioner har redan `locale`.
- Översättbart: blockvärden + alt, inläggets titel/utdrag/brödtext/omslagsbildens alt (slug delas),
  tjänsters titel/beskrivning/pris, SEO titel/beskrivning, text/richtext-fält i poster
  (select-etiketten utgick vid integrationen: select-värdet delas och alternativens etiketter
  översätts inte i release 1.0, se "Så blev det (integrationen B–D)").
  Icke översättbart (delas): bilder (URL), nummer, datum, boolean, ordning, synlighet.
- API: `?locale=en` på content/posts/collections. Saknas en översättning för ett fält faller det
  tillbaka på standardspråket (svaret anger `locale`, `locales`, `defaultLocale` och per block
  `fallback: true` när värdet är lånat). Utan parameter = exakt som idag. Okänt språk → 400.
- Panel: språkväljare i redigeringsvyerna när sajten har fler än ett språk; standardspråkets
  text visas som referens bredvid; översikt "X av Y fält översatta" per sida och språk.
- Live-förhandsgranskning och SEO-poäng: standardspråket (poängen) respektive valt språk (preview).

### Så blev det (grunden, branch `fas3`)

Byggt fristående från Fas 1:s redigeringsvyer; resten kopplas in vid integrationen (nedan).

- **Migration `0015_locales.sql`:** `sites.default_locale` (`'sv'`), `sites.locales` (`'{sv}'`),
  `content_translations` enligt kontraktet + `updated_by uuid null` (vem som sparade senast),
  unikt index `(site_id, entity_type, entity_id, locale)` och index `(site_id, locale, entity_type)`.
  `entity_id` är **text**: page/post = uuid som text, `services` = sajtens id, `seo` = `page_slug`.
- **`lib/i18n/` (ren, inga DB-importer, `npm run test:i18n`):** `locales.ts` (BCP-47-delmängd
  `sv`, `en-GB`, `zh-Hant`, `es-419`, `smj`; `_` godtas; högst 10; standardspråket måste ingå;
  svenska visningsnamn; `resolveRequestedLocale` för API:t), `shapes.ts` (**dataformaten — kontrakt
  mot Fas 1**, se filens kommentar), `merge.ts` (fältvis fallback: blank/null/saknad översättning →
  standardspråket; `fallback: true` bara när något faktiskt lånades), `fields.ts` (översättbara fält
  per enhetstyp inkl. förberett `entry` med text/richtext/select-etikett, "X av Y fält översatta"
  där bara fält med källvärde räknas, formulär → data).
- **DB:** `lib/i18n/store.ts` (`getTranslations`, `getTranslation`, `getTranslationsForLocale`,
  `upsertTranslation`, `deleteTranslationsForLocale`, `deleteTranslationsForEntity`,
  `countTranslationsByLocale`, `siteHasTranslations`, `getSiteLocaleSettings` — alla filtrerar på
  `site_id`), `lib/i18n/entities.ts` (standardspråkets innehåll som fält + översiktslistan),
  `lib/i18n/save.ts` (**ETT ställe** där en översättning sparas: språkkontroll, tenant-kontroll,
  sanering, upsert, audit `translations.save`, revalidate-webhook; `publishTranslation()` är
  inkopplingspunkten för Fas 1:s publicering).
- **API:** `?locale=` på content, posts, posts/[slug] (båda route-varianterna), via
  `app/api/v1/_lib/locale.ts` + `localize.ts`. Utan parameter (eller tom) görs ingen extra fråga
  och svaret är byte-identiskt (golden-fil `scripts/fixtures/i18n-api-golden.json` skapad med koden
  före Fas 3, `npm run test:i18n-api` mot lokal Postgres). Standardspråket = samma svar + `locale`,
  `locales`, `defaultLocale` sist. Annat språk: block får `fallback`, tjänster/SEO/inlägg får
  `fallback` + `fallbackFields`; `html`/`bodyHtml` räknas om. Okänt/ogiltigt språk → 400
  `{ error, code: "locale_unknown" }`. Med preview-header läggs översättningen ovanpå preview-värdena.
- **Panel:** Inställningar → Språk (ägare, `requireSiteOwnerWrite`; audit `site.locale_added`,
  `site.locale_removed`, `site.locale_default_changed`). Ta bort språk raderar dess översättningar
  efter bekräftelse (antal visas). Byte av standardspråk spärras när det finns översättningar, med
  förklaring. `/admin/sites/[siteId]/oversattningar` (redaktörer och ägare, `requireSiteWrite` vid
  spara): språkval, "X av Y fält översatta" för sidor/inlägg/tjänster/SEO, redigering fält för fält
  med standardspråkets text bredvid. Menyraden "Översättningar" visas bara med fler än ett språk.
- **Kvar till integrationen:** språkväljare i Fas 1:s redigeringsvyer (som anropar
  `lib/i18n/save.ts`), utkast/historik per språk (byt `publishTranslation`-steget i `saveTranslation`
  mot utkast när `draft_mode`), samlingarnas poster (`entry`, fälten finns i `fields.ts`), preview på
  valt språk, `locale` i npm-paketen, `?locale` på collections-routerna, städning av översättningar
  när en sida/ett inlägg/en SEO-rad raderas (`deleteTranslationsForEntity`).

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
  `detail` kan nämna namn från förfrågningar. *(Ändrat i punkt A nedan: egna roller ser bara rader
  för delar de får se.)*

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
  `npx sitecms-js` (`init` generiskt, `sync`, `doctor`). (npm avvisade namnet `sitecms` — skriv
  aldrig `npx sitecms`.)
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

> **Läge (branch `fas5-paket`, första halvan klar):** `packages/sitecms-js` 0.1.0 och
> `sitecms-next` 0.7.0 ovanpå den. `packages/` är npm workspaces (`packages/package.json`,
> lås i `packages/package-lock.json`; kör `npm ci` i `packages/`). sitecms-next beror på
> `sitecms-js@^0.1.0`. Workflow `publish-packages.yml` publicerar i beroendeordning
> (`packages/scripts/publish-order.mjs`, väntar tills kärnan finns på npm). Antagen form för
> samlingar (servern ska matcha eller klienten justeras): `GET …/collections` →
> `{ collections: [...] }`, `GET …/collections/<key>?limit&offset&locale` →
> `{ entries: [...], total?, limit?, offset? }`, `GET …/collections/<key>/<slug|id>` →
> `{ entry }` (404 → null); post `{ id, slug, publishedAt, sortOrder?, data }`, richtext-
> och bildfält som `{ value, html }` / `{ value, alt }`. `sync` skickar `version: 2` när
> configen har `collections`. Kvar: Astro/Nuxt/SvelteKit-adaptrarna och fixtures.
> *Integrationen:* klientens typer följer nu serverns faktiska form (se "Integration" nedan).

> **Läge (branch `integ-paket`):** `fas5-astro`, `fas5-nuxt`, `fas5-sveltekit` sammanslagna (alla fem
> paket är workspaces; låset omgenererat utan versionsbyten). sitecms-js fick adaptrarnas önskemål:
> `env`-option (objekt/funktion, läses vid anropet) på handlers, `verifyPreviewToken` och
> `previewFrameHeaders(origins, { env })`; pixeln skickar `application/json` (`contentType`-option;
> sitecms-next behåller `text/plain`); `getContent({ previewToken })`; läscache
> `createSitecms({ cache: { ttlSeconds } })` + `clearCache()`; `runCli({ envFile, syncScripts })`,
> `gitignoreMatches`, `today`. Generiska CLI:t heter `sitecms-js`. Adaptrarnas nödlösningar är borta
> (Astros egen cache, Nuxts .env-kod, SvelteKits panel-origin), Nuxt sätter `frame-ancestors` vid
> körning och SvelteKit använder `refreshAll` när den finns. README:ernas intro och prisavsnitt
> genereras av `packages/scripts/readmes.mjs`. Publicering: `scripts/publish-packages.sh` hoppar bara
> över paket som beror på ett misslyckat. Platshållaren `packages/sitecms/` och
> `.github/workflows/publish-sitecms.yml` från main är raderade i `release-final`. `e2e/fixtures` är exkluderat i rotens
> tsconfig och fixturernas `@ts-nocheck` är borttagna (release-final). Ej provat mot riktiga Vercel/Netlify/Cloudflare.

## Integration (branch `integ`, 2026-11-30)

fas1 → fas2 → fas3 → fas4 → fas5-paket sammanslagna (en merge-commit per gren), därefter:
- `lib/db/atomic.ts`: `runAtomic` + `isUniqueViolation`, den enda vägen till `db.batch`
  (neon-http batch / pg-transaktion). Används av `lib/content/store.ts`, `lib/collections/store.ts`
  och `lib/schema-sync.ts` (som tidigare föll med pg-drivern). Bygg frågorna med `q`, inte `db`.
- 0016: `site_roles (id, site_id)` är en UNIQUE-constraint (`site_roles_id_site_unique`) i stället
  för ett unikt index, så att `drizzle-kit export/push` (harnessens grundschema) skapar den före de
  sammansatta nycklarna. 0013–0016 körda i ordning ovanpå 940ba13-schemat + 0001–0012, två gånger.
- `readDraftMode`/`readCollections` (lib/permissions/guard.ts) läser `sites.draftMode`/`collections`.
- sitecms-js: typer och `sync` enligt Fas 2:s och Fas 3:s faktiska svar.
- Därefter: B (poster), C (översättningar + `?locale` på samlingar + preview på valt språk) och
  D (språkväljare) — se "Så blev det (integrationen B–D)". A (behörigheter på alla actions/sidor)
  görs parallellt i en egen gren.
- ~~Kända kontraktsglapp~~ — avgjorda, se "Arkitektbeslut" nedan.

### Arkitektbeslut (2026-11-30, gäller hela releasen)

1. **`entity_id` för `services` = sajtens id** (uuid som text) överallt: utkast, revisioner,
   översättningar, begäran om publicering och historik-länkar (`servicesEntityId(siteId)`,
   lib/i18n/shapes.ts, återexporterad från lib/content/model.ts). Den magiska strängen `"all"`
   finns inte längre. Ingen datamigrering (inget var släppt); ett kvarlämnat `"all"` matchar
   ingen sajt → `loadLive` ger null, historiken 404, märken/översikten hoppar över raden och
   `publishDue`/`publishDraft` städar bort utkastet utan att räkna det som fel.
2. **Standardspråket lagras som tom sträng `''`** i `locale` i `content_drafts`,
   `content_revisions` och `publish_requests` — aldrig sajtens faktiska språkkod. Översättningar
   använder den riktiga koden (`content_translations.locale` och `locale` i utkast/revisioner för
   ett icke-standardspråk). Allt går via `lib/i18n/locale-key.ts`: `toStoredLocale(site, requested)`
   (`''` / kod / `null` = okänt), `fromStoredLocale`, `isDefaultLocale`, `isTranslationLocale`,
   `translationLocales`. Ingen annan kod jämför mot `'sv'` eller mot sajtens standardspråk.
   Migration 0013 har `DEFAULT ''` (plus `ALTER … SET DEFAULT ''` för lokala databaser där den
   redan körts). Ingen `UPDATE` av rader med `'sv'`: på en sajt med standardspråk `en` kan `sv`
   vara en riktig översättning.

### Så blev det (integrationen B–D, branch `integ`)

**B — poster i samlingar.** `entity_type = "entry"`, `entity_id = entries.id`, `data` =
`EntryDocument { slug, data }` (alla fält, även dolda). Model: tolkning + fältvis skillnad
(`slug`, fältnycklar, bild som värde + `.alt`). Store: `loadLive` (join mot samlingen, site_id i
båda), `applyQueries` → `writeEntryContent(q, …)` (lib/collections/write.ts, körs i samma
`runAtomic` som revisionen, utkastets borttagning och "Begär publicering"-markeringens
borttagning). Publicera sätter även `published = true` och `published_at` (behålls om satt),
kräver ifyllda obligatoriska fält (`code: "invalid"` + `fieldErrors`) och ger en krockande slug
suffix. En opublicerad post kan publiceras/schemaläggas utan utkast (som inlägg). `saveEntry`:
ny post skapas alltid direkt (opublicerad, revision `direct`); befintlig går via `saveEntity`
(utkastläge → utkast med utkastet som bas för dolda fält, annars live + revision `direct` +
aktivitet `entries.update` med `UndoData { kind: "revision", entityType, entityId, locale,
revisionId }` = läget före). Ångra (aktivitetsloggen och sparradens "Ångra", `entry-undo`) =
`restoreRevision` direkt (revision `restore`). `publishEntry` i utkastläge = `publishDraft`;
Avpublicera är alltid direkt. Panelen: DraftBar i publiceringskortet (`entity_type entry`,
fältnamn i konfliktens skillnad), Historik i sidhuvudet, märken i listan ("Inte publicerad" +
utkastmärket), poster i översiktens "Opublicerade ändringar". `deleteEntityContent` (ersätter
`deleteDraftsFor`) städar utkast på ALLA språk, översättningar och `publish_requests` när en
sida, ett inlägg, en SEO-rad eller en post raderas; revisionerna ligger kvar.

**C — översättningar.** En enhet med `locale ≠ ''` är en översättning: dess "live" är raden i
`content_translations` (tom översättning om ingen finns), data har översättningens form
(lib/i18n/shapes.ts) i utkast, revision och publicerat; live-tabellerna rörs aldrig.
Spara/Publicera/Schemalägg/Förkasta/Återställ/konflikt/`publishDue`/"Slå av utkastläget" fungerar
per språk med samma kod som standardspråket (lib/content/store.ts `isTranslationRef`,
lib/i18n/diff.ts, model.ts `parseContentData`/`diffContentData`). `saveTranslation` går via
`saveEntity` (direkt: `content_translations` + revision atomiskt, audit `translations.save`,
webhook; utkastläge: utkast med språkkoden, `content.draft_saved`). Content-actions och
historiken tar `locale` (riktig kod) och gör om den till lagrad nyckel; okänt språk → fel.
Borttaget språk tar även bort utkast och `publish_requests` på språket; standardspråket kan inte
bytas medan översättningsutkast finns (`siteHasTranslations` räknar dem).
API: `?locale` på alla tre collections-svaren (app/api/v1/_lib/collections.ts +
`localizeEntries`). Utan parameter byte-identiskt (golden `scripts/fixtures/i18n-collections-golden.json`,
skapad med koden före ändringen); standardspråket = samma + `locale`/`locales`/`defaultLocale`;
annat språk: text-/richtext-fält översatta, `title` följer titelfältet, richtext `html` omräknad,
`fallback`/`fallbackFields` per post. **Select-fält är inte översättbara i 1.0**: värdet delas,
alternativens etiketter (i `collection.fields[].options`) översätts inte — kundsajten kan
översätta etiketten själv eftersom värdet är stabilt. Förhandsgranskning på valt språk:
`previewStartUrl(base, token, path, locale)` (`PREVIEW_LOCALE_PARAM = "locale"`), LivePreview
`locale`; sitecms-js sparar parametern i cookien `sitecms_preview_locale` (rensas bara om den
fanns, så svaren för äldre anrop är oförändrade), `readPreviewState().locale`,
`getPreviewLocale(request)`, klientoptionen `previewLocale` (anropets `locale` > panelens >
klientens); sitecms-next läser cookien i draft mode. Content-API:t i preview med ett
översättningsspråk lägger språkets utkast ovanpå översättningarna (`previewTranslationDrafts`).
Äldre paket ignorerar parametern och visar standardspråket.

**D — språkväljare.** `LocaleSwitcher` (länkar med `?locale=`, `locale-switcher`,
`locale-option-<kod>`, `aria-current`) överst i sida, inlägg, tjänster, SEO-rad och post när
sajten har fler än ett språk (`resolveEditorLocale`; okänt språk → standardspråket). På ett
översättningsspråk renderar vyn `TranslationPanel`: översättbara fält med standardspråkets
publicerade text som referens (`translation-reference`), delade fält låsta med förklaring
(`translation-shared`: bild-URL, nummer, datum, ja/nej, val, länk, slug, ordning, synlighet,
delningsbild, publicering), "X av Y fält översatta", sparraden (`translation-save`) och i
utkastläge DraftBar för språket; Historik med `locale`. Sidor kan förhandsgranskas på språket
(samma växel som blockredigeraren). `/oversattningar` är kvar som översikt (nu även poster per
samling) och länkar in i redigeringsvyerna; `/oversattningar/redigera` skickar vidare dit.
`saveTranslationAction` leder tillbaka med `returnTo` (bara sökvägar för samma sajt).

**Nya actions/sidor och avsedd behörighet** (för behörighetsgrenen; idag `requireSiteAccess`/
`requireSiteWrite`/`isSiteLocked` som övriga): inga nya server actions — befintliga utökades:
`publishContent`/`scheduleContent`/`cancelContentSchedule`/`discardContentDraft` (nu även
`entry` och `locale`) → `requireEntityWrite(…, "publish"|"discard", draftMode)` med enheten
(`{type:"entry", collectionKey}` för poster); `restoreContentRevision` (även `entry`/översättning)
→ `"restore"`; `saveTranslationAction` (nu även `entry`, utkast) → samma behörighet som enheten,
`"save"`; `saveEntryAction` (utkast) → `{type:"entry", collectionKey}`, `"save"`;
`setEntryPublishedAction(true)` i utkastläge = publicera → `"publish"`; `undoActivity` med
`kind: "revision"` → enhetens behörighet + `history.restore`. Sidorna (redigeringsvyerna med
`?locale`, historiken med `locale`) → samma behörighet som enheten (språkväljaren har ingen egen).

**Tester:** content-test 41, content-store-test 43 (poster, översättningar, `"all"`, `''`),
collections 32, i18n (nyckelregler, select), i18n-api (samlingar: golden, `?locale=sv|en`, 400),
sitecms-js 39, sitecms-next 81. Webbläsare: se integrationsrapporten.

**Avvikelser/kvar:** referenstexten i översättningsredigeringen är standardspråkets PUBLICERADE
text (inte ett ev. standardspråksutkast). Samlings-API:t har ingen förhandsgranskning (som
förut). Översättningsformuläret är ett vanligt server-formulär (ingen live-patch av
förhandsgranskningen medan man skriver; den laddas om efter Spara). Toasten nere till höger
täckte sparradens knapp i ~5 s efter en sparning — rättat i fin-rest (2026-12-01): toasten läggs ovanför
en synlig sparrad (`data-savebar`, mäts i `ToastViewport`).

### Behörighetsmatrisen — punkt A (branch `integ-perm`, 2026-11-30)

**Så blev det.** Ingen action, sida eller route i panelen går att nå med en roll som saknar
behörigheten — inte via menyn, direkt-URL eller direkt POST till en server action.

- **Källan är kod:** `lib/permissions/matrix.ts` (ren data, en rad per export/fil, tabellerna nedan
  är genererade ur den). `npm run test:permissions` läser varje `"use server"`-fil i `lib/actions/`
  (+ `lib/auth-actions.ts`) och varje `page.tsx`/`layout.tsx`/`route.ts` under `app/admin/` och
  `app/api/` (utom `app/api/v1`, `stripe`, `cron`) och **faller** om en export/fil saknar rad, om
  radens guard (`verify`) inte står i funktionens kropp, om en rad pekar på något som inte finns,
  eller om `requireSiteAccess*`/`requireSiteWrite*` används i `lib/actions/` (de kontrollerar ingen
  behörighet). En ny action (t.ex. publicera/schemalägg för poster och översättningar) behöver
  alltså en matrisrad **och** en fixture i `scripts/permissions-db-test.ts`.
- **Rena regler** (`lib/permissions/rules.ts`): `canEntityAction(access, entity, action, { draftMode,
  published })` med `save | publish | restore | discard | delete | undo | request | edit | view`,
  `contentEntityFromRef` (typ + id → enhet), `requirementAllows` (matrisens krav),
  `activityRequirement`/`canSeeActivityForRole` (loggen), `filterCollectionNav` (menyn), `DraftAccess`.
- **Guards** (`lib/permissions/content-guard.ts`, bygger på `guard.ts`): `requireEntityAction`
  (redirect, via `requireEntityWrite`), `checkEntityAction`/`checkContentTarget`/`checkBlocksAction`/
  `checkUndoAction`/`checkEntryAction`/`checkEntrySave` (resultat-actions; icke-medlem redirectas som
  förut), `requirePostDelete`, `requireEntryDelete`, `requireRevisionRestore`, `requireTranslationSave`,
  `requireEntityView`/`requireHistoryView`/`requireCollectionView` (sidor). Enheten slås alltid upp med
  `site_id` (sidans slug via `pages.id`, postens samling via `entries.collection_id`); ett id från en
  annan sajt ger ingen behörighet (ägaren släpps vidare till actionens egen "finns inte").
- **Preciseringar mot Fas 4-tabellen:**
  - `updateBlocks`: `pages.edit` krävs för **varje** sida vars block ändras (ett anrop kan röra flera sidor).
  - Ta bort inlägg/post: publicerad → kräver även `content.publish` (borttagningen syns direkt);
    opublicerad → redigeringsrätt räcker. `deleteSeoMeta`, `unpublishPost`, sortering av poster och
    `setEntryPublishedAction` skriver live → `content.publish`.
  - Ångra (aktivitetsloggen) skriver alltid live → `history.restore` + redigera + `content.publish`
    för varje enhet i `undo_data`, oavsett utkastläge. Knappen visas bara med de behörigheterna.
  - Förhandsgranskningen: `pages.edit` (start), redigeringsrätt för varje berörd sida (overrides) —
    ingen publicering, den syns bara för användaren själv. `endPreviewSession`: alla medlemmar.
  - **Översättningar och poster** sparas som utkast i utkastläge sedan integrationen B–C, så
    enhetens vanliga "spara" gäller (redigeringsrätt i utkastläge, annars även `content.publish`).
    Flaggorna `TRANSLATIONS_SAVE_AS_DRAFT`/`ENTRIES_SAVE_AS_DRAFT` är borttagna (release-final).
    En roll med redigeringsrätt men utan `content.publish` kan alltså spara utkast för sidor,
    inlägg, poster och översättningar men inte publicera/schemalägga dem.
- **Begär publicering:** `requestPublishAction` (`lib/actions/publish-request.ts`): redigeringsrätt,
  utkastläge, rollen saknar `content.publish`, utkastet finns → `notifyPublishRequest` (mejl högst
  en gång per enhet och timme). Sparraden (`DraftBar` prop `access` från `draftAccessFor`) döljer
  Publicera/Schemalägg/Avbryt och visar "Begär publicering"/"Påminn om publicering" + märket
  "Publicering begärd av <namn>". Publicera/Förkasta tar bort begäran i lagringslagrets atomiska batch
  (`publishDraft`/`discardDraft`, lib/content/store.ts). Översikten
  visar "Väntar på publicering" (`listPendingPublishRequests`: bara begäranden vars utkast finns
  kvar — schemalagd publicering via cron lämnar alltså ingen spökrad — och som användaren själv
  får publicera, `canPublishEntity`). **Konvention:** `publish_requests.locale = ''` för
  standardspråket (arkitektbeslut 2; `storedRequestLocale()` gör om sparradens riktiga språkkod via
  lib/i18n/locale-key.ts), `entity_id` = samma som `content_drafts` (tjänster: sajtens id).
- **Menyn och listorna:** `getCustomRoleNav` → `{ keys, collections }`; AdminShell visar bara rollens
  samlingar. Sidlistan per slug, samlingslistan per nyckel, översättningsöversikten per enhet.
  Översikten: "Opublicerade ändringar" per enhet (`filterEntityItems`), "Redigera startsidan" = första
  sidan rollen får redigera, alt-text-förslag bara för de sidorna. `/admin`: trafik/SEO-poäng per
  sajt bara med `traffic.view`/`seo.edit` (`sitesWithPermission`). Historiksidan visar
  "Återställ" bara för den som får återställa.
- **Aktivitetsloggen:** ägare och redaktörer utan egen roll ser allt som förut. Egna roller ser
  rader efter `activityRequirement(action)`: `blocks.update` → `pages.edit`, `posts.*`, `services.*`,
  `seo.*`, `media.*`, `quotes.*` (förfrågningarnas namn!), `entries.*`/`collections.*` → respektive
  behörighet; `content.*`, `translations.*`, `activity.undo` → någon innehållsbehörighet; struktur,
  medlemmar, roller, nycklar, inställningar och okända nycklar → aldrig (fail closed).
- **Billing:** varje skrivning går via en kombinerad guard. Säkerhetsventilen (ta bort medlem,
  återkalla inbjudan, radera API-nyckel, radera sajt) är oförändrad och provas i DB-testet.
  Förfrågningar (status/radera) är medvetet öppna på låst sajt som före fas 4.
- **Tester:** `npm run test:permissions` (78 efter release-final, varav matrisens statiska kontroller och rena regler),
  `npm run test:permissions:db` (Postgres: varje sajt-skrivning × {ägare, redaktör, Skribent
  `posts.edit`+`pages.edit:[home]`, Säljare `quotes.view`, medlem i annan sajt} i utkastläge på och
  av = 944 anrop, låst sajt, Begär publicering hela vägen, tenant, logg/meny). Webbläsare:
  `scripts/e2e-permissions-fixtures.ts` + `scripts/e2e-permissions-browser.cjs` (Playwright +
  systemets Chrome mot `next start`).
- **Lokal Postgres** (som i den här grenen): `mkdir /tmp/pg && chown postgres /tmp/pg && su postgres
  -c "/usr/lib/postgresql/16/bin/initdb -D /tmp/pg/data -A trust && /usr/lib/postgresql/16/bin/pg_ctl
  -D /tmp/pg/data -o '-p 5561 -k /tmp/pg' start"`, `createdb`, sedan `DATABASE_URL_UNPOOLED=…
  npx drizzle-kit push --force` och `psql -f` på varje `drizzle-manual/*.sql` i ordning;
  testerna körs med `DATABASE_DRIVER=pg DATABASE_URL=postgres://postgres@localhost:5561/<db>`.
- **Kvar/risker:** loggfiltreringen sker efter `LIMIT 100` (en egen roll kan se färre än 100 rader);
  `requirePageViewById` svarar 404 när sidan inte finns på sajten för den som får redigera någon
  sida (rättat i release-final, e2e "tenant-isolering"), annars `forbidden-permission`.

**Vägar genom samma action/sida (release-final, efterarbete b).** Integrationen B–D utökade
befintliga actions och sidor med nya vägar (poster, översättningar, Ångra via revision, `?locale=`,
`typ=entry`). Varje väg har en egen rad nedan (`paths` i `lib/permissions/matrix.ts`) med eget krav.
`npm run test:permissions` faller om en väg saknas för de kända actions/sidorna eller om en sidas
`verify` inte står i filen; `npm run test:permissions:db` kräver minst en fixture per väg (fixturens
`path`) och faller för en fixture som inte pekar på en väg. Skribenten i DB-testet har
`posts.edit` + `pages.edit:[home]` + `collections.edit:[medarbetare]` (ingen `content.publish`),
testsajterna har språken sv + en. Sidornas vägar provas genom att anropa samma guard som sidan
(`requireHistoryView`, `requirePageViewById`, `requireCollectionView`, `requireEntityView`) per roll.

| Fil | Export/sida | Väg | Krävd behörighet |
|---|---|---|---|
| `collections.ts` | `saveEntryAction` | `new` — ny post (skapas opublicerad) | collections.edit[nyckel] · spara (utkastläge: redigera; annars + content.publish) |
| `collections.ts` | `saveEntryAction` | `existing` — befintlig post (utkast i utkastläge, annars live) | collections.edit[nyckel] · spara (utkastläge: redigera; annars + content.publish) |
| `collections.ts` | `setEntryPublishedAction` | `publish` — publicera (i utkastläge = publishDraft) | collections.edit[nyckel] · + content.publish |
| `collections.ts` | `setEntryPublishedAction` | `unpublish` — avpublicera (alltid live) | collections.edit[nyckel] · + content.publish |
| `content.ts` | `publishContent` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · + content.publish |
| `content.ts` | `publishContent` | `post` — inlägg | posts.edit · + content.publish |
| `content.ts` | `publishContent` | `services` — tjänster | services.edit · + content.publish |
| `content.ts` | `publishContent` | `seo` — SEO-rad | seo.edit · + content.publish |
| `content.ts` | `publishContent` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · + content.publish |
| `content.ts` | `publishContent` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · + content.publish |
| `content.ts` | `discardContentDraft` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · redigera |
| `content.ts` | `discardContentDraft` | `post` — inlägg | posts.edit · redigera |
| `content.ts` | `discardContentDraft` | `services` — tjänster | services.edit · redigera |
| `content.ts` | `discardContentDraft` | `seo` — SEO-rad | seo.edit · redigera |
| `content.ts` | `discardContentDraft` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · redigera |
| `content.ts` | `discardContentDraft` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · redigera |
| `content.ts` | `scheduleContent` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · + content.publish |
| `content.ts` | `scheduleContent` | `post` — inlägg | posts.edit · + content.publish |
| `content.ts` | `scheduleContent` | `services` — tjänster | services.edit · + content.publish |
| `content.ts` | `scheduleContent` | `seo` — SEO-rad | seo.edit · + content.publish |
| `content.ts` | `scheduleContent` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · + content.publish |
| `content.ts` | `scheduleContent` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · + content.publish |
| `content.ts` | `cancelContentSchedule` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · + content.publish |
| `content.ts` | `cancelContentSchedule` | `post` — inlägg | posts.edit · + content.publish |
| `content.ts` | `cancelContentSchedule` | `services` — tjänster | services.edit · + content.publish |
| `content.ts` | `cancelContentSchedule` | `seo` — SEO-rad | seo.edit · + content.publish |
| `content.ts` | `cancelContentSchedule` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · + content.publish |
| `content.ts` | `cancelContentSchedule` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · + content.publish |
| `content.ts` | `restoreContentRevision` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · + history.restore (utan utkastläge + content.publish) |
| `content.ts` | `restoreContentRevision` | `post` — inlägg | posts.edit · + history.restore (utan utkastläge + content.publish) |
| `content.ts` | `restoreContentRevision` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · + history.restore (utan utkastläge + content.publish) |
| `content.ts` | `restoreContentRevision` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · + history.restore (utan utkastläge + content.publish) |
| `undo.ts` | `undoActivity` | `blocks` — block (varje berörd sida) | pages.edit[slug] · + history.restore + content.publish |
| `undo.ts` | `undoActivity` | `post` — inlägg (post.update/post.delete) | posts.edit · + history.restore + content.publish |
| `undo.ts` | `undoActivity` | `revision` — revision (poster, översättningar) — enhetens behörighet + history.restore | collections.edit[nyckel] · + history.restore + content.publish |
| `translations.ts` | `saveTranslationAction` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · spara (utkastläge: redigera; annars + content.publish) |
| `translations.ts` | `saveTranslationAction` | `post` — inlägg | posts.edit · spara (utkastläge: redigera; annars + content.publish) |
| `translations.ts` | `saveTranslationAction` | `services` — tjänster | services.edit · spara (utkastläge: redigera; annars + content.publish) |
| `translations.ts` | `saveTranslationAction` | `seo` — SEO-rad | seo.edit · spara (utkastläge: redigera; annars + content.publish) |
| `translations.ts` | `saveTranslationAction` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · spara (utkastläge: redigera; annars + content.publish) |
| `publish-request.ts` | `requestPublishAction` | `page` — sida (pages.edit[slug]) | pages.edit[slug] · redigera, utkastläge, saknar content.publish |
| `publish-request.ts` | `requestPublishAction` | `post` — inlägg | posts.edit · redigera, utkastläge, saknar content.publish |
| `publish-request.ts` | `requestPublishAction` | `services` — tjänster | services.edit · redigera, utkastläge, saknar content.publish |
| `publish-request.ts` | `requestPublishAction` | `seo` — SEO-rad | seo.edit · redigera, utkastläge, saknar content.publish |
| `publish-request.ts` | `requestPublishAction` | `entry` — post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · redigera, utkastläge, saknar content.publish |
| `publish-request.ts` | `requestPublishAction` | `locale` — översättning (`locale`) — enhetens behörighet, samma på alla språk | pages.edit[slug] · redigera, utkastläge, saknar content.publish |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `page` — typ=page: sida (pages.edit[slug]) | pages.edit[slug] · redigera (läsa) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `post` — typ=post: inlägg | posts.edit · redigera (läsa) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `services` — typ=services: tjänster | services.edit · redigera (läsa) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `seo` — typ=seo: SEO-rad | seo.edit · redigera (läsa) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `entry` — typ=entry: post i samling (collections.edit[nyckel]) | collections.edit[nyckel] · redigera (läsa) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | pages.edit[slug] · redigera (läsa) |
| `admin/sites/[siteId]/pages/[pageId]/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | pages.edit[slug] · redigera (läsa) |
| `admin/sites/[siteId]/posts/[postId]/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | posts.edit |
| `admin/sites/[siteId]/samlingar/[key]/[entryId]/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | collections.edit[nyckel] · redigera (läsa) |
| `admin/sites/[siteId]/seo/[seoId]/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | seo.edit |
| `admin/sites/[siteId]/services/page.tsx` | `page` | `locale` — `?locale=<översättning>` — samma behörighet som enheten | services.edit |

**Server actions** (76 rader)

| Fil | Export/sida | Läser/skriver | Krävd behörighet + mål | Guard | Billing |
|---|---|---|---|---|---|
| `account.ts` | `changePasswordAction` | skriver | inloggad (eget konto) | requireUser() | ingen sajt |
| `account.ts` | `closeAccountAction` | skriver | inloggad (eget konto) | requireUser() | ingen sajt |
| `auth.ts` | `signupAction` | skriver | ingen inloggning | publik (registrering) | ingen sajt |
| `auth.ts` | `verifyEmailAction` | skriver | ingen inloggning | engångstoken | ingen sajt |
| `auth.ts` | `resendVerificationAction` | skriver | ingen inloggning | publik (avslöjar inget) | ingen sajt |
| `auth.ts` | `forgotPasswordAction` | skriver | ingen inloggning | publik (avslöjar inget) | ingen sajt |
| `auth.ts` | `resetPasswordWithTokenAction` | skriver | ingen inloggning | engångstoken | ingen sajt |
| `lib/auth-actions.ts` | `loginAction` | skriver | ingen inloggning | Auth.js signIn | ingen sajt |
| `lib/auth-actions.ts` | `loginWithGoogleAction` | skriver | ingen inloggning | Auth.js signIn | ingen sajt |
| `lib/auth-actions.ts` | `logoutAction` | skriver | ingen inloggning | Auth.js signOut | ingen sajt |
| `billing.ts` | `startCheckout` | skriver | inloggad (eget konto) | requireUser() (eget konto) | ingen sajt |
| `billing.ts` | `openBillingPortal` | skriver | inloggad (eget konto) | requireUser() (eget konto) | ingen sajt |
| `billing-admin.ts` | `grantExemptAction` | skriver | admin | requireAdmin() | ingen sajt |
| `billing-admin.ts` | `revokeExemptAction` | skriver | admin | requireAdmin() | ingen sajt |
| `billing-admin.ts` | `changeTrialAction` | skriver | admin | requireAdmin() | ingen sajt |
| `users.ts` | `inviteUserAction` | skriver | admin | requireAdmin() | ingen sajt |
| `users.ts` | `deleteUserAction` | skriver | admin | requireAdmin() | ingen sajt |
| `users.ts` | `resetPasswordAction` | skriver | admin | requireAdmin() | ingen sajt |
| `members.ts` | `acceptInviteWithPasswordAction` | skriver | ingen inloggning | inbjudningstoken | ingen sajt |
| `members.ts` | `acceptInviteAction` | skriver | inloggad (eget konto) | requireUser() + inbjudningstoken (rätt e-post) | ingen sajt |
| `members.ts` | `switchAccountForInviteAction` | skriver | ingen inloggning | Auth.js signOut | ingen sajt |
| `sites.ts` | `createSite` | skriver | inloggad (eget konto) | requireUser() + canCreateSite (billing) | ja — Billing via canCreateSite (låst konto/gräns). |
| `sites.ts` | `updateSiteSettings` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja |
| `sites.ts` | `regenerateRevalidateSecret` | skriver | ägare (integration) | requireSiteOwnerWrite(siteId) | ja |
| `sites.ts` | `createApiKey` | skriver | ägare (integration) | requireSiteOwnerWrite(siteId) | ja |
| `sites.ts` | `deleteApiKey` | skriver | ägare (integration) | requireSiteOwner(siteId) | säkerhetsventil |
| `sites.ts` | `removeSite` | skriver | ägare (settings) | requireSiteOwner(siteId) | säkerhetsventil |
| `members.ts` | `inviteMember` | skriver | ägare (members) | requireSiteOwnerWrite(siteId) | ja |
| `members.ts` | `resendInvite` | skriver | ägare (members) | requireSiteOwnerWrite(siteId) | ja |
| `members.ts` | `revokeInvite` | skriver | ägare (members) | requireSiteOwner(siteId) | säkerhetsventil |
| `members.ts` | `changeMemberRole` | skriver | ägare (members) | requireSiteOwnerWrite(siteId) | ja |
| `members.ts` | `removeMember` | skriver | ägare (members) | requireSiteOwner(siteId) | säkerhetsventil |
| `roles.ts` | `createRole` | skriver | ägare (roles) | requireSiteOwnerWrite(siteId) | ja |
| `roles.ts` | `updateRole` | skriver | ägare (roles) | requireSiteOwnerWrite(siteId) | ja |
| `roles.ts` | `deleteRole` | skriver | ägare (roles) | requireSiteOwnerWrite(siteId) | ja |
| `structure.ts` | `createPage` | skriver | ägare (structure) | requireSiteOwnerWrite(siteId) | ja |
| `structure.ts` | `renamePage` | skriver | ägare (structure) | requireSiteOwnerWrite(siteId) | ja |
| `structure.ts` | `deletePage` | skriver | ägare (structure) | requireSiteOwnerWrite(siteId) | ja |
| `structure.ts` | `createBlock` | skriver | ägare (structure) | requireSiteOwnerWrite(siteId) | ja |
| `structure.ts` | `deleteBlock` | skriver | ägare (structure) | requireSiteOwnerWrite(siteId) | ja |
| `locales.ts` | `addSiteLocale` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja |
| `locales.ts` | `removeSiteLocale` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja |
| `locales.ts` | `setSiteDefaultLocale` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja |
| `integration.ts` | `checkConnection` | skriver | ägare (integration) | requireSiteOwnerWrite(siteId) | ja |
| `seo.ts` | `runSeoScoreNow` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja — Oförändrat enligt Fas 4-tabellen (PageSpeed-kostnad). |
| `content.ts` | `setDraftMode` | skriver | ägare (settings) | requireSiteOwnerWrite(siteId) | ja |
| `pages.ts` | `updateBlocks` | skriver | pages.edit[slug] · spara (utkastläge: redigera; annars + content.publish) | checkBlocksAction(siteId, blockIds, "save") — varje berörd sidas slug | ja |
| `preview.ts` | `startPreviewSession` | skriver | pages.edit | checkBlocksAction(siteId, [], "edit") — pages.edit (någon sida) | ja |
| `preview.ts` | `setPreviewOverrides` | skriver | pages.edit[slug] · redigera | checkBlocksAction(siteId, blockIds, "edit") — varje berörd sida | ja — Bara användarens egen förhandsgranskning — redigeringsrätt räcker, ingen publicering. |
| `preview.ts` | `endPreviewSession` | skriver | medlem (alla roller) | requireSiteAccessDetails(siteId) | nej (läser) — Tar bara bort användarens egen session (städning). |
| `posts.ts` | `savePost` | skriver | posts.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "post" }, "save") | ja |
| `posts.ts` | `unpublishPost` | skriver | posts.edit · + content.publish | requireEntityAction(siteId, { type: "post" }, "publish") | ja |
| `posts.ts` | `deletePost` | skriver | posts.edit · publicerad: + content.publish, annars redigera | requirePostDelete(siteId, postId) — publicerat: + content.publish | ja |
| `services.ts` | `createService` | skriver | services.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "services" }, "save") | ja |
| `services.ts` | `updateService` | skriver | services.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "services" }, "save") | ja |
| `services.ts` | `deleteService` | skriver | services.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "services" }, "save") | ja |
| `services.ts` | `moveService` | skriver | services.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "services" }, "save") | ja |
| `seo.ts` | `createSeoMeta` | skriver | seo.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "seo" }, "save") | ja |
| `seo.ts` | `updateSeoMeta` | skriver | seo.edit · spara (utkastläge: redigera; annars + content.publish) | requireEntityAction(siteId, { type: "seo" }, "save") | ja |
| `seo.ts` | `deleteSeoMeta` | skriver | seo.edit · + content.publish | requireEntityAction(siteId, { type: "seo" }, "publish") — tas bort live | ja |
| `collections.ts` | `saveEntryAction` | skriver | collections.edit[nyckel] · spara (utkastläge: redigera; annars + content.publish) | checkEntrySave(siteId, collectionKey, entryId) — collections.edit[nyckel]; utkast i utkastläge, annars live + content.publish | ja — vägar: new, existing |
| `collections.ts` | `setEntryPublishedAction` | skriver | collections.edit[nyckel] · + content.publish | writableActor(siteId, collectionKey, "publish") → checkEntryAction | ja |
| `collections.ts` | `deleteEntryAction` | skriver | collections.edit[nyckel] · publicerad: + content.publish, annars redigera | requireEntryDelete(siteId, collectionKey, entryId) — publicerad: + content.publish | ja |
| `collections.ts` | `moveEntryAction` | skriver | collections.edit[nyckel] · + content.publish | writableActor(siteId, collectionKey, "publish") — ordningen skrivs live | ja |
| `collections.ts` | `reorderVisibleEntriesAction` | skriver | collections.edit[nyckel] · + content.publish | writableActor(siteId, collectionKey, "publish") — ordningen skrivs live | ja |
| `content.ts` | `publishContent` | skriver | pages.edit[slug] · + content.publish | guard(target, "publish") → checkContentTarget; "Begär publicering" rensas i lagringslagrets batch | ja — vägar: page, post, services, seo, entry, locale |
| `content.ts` | `discardContentDraft` | skriver | pages.edit[slug] · redigera | guard(target, "discard") → checkContentTarget; "Begär publicering" rensas i lagringslagrets batch | ja — vägar: page, post, services, seo, entry, locale |
| `content.ts` | `scheduleContent` | skriver | pages.edit[slug] · + content.publish | guard(target, "publish") → checkContentTarget | ja |
| `content.ts` | `cancelContentSchedule` | skriver | pages.edit[slug] · + content.publish | guard(target, "publish") → checkContentTarget | ja |
| `content.ts` | `restoreContentRevision` | skriver | pages.edit[slug] · + history.restore (utan utkastläge + content.publish) | requireRevisionRestore(siteId, revisionId) — enheten ur revisionen | ja |
| `undo.ts` | `undoActivity` | skriver | pages.edit[slug] · + history.restore + content.publish | checkUndoAction(entry.siteId, entry.undoData) — history.restore + redigera + content.publish per enhet | ja |
| `translations.ts` | `saveTranslationAction` | skriver | pages.edit[slug] · spara (utkastläge: redigera; annars + content.publish) | requireTranslationSave(siteId, entityType, entityId) — samma behörighet som enheten (utkast i utkastläge, annars live + content.publish) | ja — vägar: page, post, services, seo, entry |
| `publish-request.ts` | `requestPublishAction` | skriver | pages.edit[slug] · redigera, utkastläge, saknar content.publish | checkContentTarget(target, "request") + notifyPublishRequest | ja |
| `media.ts` | `deleteMedia` | skriver | media.manage | checkWritePermission(user, siteId, "media.manage") | ja |
| `quotes.ts` | `setQuoteStatus` | skriver | quotes.manage | requirePermission(siteId, "quotes.manage") | medvetet öppet — BILLING.md: förfrågningar ska aldrig tappas; att markera/radera en förfrågan rör inte sajtens innehåll (som före fas 4). |
| `quotes.ts` | `deleteQuote` | skriver | quotes.manage | requirePermission(siteId, "quotes.manage") | medvetet öppet — Som setQuoteStatus. |

**Sidor, layouter och routes** (41 rader)

| Fil | Export/sida | Läser/skriver | Krävd behörighet + mål | Guard | Billing |
|---|---|---|---|---|---|
| `admin/layout.tsx` | `layout` | läser | inloggad (eget konto) | requireUser(); menyn filtreras med getCustomRoleNav (nycklar + samlingsmål) | nej (läser) |
| `admin/page.tsx` | `page` | läser | inloggad (eget konto) | requireUser(); trafik/SEO-poäng per sajt via sitesWithPermission | nej (läser) |
| `admin/abonnemang/page.tsx` | `page` | läser | inloggad (eget konto) | requireUser() (eget konto) | nej (läser) |
| `admin/[...saknas]/page.tsx` | `page` | läser | inloggad (eget konto) | requireUser(); okänd adress → notFound() (panelens 404) | nej (läser) |
| `admin/konto/page.tsx` | `page` | läser | inloggad (eget konto) | requireUser() (eget konto) | nej (läser) |
| `admin/aktivitet/page.tsx` | `page` | läser | admin | requireUser() + role === "admin" | nej (läser) |
| `admin/anvandare/page.tsx` | `page` | läser | admin | requireAdmin() | nej (läser) |
| `admin/tillvaxt/page.tsx` | `page` | läser | admin | requireAdmin() | nej (läser) |
| `admin/sites/new/page.tsx` | `page` | läser | inloggad (eget konto) | requireUser() | nej (läser) |
| `admin/reveal/consume/route.ts` | `POST` | skriver | ingen inloggning | ingen — raderar bara den egna engångscookien | ingen sajt |
| `admin/sites/[siteId]/layout.tsx` | `layout` | läser | inloggad (eget konto) | inloggad; lat publicering av förfallna utkast bara efter medlemskapskontroll (getSiteRole); varje sida kontrollerar själv | nej (läser) |
| `admin/sites/[siteId]/page.tsx` | `page` | läser | medlem (alla roller) | requireSiteAccessDetails; kort, genvägar, utkast (filterEntityItems), Väntar på publicering (listPendingPublishRequests) och logg (filterActivityRows) per behörighet | nej (läser) |
| `admin/sites/[siteId]/aktivitet/page.tsx` | `page` | läser | medlem (alla roller) | requireSiteAccessDetails + filterActivityRows; Ångra bara med history.restore + content.publish | nej (läser) |
| `admin/sites/[siteId]/forfragningar/page.tsx` | `page` | läser | quotes.view | requirePermission(siteId, "quotes.view") | nej (läser) |
| `admin/sites/[siteId]/forfragningar/[quoteId]/page.tsx` | `page` | läser | quotes.view | requirePermission(siteId, "quotes.view") | nej (läser) |
| `admin/sites/[siteId]/historik/page.tsx` | `page` | läser | pages.edit[slug] · redigera (läsa) | requireHistoryView(siteId, searchParams) — enhetens behörighet; Återställ visas med canEntityAction restore | nej (läser) |
| `admin/sites/[siteId]/installningar/page.tsx` | `page` | läser | ägare (settings) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/integration/page.tsx` | `page` | läser | ägare (integration) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/medlemmar/page.tsx` | `page` | läser | ägare (members) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/roller/page.tsx` | `page` | läser | ägare (roles) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/roller/ny/page.tsx` | `page` | läser | ägare (roles) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/roller/[roleId]/page.tsx` | `page` | läser | ägare (roles) | requireSiteOwner(siteId) | nej (läser) |
| `admin/sites/[siteId]/media/page.tsx` | `page` | läser | media.manage | requirePermission(siteId, "media.manage") | nej (läser) |
| `admin/sites/[siteId]/oversattningar/page.tsx` | `page` | läser | pages.edit eller posts.edit eller services.edit eller seo.edit eller collections.edit | requireAnyPermission(CONTENT_EDIT_KEYS) + filterTranslationOverview | nej (läser) |
| `admin/sites/[siteId]/oversattningar/redigera/page.tsx` | `page` | läser | pages.edit[slug] · redigera (läsa) | requireEntityView(siteId, type, id) — enhetens behörighet | nej (läser) |
| `admin/sites/[siteId]/pages/page.tsx` | `page` | läser | pages.edit | requirePermission(siteId, "pages.edit"); listan filtreras per slug | nej (läser) |
| `admin/sites/[siteId]/pages/[pageId]/page.tsx` | `page` | läser | pages.edit[slug] · redigera (läsa) | requirePageViewById(siteId, pageId) + draftAccessFor (sparraden) | nej (läser) |
| `admin/sites/[siteId]/posts/page.tsx` | `page` | läser | posts.edit | requirePermission(siteId, "posts.edit") | nej (läser) |
| `admin/sites/[siteId]/posts/new/page.tsx` | `page` | läser | posts.edit | requirePermission(siteId, "posts.edit") | nej (läser) |
| `admin/sites/[siteId]/posts/[postId]/page.tsx` | `page` | läser | posts.edit | requirePermission(siteId, "posts.edit") + draftAccessFor | nej (läser) |
| `admin/sites/[siteId]/samlingar/page.tsx` | `page` | läser | collections.edit | requirePermission(siteId, "collections.edit"); listan filtreras per nyckel | nej (läser) |
| `admin/sites/[siteId]/samlingar/[key]/page.tsx` | `page` | läser | collections.edit[nyckel] · redigera (läsa) | requireCollectionView(siteId, key) | nej (läser) |
| `admin/sites/[siteId]/samlingar/[key]/ny/page.tsx` | `page` | läser | collections.edit[nyckel] · redigera (läsa) | requireCollectionView(siteId, key) | nej (läser) |
| `admin/sites/[siteId]/samlingar/[key]/[entryId]/page.tsx` | `page` | läser | collections.edit[nyckel] · redigera (läsa) | requireCollectionView(siteId, key) | nej (läser) |
| `admin/sites/[siteId]/seo/page.tsx` | `page` | läser | seo.edit eller traffic.view | requireAnyPermission(siteId, ["seo.edit", "traffic.view"]); delarna per behörighet | nej (läser) |
| `admin/sites/[siteId]/seo/[seoId]/page.tsx` | `page` | läser | seo.edit | requirePermission(siteId, "seo.edit") + draftAccessFor | nej (läser) |
| `admin/sites/[siteId]/services/page.tsx` | `page` | läser | services.edit | requirePermission(siteId, "services.edit") + draftAccessFor | nej (läser) |
| `api/auth/[...nextauth]/route.ts` | `GET/POST` | skriver | ingen inloggning | Auth.js-handlers | ingen sajt |
| `api/indexnow-key/[key]/route.ts` | `GET` | läser | ingen inloggning | publik nyckelfil (IndexNow) | ingen sajt |
| `api/stats/route.ts` | `GET` | läser | ingen inloggning | Bearer STATS_TOKEN (timingSafeEqual), inga personuppgifter | ingen sajt |
| `api/upload/route.ts` | `POST` | skriver | media.manage eller pages.edit eller posts.edit eller services.edit eller seo.edit eller collections.edit | requireUser + checkUploadPermission (media.manage eller någon innehållsbehörighet) + billing | ja |

### Migreringar (release-final, kontroll 2026-12-01)

- `drizzle-manual/0001`–`0016`: unika nummer i följd; `origin/main` och `feat/organisk-2` har inga
  egna migreringar (0001–0012 oförändrade sedan 940ba13). Release 1.0 lägger till 0013–0016, alla
  additiva (`CREATE … IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DO $$ … $$` kring constraints).
- **Idempotens:** grundschemat från 940ba13 (`drizzle-kit export` av dåvarande `lib/db/schema.ts`,
  dvs. läget i produktion före releasen) i en tom Postgres 16, sedan `scripts/migrate.ts`
  (`DATABASE_DRIVER=pg`) → 16 av 16 körda; `DELETE FROM "_migrations"` och hela kedjan igen →
  16 av 16 körda utan fel. (0001 förutsätter bastabellerna — kedjan körs inte mot en helt tom
  databas, varken i produktion eller i harnessen.)
- **Stämmer med `lib/db/schema.ts`:** katalogjämförelse (kolumner med typ/null/default,
  constraints, index) mellan databasen ovan och en databas skapad direkt ur dagens
  `drizzle-kit export`: alla kolumner och constraints identiska. Skillnaden är bara index som
  medvetet bara finns i SQL: `content_revisions_parent_idx` (unikt på enhet +
  `coalesce(parent_revision_id, …)`, konfliktskyddet), `content_revisions (created_at)`, två
  partiella index på `content_drafts.scheduled_at`, samt `auth_tokens (user_id)` och
  `users (created_at)` från 0001–0012. *(Rättat i granskningen: alla dessa index deklareras nu
  även i `lib/db/schema.ts`, se "Granskning och rättningar".)*
- **0017** (granskningen, fynd 8): `publish_request_quota` — additiv och idempotent
  (`CREATE TABLE IF NOT EXISTS`, constraints i `DO $$ … $$`, `CREATE UNIQUE INDEX IF NOT EXISTS`),
  deklarerad i `lib/db/schema.ts`. Körd två gånger i rad mot en databas från 0001–0016: 1 ny, sedan 0 nya.

## Fas 6 — dokumentation och marknadssidor

`/docs`, `llms.txt`, `llms-full.txt`, integrations-snippets, README:er, CHANGELOG, guider och
jämförelsesidor uppdateras så varje påstående stämmer med vad som nu finns (särskilt "ett språk",
"bara Next.js", "ingen versionshistorik"). `lib/site-facts.ts` är källan för nyckelfakta.

## Slutkontroll

Oberoende granskning (agent som inte sett koden skrivas) av säkerhet (behörighet × billing ×
tenant-isolering på varje ny route/action), datamodell och bakåtkompatibilitet. Full `npm run e2e`.
Efter merge: rökprov i produktion på sajten "E2E Test (kan raderas)".

## Granskning och rättningar (release-final, 2026-12-01)

En oberoende granskning hittade 13 fynd. Alla är rättade i grenen `release-final`, ett fynd per
commit (`Granskning N: …`), och varje rättning har ett test i `npm run test:content:db` eller
`npm run test:permissions:db` (namn som börjar med "granskning N") som faller utan rättningen.
Allt fungerar med både neon-http (en `db.batch`) och pg (en transaktion) via `runAtomic` och
villkorade satser — inga interaktiva transaktioner.

1. **Sparning i ett schemalagt utkast utan publiceringsrätt** (blockerande). `saveEntity` tar
   `canPublish` (obligatoriskt; actions skickar `hasPublishRight(åtkomst)` från
   lib/permissions/guard.ts). Utan publiceringsrätt nollas `scheduled_at`/`scheduled_by` i SAMMA
   upsert som texten skrivs; den som har rätten behåller schemaläggningen. Gäller sidor, inlägg,
   tjänster, SEO, poster och översättningar (alla går via `saveEntity`). Aktivitetsraden
   `content.schedule_canceled` skrivs och sparsvaret får additivt `scheduleCleared`; sid- och
   postredigeraren visar direkt att schemaläggningen är borta (sparsvarets `draft.scheduledAt`),
   övriga vyer efter omladdning. Återställ i utkastläge nollade redan schemaläggningen; Begär
   publicering ändrar inte utkastet.
2. **Sparning under pågående publicering.** `claimDraft` villkoras på utkastets versionsmarkör
   (`updated_at` exakt, epoch med mikrosekunder; utkast skrivs med `clock_timestamp()`) och, vid
   schemalagd publicering, på att utkastet fortfarande är schemalagt och förfallet. Ändrades
   utkastet läses det om och publiceringen görs en gång till (schemalagd, "Publicera alla") eller
   svarar med konflikt (manuell). Ingen sparning försvinner tyst och en äldre version går aldrig
   live över en nyare.
3. **`publishDue`-kön.** Låsta sajter filtreras bort i frågan (NOT IN före LIMIT), så att limit
   bara räknar publicerbara rader; deras utkast ligger kvar schemalagda och publiceras när sajten
   låses upp. Ett utkast som aldrig kan publiceras (`invalid`) får schemaläggningen borttagen och
   en aktivitetsrad; utkastet finns kvar. Sammanfattningen får additivt `stopped`.
4. **Lat publicering i GET väntar inte på webhooken.** `publishDueLazily` skickar revalidate-
   webhooken med `after()` (utanför en request utan await); samtidiga anrop för samma sajt i
   samma process slås ihop. Cron-routerna väntar som förut.
5. **Index bara i SQL.** `content_revisions_parent_idx`, `content_revisions_created_idx`,
   `content_drafts_site_scheduled_idx`, `content_drafts_scheduled_idx` — och även
   `auth_tokens_user_idx` (0002) och `users_created_at_idx` (0003) — deklareras i
   `lib/db/schema.ts`. pg_dump av en databas från bara `drizzle-kit export` jämfört med 940ba13:s
   grundschema + 0001–0017: alla 39 index identiska, och hela schemat identiskt så när som på
   kolumnordningen. (`drizzle-kit push` mot den migrerade databasen
   vill fortfarande släppa och återskapa `content_revisions_parent_idx` och
   `site_roles_site_name_idx` — uttrycksindex jämförs textuellt — och släppa `_migrations`;
   produktionen använder `db:migrate`, inte `db:push`.)
6. **Förhandsgranskningen och behörighet.** Content-API:t filtrerar sajtens utkast (och språkens)
   med `previewDraftAccess(sajt, preview_sessions.user_id)`: bara enheter användaren får
   redigera. Behörigheten slås upp vid varje anrop — ingen ny kolumn, befintliga sessioner och
   paketens protokoll oförändrade. Ägare/admin och redaktörer utan egen roll ser allt som förut.
7. **Samlings-API:t** kör lat publicering (alla tre routerna, båda varianterna) som content/posts.
8. **Begär publicering** — högst `PUBLISH_REQUEST_USER_MAIL_LIMIT` (10) mejlutskick per användare
   och sajt och timme (fast fönster, migration 0017, atomisk upsert). Begäran sparas alltid.
9. **Radera inlägg/post utan publiceringsrätt** — guarden returnerar `onlyUnpublished` och
   DELETE:n villkoras på `published = false`; publicerades enheten emellan raderas ingenting
   (`?error=forbidden-permission`).
10. **Ångra** sätter `undone_at` med en villkorad UPDATE … WHERE `undone_at IS NULL` innan
    ångringen görs och fortsätter bara om en rad markerades (släpps om ångringen misslyckas).
11. **Sajtens layout** kör `publishDueLazily` först efter medlemskapskontrollen (`getSiteRole`).
12. **`updateBlocks`** — `affectedPages` (aktivitetsloggens sidtitel) filtreras på site_id.
13. **Kvar från hopslagningen:** (a) publicering utan utkast av ett opublicerat inlägg/en
    opublicerad post villkoras på `published = false` (`claimUnpublished`) — en vinner, en revision;
    (b) `saveEntity` skriver aldrig live utan publiceringsrätt, oavsett `draftMode`, och
    updateBlocks/savePost/updateSeoMeta använder guardens utkastläge.

**Efter granskningen (integrationen, 2026-12-01):**

- **Kontoradering** (`deleteUserAction`, `closeAccountAction` → `lib/account-deletion.ts`): i samma
  transaktion som kontot raderas sätts `content_revisions.created_by` till null och
  `created_by_email` till "Borttagen användare" (null betyder "systemet" i historiken),
  `publish_requests.requested_by_email` till "Borttagen användare" (NOT NULL), och
  `entries.created_by/updated_by` och `content_translations.updated_by` (uuid utan FK) till null.
  Resten sköts som förut av FK: utkastens `updated_by/scheduled_by` och `publish_requests.requested_by`
  (set null), kvoten, förhandsgranskningar och medlemskap (cascade). `audit_logs` behålls, men
  (fin-rest, 2026-12-01) i samma transaktion sätts `user_email` på personens egna rader till
  "Borttagen användare" och adressen i fritexten `detail` på alla rader ersätts (skiftlägesokänsligt);
  raderingens egen loggrad skrivs utan namn och adress. Namn i fritext rörs inte.
  Test i `test:permissions:db` ("kontoradering anonymiserar …").
- **E2E:** scenario `20-granskning` provar fynd 1, 3, 6, 7 och 8 (inklusive Begär publicering på
  ett översättningsspråk och kvoten) samt översättning av tjänster och SEO i webbläsaren. Cron-
  routens svar har sedan fin-rest (2026-12-01) även `stopped` (additivt), och varje körning loggar
  en sammanfattningsrad (`cron/publish: publicerade …, … stoppade …`).

**Beslutat att inte ändra:** 400 `locale_unknown` för okänt `?locale=` (enligt kontraktet) och
`collections: []` i GET schema (additivt).

**Inte kört mot Neon:** testerna och e2e körs mot lokal Postgres med pg-drivern. Neon-vägen
(`db.batch`) använder samma satser; de villkorade satserna (claimDraft, claimUnpublished,
kvot-upserten) är vanlig SQL utan sessionstillstånd, men har inte provkörts mot Neon i den här
omgången.

## Schemalagd publicering via QStash (2026-12-01)

Tidigare körde Vercel Cron `/api/cron/publish` var 5:e minut. Varje körning frågade databasen och
höll Neon vaken dygnet runt. Nu är publiceringen händelsestyrd:

- **Beställning:** `scheduleDraft` (lib/content/store.ts) — den enda platsen där `scheduled_at` sätts
  till ett datum, för alla enhetstyper och språk — anropar efter lyckad skrivning
  `schedulePublishWake(at)` (lib/qstash.ts). Den publicerar ett QStash-meddelande till
  `${APP_URL}/api/cron/publish` (POST) med `notBefore` = slutet av den schemalagda minuten + 5 s,
  så att `scheduled_at <= now` säkert gäller vid leveransen. Deduplicerings-id `publish-<unix-minut>`:
  flera utkast samma minut ger en leverans. Anropet väntas in men kastar aldrig: fel loggas och ger
  `"failed"`, och schemaläggningen i panelen lyckas ändå.
- **Ingen avbeställning:** vid avbokning eller ombokning ligger den gamla leveransen kvar; den hittar
  inget förfallet och avslutar.
- **Gränser:** saknas `QSTASH_TOKEN` eller `APP_URL` (lokalt, test, preview) görs inget anrop
  (`"skipped"`). Ligger tiden mer än 7 dagar fram (`QSTASH_MAX_DELAY_MS`, gratisplanens maxfördröjning)
  hoppas den också över — dagliga cronen tar den.
- **Leverans:** `POST /api/cron/publish` kräver giltig `Upstash-Signature` (verifieras med
  `QSTASH_CURRENT_SIGNING_KEY`/`QSTASH_NEXT_SIGNING_KEY` och adressen `${APP_URL}/api/cron/publish`),
  annars 401, och kör sedan samma `publishDue({ limit: 200 })` som GET. Ett 500-svar gör att QStash
  försöker igen. En signatur kan spelas upp inom 5 minuter; ofarligt, eftersom en körning bara
  publicerar det som redan är förfallet.
- **Dagliga cronen** (`/api/cron/daily`, 03:15 UTC): efter `publishDue()` beställs en väckning per
  distinkt publiceringsminut de närmaste 26 timmarna (`scheduledWakeTimes`). Det täcker utkast
  schemalagda längre fram än 7 dagar och läker tappade leveranser (egen deduplicering per körning,
  `publish-<minut>-dailyÅÅÅÅMMDD`). Antalet står i `publishWakes: { queued, skipped, failed }`
  (additivt fält i svaret). Fel stoppar inte resten av jobbet.
- **Reserver som förut:** lat publicering (`publishDueLazily`) i API-läsvägarna och panelen, och
  `publishDue()` i dagliga cronen.
- **vercel.json:** bara `/api/cron/daily` ligger kvar.
- **Env:** `QSTASH_TOKEN`, `QSTASH_CURRENT_SIGNING_KEY`, `QSTASH_NEXT_SIGNING_KEY`, valfri `QSTASH_URL`
  (regionspecifik, sätts av Vercel-integrationen) och `APP_URL` (krävs).
- **Test:** `npm run test:qstash` (ingen databas, inget nätverk).
