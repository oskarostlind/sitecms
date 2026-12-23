# sitecms

Se PROJECT.md for the project contract.

## Koppla en kundsajt

Release 1.0 har ett npm-paket per ramverk, och kärnan `sitecms-js` för ren JavaScript. Alla kopplas med ett kommando och en
miljövariabel (`CMS_API_KEY`):

| Ramverk | Paket | Krav | Kommando |
|---|---|---|---|
| Next.js | `sitecms-next` 0.7.1 | Next.js 14.2+ med App Router, Node 18.17+ | `npx sitecms-next init <api-nyckel>` |
| Astro | `sitecms-astro` 0.1.1 | Astro 5+, Node 18.17.1+ | `npx sitecms-astro init <api-nyckel>` |
| Nuxt | `sitecms-nuxt` 0.1.1 | Nuxt 4, Node 20.19+ | `npx sitecms-nuxt init <api-nyckel>` |
| SvelteKit | `sitecms-sveltekit` 0.1.1 | SvelteKit 2 eller 3 med Svelte 5, Node 18.17+ | `npx sitecms-sveltekit init <api-nyckel>` |
| Ren JavaScript | `sitecms-js` 0.1.1 | inget ramverk, Node 18.17+ | `npx sitecms-js init <api-nyckel>` |

Skriv aldrig `npx sitecms` utan suffix: npm avvisade namnet `sitecms`, så varje kommando har paketets namn. Versioner och krav
står i `lib/site-facts.ts` (`FRAMEWORKS`) och är avskrivna från paketens `package.json`; `scripts/check-public.ts`
kontrollerar att de stämmer. Alla paket har licensen MIT.

För Next.js verifierar `init` nyckeln, sparar `CMS_API_KEY` i `.env.local`, installerar `sitecms-next`, skapar
`app/api/sitecms/revalidate/route.ts` och `sitecms.config.ts`, lägger till `"prebuild": "sitecms-next sync"` och
synkar fälten. De andra paketens `init` gör motsvarande för sitt ramverk (se respektive README under `packages/`). Sedan läggs
`CMS_API_KEY` hos webbhotellet — det är den enda variabeln. `CMS_API_URL` är valfri (default `https://sitecms.se`).

- Nyckelbaserade API-routes: `/api/v1/site/{content,posts,posts/<slug>,collections,collections/<key>,collections/<key>/<slug>,schema,health,quote-requests,events}`
  med `x-api-key`. `?locale=xx` på content, posts och collections lämnar ut ett språk (okänt språk: 400 `locale_unknown`).
  Utan parametern är svaren desamma som före 1.0.
- OpenAPI 3.1-specifikation för hela API:t: `public/openapi.json`, serveras på `https://sitecms.se/openapi.json` och länkas från
  `/docs#api-openapi` och `/llms.txt`. Den skrivs av `npm run openapi` (`scripts/openapi.mjs`; ändra där, inte i JSON-filen).
  `npm run test:openapi` faller om filen inte är uppdaterad, om en route under `app/api/v1` saknas i specen eller tvärtom,
  om ett exempel inte stämmer med sitt schema eller om golden-svaren i `scripts/fixtures/*golden*.json` inte validerar.
- Webhooken till sajtens revalidate-URL är signerad (`x-sitecms-signature: v1=…`, HMAC-SHA256 med `sha256hex(apiKey)`
  över `${timestamp}.${rawBody}`). Den skickas när innehåll sparas, eller publiceras om sajten har utkastläge; ett sparat
  utkast skickar ingen webhook. Panelen visar status för senaste anropet.
- Statiska byggen (Astro i statiskt läge, Nuxt `generate`): klistra in webbhotellets deploy hook som revalidate-URL.
- Kundsajtens routing och hreflang vid flera språk är utvecklarens ansvar; sitecms levererar innehållet per språk.
- För AI-assistenter: `/llms.txt`, och en färdig prompt under Integration i panelen.
- Äldre integrationer (sitecms-next 0.2 / copy-paste med `CMS_API_URL`, `CMS_SITE`, `CMS_API_KEY`,
  `CMS_REVALIDATE_SECRET` och slug-routes `/api/v1/sites/<slug>/…`) fortsätter fungera oförändrade.

Utvecklardokumentation: `/docs` (källa `app/(sv)/docs/page.tsx`, snuttar i `lib/integration-snippets.ts`) och funktionssidorna under
`/funktioner`. Kontrakt och status för release 1.0: `docs/RELEASE-1.0.md`.

## Startmallar

`templates/{next,astro,sveltekit}` är färdiga sajter (MIT) som hämtas med `npx degit oskarostlind/sitecms/templates/<namn> min-sajt`. De använder paketen från npm. `npm run test:templates` provar dem som en ny användare: installation, `init`, bygge och start mot en mock.

## Release 1.0

Alla funktioner ingår i alla planer; planerna skiljer sig bara i antal sajter. Gränserna kommer ur koden och står i `LIMITS`
i `lib/site-facts.ts`.

- **Utkast och publicering:** valbart per sajt (`sites.draft_mode`), nya sajter på, befintliga av. Med utkastläge på sparas
  ändringar som utkast och syns först vid Publicera. Utan utkastläge går Spara live direkt som före 1.0.
- **Schemalagd publicering:** ett utkast publiceras vid vald tid (minst 2 minuter fram, högst ett år). Upstash QStash anropar
  `POST /api/cron/publish` vid den schemalagda tiden (ingen pollning). Utan QStash-nycklar gäller lat publicering plus
  dagliga cronen, alltså med längre fördröjning. Se "Schemalagd publicering (QStash)" nedan.
- **Versionshistorik:** varje publicering är en version som går att jämföra och återställa; de 50 senaste och allt yngre än 90 dagar
  per innehåll sparas (dagliga cronen rensar).
- **Flera språk:** upp till 10 per sajt, översättning fält för fält med fallback till standardspråket. Panelen finns på svenska och engelska.
- **Egna innehållstyper (samlingar):** deklareras i `sitecms.config`, högst 20 samlingar, 30 fält och 2 000 poster per samling,
  fälttyperna text, richtext, image, number, boolean, date, select och url. Inga relationer mellan innehållstyper, och
  select-alternativens etiketter översätts inte.
- **Roller och behörigheter:** ägare, redaktör (alla 11 behörigheter) och upp till 20 egna roller per sajt. Roller utan
  publiceringsrätt kan spara utkast och använda "Begär publicering", som mejlar dem som får publicera.
- **Ramverk:** de fem paketen ovan.
- **Inte med:** körning på egen server (sitecms erbjuds som tjänst), GraphQL, plugins och förhandsgranskning av inlägg på kundsajten.

## Betalning

Kontrakt: `docs/BILLING.md`. Planer och priser: `lib/billing/plans.ts` (enda källan). Nya konton får 30 dagars
provperiod utan kort; därefter gratis på Hobby (en sajt, enda medlem) eller Solo/Studio/Byrå. Efter provperioden utan betalning låses panelen för sajter
kontot betalar för — kundsajternas API (content, posts, health, events, quote-requests) fungerar alltid. Låst blir också ett konto med fler sajter än planen rymmer (tills det uppgraderar eller tar bort sajter). Att ta bort medlemmar, inbjudningar, API-nycklar och sajter går alltid.

- Gratis åtkomst: admin kan på `/admin/anvandare` ge ett konto gratis åtkomst (status `exempt`, upp till `TRIAL_MAX_SITES` sajter, aldrig låst, webhook-synken rör inte statusen), ta bort den igen (ny provperiod på 30 dagar eller synk från Stripe) och ändra ett kontos provperiod (framtida datum, högst 365 dagar). Kräver migration `drizzle-manual/0012_billing_exempt.sql`.
- Panelen: `/admin/abonnemang` (Stripe Checkout för köp, Stripes kundportal för planbyte, kort, fakturor, uppsägning).
- Webhook: `POST /api/stripe/webhook` — events `checkout.session.completed`, `customer.subscription.created`,
  `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`, `invoice.paid`.
- `npm run stripe:setup` kontrollerar att de sex priserna (lookup_keys `sitecms_{solo|studio|byra}_{month|year}`)
  finns, skapar saknade och rapporterar avvikelser utan att ändra något. `--portal` skapar en egen portalkonfiguration.
- `npm run test:billing` — regler, statusmappning och webhook-signatur utan databas/Stripe.

Env (sitecms):

| Variabel | |
|---|---|
| `STRIPE_SECRET_KEY` | Hemlig nyckel (`sk_test_…`/`sk_live_…`, eller begränsad `rk_…`). |
| `STRIPE_WEBHOOK_SECRET` | Webhook-destinationens signeringshemlighet (`whsec_…`). |
| `STRIPE_AUTOMATIC_TAX` | Valfri, av. Ingen moms tas ut (företaget är inte momsregistrerat). `1` slår på Stripe Tax och momsnummer i kassan — se docs/BILLING.md "Moms" för texterna som då måste ändras. |
| `STRIPE_PORTAL_CONFIGURATION` | Valfri. `bpc_…`; utan den används portalens standardkonfiguration. |

Utan `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET` låses ingenting, inga betalmejl skickas och abonnemangssidan visar
"Betalning öppnar snart". Provperiodsmejlen går via den dagliga cronen och kräver `APP_URL`, `RESEND_API_KEY`, `MAIL_FROM`.

## Schemalagd publicering (QStash)

Kontrakt: `docs/RELEASE-1.0.md` ("Schemalagd publicering via QStash"). När ett utkast schemaläggs beställer
`lib/qstash.ts` en fördröjd leverans hos Upstash QStash till `${APP_URL}/api/cron/publish` (POST, signerad).
Dagliga cronen beställer väckningar för de närmaste 26 timmarna (täcker tider mer än 7 dagar fram och tappade
leveranser). `GET /api/cron/publish` med `Authorization: Bearer ${CRON_SECRET}` kör samma sak manuellt.

Env (sitecms):

| Variabel | |
|---|---|
| `QSTASH_TOKEN` | Token för att publicera meddelanden. Utan den beställs inga väckningar (lokalt, test, preview). |
| `QSTASH_CURRENT_SIGNING_KEY` | Signeringsnyckel för att verifiera leveranser. Utan båda nycklarna svarar POST 401. |
| `QSTASH_NEXT_SIGNING_KEY` | Nästa signeringsnyckel (nyckelrotation). |
| `QSTASH_URL` | Valfri. Regionspecifik QStash-adress (sätts av Vercel-integrationen); annars SDK:ns standard. |
| `APP_URL` | Krävs. Panelens publika adress, t.ex. `https://sitecms.se`; leveransadressen och signaturens mål byggs av den. |

`npm run test:qstash` — beställning, gränser och signaturverifiering utan nätverk.

## E2E

`npm run e2e` kör hela kedjan i en ren container och städar efter sig: lokal Postgres → migrationer → seed → `next build` + `next start` av panelen → en minimal kundsajt (`e2e/fixtures/next`, Next.js med `packages/sitecms-next`) → Playwright-scenarier. Inga Stripe-nycklar, ingen extern mejl och inga hemligheter i repot (lösenord, `AUTH_SECRET` och API-nycklar slumpas per körning och ligger bara i `.tmp/e2e/`, som är gitignorerad).

```bash
npm run e2e                          # alla scenarier
npm run e2e -- --only auth,blocks    # urval (delsträng av scenarionamn, kommaseparerat)
npm run e2e -- --list                # lista scenarier
npm run e2e -- --keep                # lämna miljön igång (adresser skrivs ut), Ctrl+C städar
npm run e2e -- --attach --only posts # kör scenarier mot en miljö som startats med --keep
npm run e2e -- --skip-build          # återanvänd .next/ från en tidigare build
```

Scenarier (en fil per område under `e2e/scenarios/`, delad hjälpmodul i `e2e/lib/test.mjs`): inloggning och tenant-isolering, content-API, redigera block → kundsajten efter revalidate, inlägg, tjänster, SEO, medlemsinbjudan, låst sajt, schema-sync via CLI och live-förhandsgranskning; release 1.0 (11–19): utkast/publicering/konflikt, versionshistorik, schemaläggning (`/api/cron/publish` med slumpad `CRON_SECRET`, lat publicering), samlingar, språk, egna roller, kopplingar mellan dem, låst sajt × nya vyer och mobil (375 px); 20 (`granskning`): granskningens rättningar i webbläsaren (sparning utan publiceringsrätt tar bort schemaläggningen, förhandsgranskning per behörighet, lat publicering i samlings-API:t, stoppad schemaläggning, Begär publicering på engelska + mejlkvot, översatta tjänster och SEO); 21 (`sortering`): dra-och-släpp av poster i en sorterbar samling (ny ordning i API:t och efter omladdning, oförändrad ordning sparas inte, inga grepp i sökt lista). Gemensamma UI-hjälpare i `e2e/lib/ui.mjs`.

- **Postgres:** `embedded-postgres` (version pinnad) startar riktig PostgreSQL 18 från npm-binärer i en temp-katalog på en ledig port. Valt framför PGlite eftersom det är samma server som produktion (flera anslutningar och transaktioner fungerar med `pg`/`drizzle-orm/node-postgres`). Paketet är taggat beta av sina utgivare och ligger därför i `e2e/package.json` (eget lås, `e2e/package-lock.json`) — inte i rotens beroenden, så varken `npm ci` i roten eller Vercel drar in de ca 40 MB binärerna. `npm run e2e` kör `npm ci` i `e2e/` första gången (kräver npm-registret en gång). Som root använder det användaren `postgres` (skapas vid behov).
- **Bas-schema:** produktionsdatabasen byggdes med `drizzle-kit push` och `drizzle-manual/` innehåller bara ändringar ovanpå. Harnessen genererar därför basen med `drizzle-kit export --sql` från `lib/db/schema.ts`, tillämpar den och kör sedan `scripts/migrate.ts` (idempotensen kontrolleras genom att tömma `_migrations` och köra om). Begränsning: schemat är redan komplett när migrationerna körs, så en migration som saknas i `drizzle-manual/` men finns i schemat upptäcks inte här.
- **Testläge:** all testspecifik kod ligger bakom `lib/e2e.ts`. `e2eEnabled()` kräver `SITECMS_E2E=1`, `DATABASE_DRIVER=pg`, att `VERCEL*` saknas och en `DATABASE_URL` mot loopback, så den kan inte aktiveras på Vercel. Den slår på mejl-utkorg (JSON-filer i `SITECMS_E2E_OUTBOX`, så inbjudningslänkar kan läsas), billing-spärr utan Stripe (`SITECMS_E2E_BILLING=1`) och webhook-mål på loopback. `NODE_ENV` används medvetet inte (`next start` är production).
- **pg-stöd:** `scripts/migrate.ts` och `lib/db` använder `pg` när `DATABASE_DRIVER=pg`; annars är beteendet (Neon) oförändrat. Alla atomiska skrivningar (innehåll, poster, schema-sync) går via `runAtomic()` i `lib/db/atomic.ts`: `db.batch` på Neon, en transaktion (`db.transaction`) på pg.
- **Webbläsare:** scenarierna kör riktig headless Chromium via Playwright (`npx playwright install chromium`). Kedjan är medföljande Chromium → `playwright install chromium` → systemets Chrome → tydligt fel. Rena HTTP-steg (API, mejl, DB) körs utan webbläsare.
- **Live-förhandsgranskning:** cookies gäller per värd och SameSite=Lax följer inte med i en iframe mellan `localhost` och `127.0.0.1`, så scenariot öppnar panelen på `panel.e2e.localhost` och sajten på `site.e2e.localhost` (same-site, olika värdar; Chromium löser `*.localhost` utan DNS).
- Kör inte `next dev` samtidigt: bygget använder `.next/`.

## Drift

### Röktest i produktion

`scripts/smoke-prod.mjs` provar content-API:t med en riktig API-nyckel, t.ex. efter en release. Det körs manuellt av ägaren (ingen del av CI) och gör bara GET-anrop:

```bash
SITECMS_API_KEY=… SITECMS_SITE=<sajtens slug> node scripts/smoke-prod.mjs [--base https://sitecms.se] [--locales sv,en]
```

- Kontroller: `health` (slug-routen och `/api/v1/site/health`, nyckeln ska höra till sajten), `content`, `content?locale=xx` → 400 `locale_unknown`, `content?locale=<varje språk>` (språken läses ur 400-svaret om `--locales` inte anges; `locale`/`locales`/`defaultLocale` ska ligga sist), `posts` + första inlägget, `collections` + första samlingen + dess första post, `content` utan nyckel → 401, och att alla svar har `Cache-Control: private, no-store`.
- Resultatet skrivs som en tabell med ✔/✘; exit-kod 1 om något är rött, 2 om miljövariabler saknas.
- Nyckeln läses bara från miljön och skrivs aldrig ut (text från servern rensas från den). Använd en nyckel för en testsajt, t.ex. "E2E Test (kan raderas)".
- Som alla GET mot content-API:t kan anropen publicera förfallna schemalagda utkast (lat publicering).
- `--base` pekar mot en annan miljö, t.ex. `http://localhost:3000` eller en miljö som startats med `npm run e2e -- --keep`.

### IndexNow efter deploy

`.github/workflows/indexnow.yml` pingar IndexNow med alla URL:er i sitemapen efter varje lyckad produktionsdeploy
(`deployment_status`, state `success`, miljö `Production`) och kan köras manuellt från Actions (`workflow_dispatch`, valet
"force" skickar oavsett). Nyckeln är publik (`https://sitecms.se/<nyckel>.txt`) och läses från repo-variabeln
`vars.INDEXNOW_KEY`, med den nuvarande nyckeln som reservvärde i workflow-filen.

- Skickar bara när sitemapen ändrats: fingeravtrycket av URL:er + `lastModified` sparas i `actions/cache` efter svar 200/202
  och jämförs nästa gång.
- `npm run indexnow -- --dry-run` visar vad som skulle skickas utan att skicka. `--state <fil>` styr jämförelsen.
- Exit-kod 0 = skickat, oförändrat eller torrkörning; 1 = felsvar från IndexNow; 2 = `INDEXNOW_KEY` saknas.

## Licens

Appen (allt i repot utanför `packages/`: panelen, API:t, sajten sitecms.se, skript och dokumentation) är upphovsrättsskyddad
och proprietär, se [`LICENSE`](../LICENSE). Källkoden är synlig för insyn och för att följa utvecklingen, men får inte kopieras,
drivas som tjänst, säljas eller distribueras utan skriftligt tillstånd. Säkerhetsrapporter och förslag är välkomna.
Rotens `package.json` har `"license": "UNLICENSED"` och `"private": true`.

npm-paketen under `packages/` (`sitecms-js`, `sitecms-next`, `sitecms-astro`, `sitecms-nuxt`, `sitecms-sveltekit`) är
MIT-licensierade enligt sina egna `LICENSE`-filer.
