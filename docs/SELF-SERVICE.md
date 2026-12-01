# Självbetjäning — arkitekturkontrakt

Mål: en webbutvecklare ska kunna koppla en kundsajt till sitecms helt själv —
skapa konto, skapa sajt, deklarera vilka fält sajten har, hämta innehåll,
bjuda in kunden som redaktör — utan att någon på sitecms gör något.

Det här dokumentet är kontraktet mellan fundamentet (byggt) och de delar som
byggs parallellt. Läs det innan du rör kod.

## Roller

| Nivå | Värde | Betyder |
|---|---|---|
| `users.role` | `admin` | Oskar. Ser och får göra allt på alla sajter. |
| `users.role` | `customer` | Alla andra (utvecklare och deras kunder). Åtkomst via `memberships`. |
| `memberships.role` | `owner` | Får hantera inställningar, integration, medlemmar och struktur (sidor/fält). Den som skapar en sajt blir owner. |
| `memberships.role` | `editor` | Får redigera och publicera innehåll (block, inlägg, tjänster, SEO, media, samlingar). Utan egen roll har en redaktör alla 11 behörigheter. |
| `memberships.custom_role_id` | egen roll | Release 1.0: ägaren skapar upp till 20 egna roller per sajt (`site_roles`) av 11 behörigheter och tilldelar dem i stället för Redaktör. Ägarsakerna (inställningar, medlemmar, roller, integration, struktur, abonnemang) går aldrig att dela ut. Se "Roller och behörigheter (1.0)" nedan. |

Guards i `lib/guard.ts`:

- `requireUser()` — inloggad.
- `requireSiteAccess(siteId)` — inloggad + medlem (owner eller editor) eller admin. Returnerar `AuthUser` (oförändrad signatur).
- `requireSiteAccessWithRole(siteId)` — samma, men returnerar `{ user, siteRole, isOwner }`.
- `requireSiteOwner(siteId)` — admin eller owner. Redirectar editors till `/admin/sites/[siteId]?error=owner-only`.
- `getOwnedSiteIds(user)` — används av layouten för menyn.
- `requireAdmin()` (`lib/admin-guard.ts`) — bara för globala adminvyer (`/admin/anvandare`, `/admin/aktivitet`).

Sedan release 1.0 kontrollerar all redigering en behörighet i stället för bara medlemskapet: `lib/permissions/` (rena regler, `can`) och guarderna i `lib/permissions/guard.ts` och `lib/permissions/content-guard.ts`. `requireSiteAccess` och `requireSiteWrite` räcker alltså inte i `lib/actions/` — `npm run test:permissions` faller för en action eller sida som saknar rad i `lib/permissions/matrix.ts`.

## Datamodell (lib/db/schema.ts) — ändra inte utan att prata med arkitekten

Nytt i fundamentet:

- `users.passwordHash` är nu nullable (inbjudna och Google-konton utan lösenord). `users.emailVerifiedAt` (timestamp|null).
- `memberships.role` `'owner' | 'editor'` (default editor).
- `sites.createdByUserId`, `sites.lastSchemaSyncAt`, `sites.lastConnectionStatus` (`'ok'|'failed'|null`), `sites.lastConnectionCheckedAt`.
- `pages.description` (text|null).
- `blocks.label`, `blocks.help` (text|null) — editorn visar dessa före fallback i `components/admin/labels.ts`.
- `auth_tokens`: engångslänkar (`verify`, `reset`, `invite`). Rå token finns bara i mejlet; DB lagrar sha256. Hjälpare i `lib/tokens.ts`: `createToken`, `peekToken`, `consumeToken`.

Migrationer: `drizzle-manual/NNNN_*.sql`, idempotenta, körs automatiskt av `scripts/migrate.ts` i `npm run build` (Vercel). Behöver du en kolumn: lägg till i schema.ts OCH en ny fil `drizzle-manual/0003_*.sql`, och skriv det i din slutrapport.

## E-post

`lib/mail.ts` → `sendMail({ to, subject, text, html })` via Resend REST. Env: `RESEND_API_KEY`, `MAIL_FROM` (`sitecms <info@oskarostlind.se>`). Returnerar `{ ok, ... }` och kastar aldrig. `escapeHtml` finns. Bas-URL för länkar: `appUrl()` i `lib/app-url.ts`.

## Meny (components/admin/AdminShell.tsx — redan ändrad)

Sajtmeny: Översikt, Sidor, Inlägg, en rad per samling (egna innehållstyper), Tjänster & priser, SEO, Media, Aktivitet, **Medlemmar** (`medlemmar`, owner), **Roller** (`roller`, owner), **Integration** (`integration`, owner), Inställningar (owner). Översättningar visas bara när sajten har fler än ett språk. Menyn döljer det en egen roll inte får använda. Allmänt för alla: Alla sajter, Ny sajt. Admin: Användare, All aktivitet.

## Aktivitetslogg

`logActivity({ userId, userEmail, siteId, action, detail })` i `lib/audit.ts`. Nycklar som redan har svensk etikett i `lib/audit-labels.ts`: `account.signup`, `account.verify`, `account.password_reset`, `members.invite`, `members.invite_resend`, `members.invite_revoke`, `members.accept`, `members.role_change`, `members.remove`, `pages.create`, `pages.update`, `pages.delete`, `blocks.create`, `blocks.delete`, `schema.sync`, `sites.connection_check`, `sites.delete`. Skriv alltid en `detail` på svenska.

## Konventioner

- Svensk UI-text, samma designsystem som resten (`components/ui`: `PageHeader`, `Card`, `Field`, `Input`, `SubmitButton`, `Alert`, `Table`, `Badge`, `EmptyState`, `ConfirmButton` i `components/content`). Titta på en befintlig sida (t.ex. `app/admin/sites/[siteId]/installningar/page.tsx`) och gör likadant.
- Server actions i `lib/actions/*.ts` med `"use server"`, fel via `redirect("...?error=kod")`, success via `?success=1`. Mönstret "visa hemlighet en gång via query" finns i `lib/actions/sites.ts`.
- Publika API-routes under `app/api/v1/sites/[slug]/…` autentiseras med `authenticateSite(slug, request)` (`x-api-key`). Svara alltid med `CONTENT_CACHE_HEADERS`.
- Inga nya npm-beroenden utan att skriva det i slutrapporten (helst inga alls).
- Kör `npm run typecheck` innan du är klar. `npm run build:local` bygger utan databas.
- Rör inte: `lib/db/schema.ts`, `scripts/migrate.ts`, `lib/guard.ts`, `components/admin/AdminShell.tsx`, `lib/audit-labels.ts` (be arkitekten).

## Delområden

### A — Konto, inbjudningar, e-postflöden (`app/(auth)/…`, `lib/actions/account.ts`, `lib/actions/members.ts`, `app/admin/sites/[siteId]/medlemmar/`)

- `/signup`: namn, e-post, lösenord (min 10 tecken) → skapar `users` (role customer, emailVerifiedAt null) → skickar verifieringsmejl (`verify`-token, länk `/verify?token=…`) → visar "kolla din mejl". Dubblettadress: generiskt meddelande + skicka om-länk, läck inte om kontot finns.
- `/verify?token=`: consumeToken → sätt emailVerifiedAt → logga `account.verify` → logga in användaren automatiskt om möjligt, annars redirect `/login?verified=1`.
- Login (`/login`, `lib/auth-actions.ts`): om kontot finns men är overifierat → `?error=unverified` med knapp "Skicka ny bekräftelse". Länkar till `/signup` och `/forgot`.
- `/forgot` → `reset`-token → mejl → `/reset?token=` sätter nytt lösenord (`account.password_reset`).
- Google-login (`lib/auth.ts` signIn-callback): skapa konto automatiskt om adressen saknas (name från profilen, emailVerifiedAt = now, passwordHash null). Befintliga konton: markera emailVerifiedAt om null.
- Medlemmar per sajt (`/admin/sites/[siteId]/medlemmar`, owner): lista medlemmar (namn, e-post, roll), väntande inbjudningar (e-post, roll, skickad, går ut), bjud in (e-post + roll) → skapa user om saknas (name = e-postens lokaldel, passwordHash null) + membership? **Nej** — membership skapas först vid accept. Inbjudan = `invite`-token med siteId + membershipRole. Mejl med länk `/invite?token=`. Skicka om, återkalla (usedAt = now), ändra roll, ta bort medlem. Minst en owner måste finnas kvar; man får inte ta bort sig själv som sista owner.
- `/invite?token=`: visa sajtens namn + inbjudarens namn. Om användaren saknar lösenord: formulär namn + lösenord. Om användaren redan finns med lösenord: knapp "Acceptera" (kräver inloggning som rätt e-post; annars login med callbackUrl). Vid accept: membership upsert (roll från token), emailVerifiedAt = now, logga `members.accept`, redirect till sajten.
- Admin-vyn `/admin/anvandare` behåller sin funktion (admin), men "skapa användare med temporärt lösenord" ska i stället skicka en inbjudan via e-post till valda sajter som owner/editor (en inbjudan per sajt). Ta bort visning av temporära lösenord.
- `/admin/konto`: visa om e-posten är bekräftad; Google-konton utan lösenord ser "Välj ett lösenord".
- Mejl: enkel, luftig HTML + text-variant. Avsändare från env. Ämnen på svenska.

### B — Schema-sync och strukturhantering (`app/api/v1/sites/[slug]/schema/route.ts`, `lib/schema-sync.ts`, `lib/actions/pages.ts`, `app/admin/sites/[siteId]/pages/…`, `components/admin/PageBlockEditor.tsx`)

Kundsajten deklarerar sina fält och CMS:et skapar strukturen. Format (JSON, body till `POST /api/v1/sites/[slug]/schema`, `x-api-key`):

```json
{
  "version": 1,
  "pages": [
    {
      "slug": "home",
      "title": "Startsida",
      "description": "Det besökaren ser först.",
      "blocks": [
        { "key": "hero.title", "type": "text", "label": "Rubrik", "help": "Max 60 tecken", "default": "Välkommen" },
        { "key": "hero.image", "type": "image", "label": "Hero-bild", "default": "https://…/hero.jpg", "defaultAlt": "Byggarbetare" },
        { "key": "intro.body", "type": "richtext", "label": "Ingress" }
      ]
    }
  ],
  "prune": false
}
```

Schemat har två versioner. Det här exemplet är `version: 1`. Release 1.0 lägger `version: 2` till, som även får `collections` (egna innehållstyper, se "Egna innehållstyper (1.0)" nedan); `version: 1` och scheman utan `collections` fungerar som förut.

Regler:

- Sidor och block som saknas skapas (block får `value = default`, `alt = defaultAlt`). Befintliga block: uppdatera `type`, `label`, `help`, `sortOrder` (ordningen i deklarationen) — **skriv aldrig över `value`/`alt`** (kundens innehåll vinner). Tomt `value` på befintligt block får dock fyllas med `default` (kunden har inte skrivit något).
- Sidors `title`/`description`/`sortOrder` uppdateras från deklarationen.
- `prune: true` tar bort block (och tomma sidor) som inte finns i deklarationen; default `false` → rapporteras som `orphans`.
- Validering: `slug`/`key` matchar `^[a-z0-9][a-z0-9._-]*$`, `type` ∈ text|richtext|image, max 100 sidor × 200 block. Fel → 400 med `{ error, issues: [...] }`.
- Svar 200: `{ ok: true, created: { pages, blocks }, updated: { pages, blocks }, orphans: [{ pageSlug, key }], pruned: {...} }`. Sätt `sites.lastSchemaSyncAt`. Logga `schema.sync` (userId = `00000000-0000-0000-0000-000000000000`, userEmail = `api@sitecms` — audit_logs.userId är NOT NULL utan FK).
- `GET …/schema` returnerar nuvarande struktur i samma format (utan `default`, men med `hasValue: boolean` per block) så utvecklaren kan diffa.
- Content-API (`…/content`): lägg till `label` och `description` i svaret (additivt).
- Panel-UI (owner): på `/admin/sites/[siteId]/pages` kan man skapa sida (titel → slug), byta namn, ta bort sida (bekräfta; tar bort block). I sideditorn: "Lägg till fält" (key, typ, etikett), ta bort fält. Editors ser inte dessa knappar. `PageBlockEditor` ska visa `block.label`/`block.help` när de finns (fallback `labels.ts`). Logga `pages.*`/`blocks.*`.
- Lägg till exempel på schemat i `docs/SELF-SERVICE.md`-stil i din rapport så C kan dokumentera (C skriver docs; du skickar exakt format i slutrapporten).

### C — Integration, SDK, utvecklardokumentation, landningssida (`app/admin/sites/[siteId]/integration/`, `app/api/v1/sites/[slug]/health/route.ts`, `app/docs/`, `app/page.tsx`, `packages/sitecms-next/`)

- `/admin/sites/[siteId]/integration` (owner), sedan sitecms-next 0.3 (oktober 2026):
  1. **Koppla sajten**: kommandot `npx sitecms-next init <nyckel>` (nyckeln ifylld när den just skapats) + förklaring av vad det gör (verifierar nyckeln, `CMS_API_KEY` i `.env.local`, installerar paketet, revalidate-route, `sitecms.config.ts`, `"prebuild": "sitecms-next sync"`, synkar). Därunder "Lägg `CMS_API_KEY` hos ditt webbhotell" — den enda variabeln (`CMS_API_URL` visas bara om panelen inte körs på sitecms.se). Ruta "Inte Next.js?" → ramverkets paket (Astro, Nuxt, SvelteKit, ren JavaScript), REST-API och deploy hook. (Texten ovan beskriver Next.js-flödet; de andra paketen har motsvarande `init`.)
  2. **Prompt till AI-assistent** (ChatGPT/Cursor/Claude): kopierbar, utan nyckel, pekar på `/llms.txt` (`aiPromptSnippet()`).
  3. **API-nycklar**: lista + skapa/ta bort (actions i `lib/actions/sites.ts`); nyckeln visas en gång.
  4. **Revalidate-URL**: förifylld för nya sajter med domän och fylls i av första `sync` från en publik https-adress (`siteUrl`). Webhook-status från `sites.lastWebhookStatus/At/Error`. Deploy hook-URL fungerar som revalidate-URL för andra ramverk.
  5. **Testa anslutningen**: `checkConnection(siteId)` skickar den signerade webhooken, förväntar 2xx, sparar `lastConnectionStatus` + webhook-status. Visar även "Senaste schema-sync".
  6. **Bjud in kunden** → medlemmar.
  - Checklista: API-nyckel, revalidate-URL, schema synkat, anslutning testad.
  - Hopfällt: "Utan npm-paket" (copy-paste: `lib/sitecms.ts` mot `/api/v1/site/…` med bara `CMS_API_KEY`, revalidate-route som verifierar v1-signaturen med Web Crypto och godtar legacy `CMS_REVALIDATE_SECRET`, `sitecms.config.ts`, `scripts/sitecms-sync.ts`) och "Äldre integrationer (före sitecms-next 0.3)" (revalidate-hemlighet generera/regenerera, de fyra gamla variablerna).
- `/admin/sites/new`: efter skapande visas nyckeln en gång + `npx sitecms-next init <nyckel>` och `CMS_API_KEY=…` med kopieringsknappar, och länk till Integration.
- `GET /api/v1/site/health` (och `/api/v1/sites/[slug]/health`) med `x-api-key`: `{ ok, site: { name, slug }, pages, lastSchemaSyncAt, revalidateUrl, webhook: { configured, lastStatus, lastAt, lastError } }`.
- Webhook: `POST` till `revalidateUrl` med `x-sitecms-timestamp` och `x-sitecms-signature: v1=<hex>[,…]`, där hex = HMAC-SHA256(nyckel = `sha256hex(apiKey)` = `api_keys.key_hash`, meddelande = `${timestamp}.${rawBody}`), en post per nyckel. Body `{ event: "content.updated", site, timestamp, secret? }` (`secret` bara om sajten har en hemlighet).
- `packages/sitecms-next/` (npm `sitecms-next`): klient, `sitecms-next/revalidate`, `verifyWebhook()`, CLI `init`/`sync`/`check`/`pull`. Bara `CMS_API_KEY` krävs; `CMS_SITE` satt → gamla slug-routes.
- `/docs` (publik): "Kom igång på en minut" (konto → init → variabeln hos webbhotellet → fält och deploy → testa → bjud in), sitecms-next, AI-assistent, deploy hooks, CLI, schema-format, API-referens (nyckel-routes; slug-routes finns kvar), webhook-signatur och `verifyWebhook()`, copy-paste, "Uppgradera från 0.2".
- `/llms.txt` (publik, text/plain): hela integrationen för AI-assistenter enligt llms.txt-konventionen (`app/llms.txt/route.ts`).
- Landningssidan `app/page.tsx`: primär CTA "Skapa konto" → `/signup`, sekundär "Logga in". Ny sektion "För utvecklare": tre steg + länk till `/docs`. Behåll befintlig stil.

## Efter merge (arkitekten)

Env i Vercel: `RESEND_API_KEY`, `MAIL_FROM`, `APP_URL`. Deploy → migration körs i build → E2E i prod.

## Tillägg i release 1.0

Kontrakt och "Så blev det" per funktion står i `docs/RELEASE-1.0.md`. Det här är sammanfattningen för den som ändrar självbetjäningen.

### Utkast, schemaläggning och versionshistorik

- `sites.draft_mode` väljs av ägaren under Inställningar. Nya sajter har det på, befintliga av. Av: Spara skriver live som förut, plus en version. På: Spara skriver ett utkast som syns på sajten först vid Publicera.
- Ett utkast kan schemaläggas (svensk tid i panelen, minst 2 minuter fram, högst ett år). Det publiceras vid den schemalagda tiden av `POST /api/cron/publish`, som Upstash QStash anropar (docs/RELEASE-1.0.md), och lat vid anrop till content-/posts-/collections-API:t och panelladdningar. Utan QStash-nycklar gäller bara lat publicering + dagliga cronen, alltså med längre fördröjning. En låst sajt publicerar inte schemalagda utkast; de ligger kvar och publiceras när sajten låses upp. Kan ett utkast inte publiceras (t.ex. tomt obligatoriskt fält) tas schemaläggningen bort och utkastet ligger kvar. Sparar någon utan publiceringsrätt i ett schemalagt utkast tas schemaläggningen bort; den som har publiceringsrätt behåller tiden.
- Varje publicering sparas som en version (`content_revisions`). De 50 senaste per innehåll och allt yngre än 90 dagar behålls; dagliga cronen rensar (`REVISION_KEEP_COUNT`, `REVISION_KEEP_DAYS`).
- Inlägg kan inte förhandsgranskas på kundsajten i utkastläge.

### Egna innehållstyper (samlingar)

- Deklareras i `collections` i schema `version: 2`. Högst 20 samlingar, 30 fält och 2 000 poster per samling. Fälttyper: text, richtext, image, number, boolean, date, select, url. Inga relationer mellan innehållstyper.
- API: `GET …/collections`, `…/collections/<key>` och `…/collections/<key>/<slug|id>`, bara publicerade poster.
- Panelen har en menyrad per samling; poster följer utkast, publicering, schemaläggning och historik som övrigt innehåll.

### Flera språk

- Upp till 10 språk per sajt (`sites.locales`, `sites.default_locale`), översättningar i `content_translations`. Standardspråket ligger kvar i live-tabellerna. API:t tar `?locale=`, faller tillbaka fält för fält på standardspråket och svarar 400 `locale_unknown` för okänt språk. Select-alternativens etiketter översätts inte. Panelen är bara på svenska.

### Roller och behörigheter (1.0)

- Behörigheterna är `pages.edit`, `posts.edit`, `services.edit`, `seo.edit`, `media.manage`, `collections.edit`, `content.publish`, `quotes.view`, `quotes.manage`, `traffic.view` och `history.restore`. `pages.edit` och `collections.edit` kan gälla alla eller valda sidor respektive samlingar.
- En roll utan `content.publish` kan spara utkast men inte publicera, och använder "Begär publicering" (kräver utkastläge). Begäran markerar utkastet och mejlar dem som får publicera, högst ett mejl per innehåll och timme och högst 10 per användare och timme.
- Inbjudan och rollbyte väljer bland Ägare, Redaktör och sajtens egna roller. En roll som används går inte att radera.

### Ramverk

- Paketen `sitecms-next`, `sitecms-astro`, `sitecms-nuxt`, `sitecms-sveltekit` och kärnan `sitecms-js` (kommandona `npx sitecms-<paket> init`). Skriv aldrig `npx sitecms` utan suffix. Versioner och krav: `FRAMEWORKS` i `lib/site-facts.ts`.
