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

## Fas 6 — dokumentation och marknadssidor

`/docs`, `llms.txt`, `llms-full.txt`, integrations-snippets, README:er, CHANGELOG, guider och
jämförelsesidor uppdateras så varje påstående stämmer med vad som nu finns (särskilt "ett språk",
"bara Next.js", "ingen versionshistorik"). `lib/site-facts.ts` är källan för nyckelfakta.

## Slutkontroll

Oberoende granskning (agent som inte sett koden skrivas) av säkerhet (behörighet × billing ×
tenant-isolering på varje ny route/action), datamodell och bakåtkompatibilitet. Full `npm run e2e`.
Efter merge: rökprov i produktion på sajten "E2E Test (kan raderas)".
