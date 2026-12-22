# Betalning — arkitekturkontrakt (beslutat 2026-11-30)

Mål: sitecms blir en kommersiell produkt. Nya konton testar allt gratis i 30 dagar
utan kort, sedan krävs en betald plan. Ingen kundsajt ska någonsin gå sönder på
grund av en obetald faktura.

## Beslut (Oskar)

- **Per konto, nivåer.** Det är kontot (utvecklaren/ägaren) som betalar, inte sajten.
- **Planer** (`lib/billing/plans.ts`, enda källan): Solo 1 sajt 149 kr/mån, Studio 5 sajter
  499 kr/mån, Byrå 20 sajter 1 490 kr/mån. Ingen moms (se "Moms"). Årsbetalning = 10 månader.
  Alla funktioner ingår i alla planer; bara antal sajter skiljer. Från release 1.0 gäller det även utkast, schemalagd
  publicering, versionshistorik, flera språk, egna innehållstyper, egna roller och alla ramverkspaket, med samma gränser
  per sajt i alla planer (`INCLUDED_FEATURES` i plans.ts, `LIMITS` i `lib/site-facts.ts`).
- **30 dagar gratis**, fullt ut, utan kort. Upp till 20 sajter under provperioden.
- **Efter provperioden utan betalning:** Hobby om kontot har en sajt och är ensamt på den, annars låses panelen. API:t lever. Kundsajten visar
  senast sparat innehåll. Ingen kan redigera förrän ägaren betalar.

## Modell

Betalande part = en `users`-rad. Ny tabell `billing_accounts` (1:1 med users, skapas lat):

| kolumn | |
|---|---|
| `user_id` uuid PK → users (cascade) | |
| `status` text | `trialing` \| `active` \| `past_due` \| `canceled` \| `exempt` |
| `plan` text null | `solo` \| `studio` \| `byra` |
| `interval` text null | `month` \| `year` |
| `trial_ends_at` timestamptz | |
| `stripe_customer_id`, `stripe_subscription_id` text null (unika) | |
| `current_period_end` timestamptz null | |
| `cancel_at_period_end` boolean default false | |
| `trial_reminder_sent_at`, `trial_ended_mail_sent_at` timestamptz null | |
| `payment_failed_mail_sent_at` timestamptz null | nollställs när betalningen gått igenom |
| `created_at`, `updated_at` | |

Plus `stripe_events (id text PK, type, received_at)` för idempotenta webhooks (och
engångsmarkörer `audit:subscribed:<sub>`, `audit:duplicate_canceled:<sub>`).

Plus `sites.billing_trial_ends_at` timestamptz null (migration `0011_site_trial.sql`), se
"Provperiod per sajt".

Migration `drizzle-manual/0010_billing.sql` (idempotent):
- skapar tabellerna
- **Befintliga konton:** `role='admin'` → `exempt`. Alla andra befintliga users (ägare
  som redaktörer) → `trialing` med `trial_ends_at = now() + 30 dagar` (de får hela
  provperioden från lanseringen, inte från när de skapade kontot).
- Nya konton får raden när den först behövs: `trial_ends_at = users.created_at + 30 d`.

## Hobby (gratisnivå, 2026-12-22)

Efter provperioden, eller när ett abonnemang avslutats, fortsätter kontot gratis om det är betalansvarigt
för **högst en sajt** och **ingen annan är medlem** på den. Alla funktioner ingår. Härlett tillstånd
`{ kind: "free" }` ur `hobbyOrLocked` (`lib/billing/rules.ts`); ingen kolumn, inget Stripe-pris.

- Admin-konton räknas inte som medlemmar. `over_limit` påverkas inte.
- Inbjudan på en Hobby-sajt nekas (`?error=hobby-solo`). En inbjudan från provperioden som accepteras
  efteråt låser sajten tills medlemmen tas bort eller ägaren väljer en plan.
- `/api/stats` räknar dem i `billing.free`.

## Vem betalar för en sajt

Sajtens **betalansvarige** = `sites.created_by_user_id` om den användaren fortfarande är
owner-medlem, annars äldsta owner-medlemskapet. Finns ingen (seedade sajter, eller
ägaren är admin) → sajten är `exempt` och aldrig låst.

"Antal sajter" för en plan = sajter där användaren är betalansvarig.

### Provperiod per sajt

`sites.billing_trial_ends_at` sätts första gången sajten får en betalansvarig
(betalansvariges `trial_ends_at`; vid `createSite`, annars lat vid första läsning) och
ändras aldrig — med ett enda undantag: admin kan uttryckligen ge kontot en ny provperiod
(`/admin/anvandare`, se "Gratis åtkomst och provperiod"), och då skrivs datumet över på
sajter där kontot är betalansvarigt. Det är det enda stället kolumnen får skrivas över
(`setPayerSiteTrialDates` i `lib/actions/billing-admin.ts`). En sajt vars betalansvarige har `trial` men vars eget datum passerat är
låst (`trial_ended`) — en provperiod kan alltså inte förlängas genom att flytta sajten
till ett nyare konto. Migration 0011 sätter `now() + 30 d` på befintliga sajter med en
betalansvarig som inte är admin/exempt. Ren regel: `siteBillingState(payerState,
siteTrialEndsAt, now)`.

## Gratis åtkomst och provperiod (admin)

Bara admin (`requireAdmin`), på `/admin/anvandare`, kolumnen Abonnemang. Actions i
`lib/actions/billing-admin.ts` (redirect `?success=…`/`?error=…`, `ConfirmButton`), rena regler i
`lib/billing/rules.ts`, UI i `components/admin/UserBillingControls.tsx`. Migration
`drizzle-manual/0012_billing_exempt.sql` (idempotent): `billing_accounts.exempt_note text`,
`exempt_granted_by uuid`, `exempt_granted_at timestamptz`.

- **Ge gratis åtkomst** (`grantExemptAction`): `status = 'exempt'` (raden skapas om den saknas),
  valfri anteckning (max 200 tecken), vem/när sparas. Listan visar "Gratis · <anteckning>"
  (admin visas fortsatt som "Undantagen"). Ett gratis konto låses aldrig men får skapa sajter
  bara upp till `TRIAL_MAX_SITES` (`BillingState.exempt.maxSites`; admin har inget tak).
  Provperiodsmejl skickas inte (`trialMailDue` kräver `trialing`).
- **Levande prenumeration:** görs ett konto med levande Stripe-prenumeration gratis dras den
  fortfarande. Bekräftelsen varnar för det och har kryssrutan "Avsluta prenumerationen i
  Stripe också" som anropar `cancelSubscriptionsForDeletion` (`lib/billing/cancel.ts`) *före*
  ändringen — misslyckas Stripe ändras ingenting (`?error=billing-cancel-grant`).
- **Webhook-synken skriver aldrig över `exempt`.** `syncSubscription` går för exempt-rader
  genom `exemptSnapshotUpdate`: plan, intervall, period, uppsägningsflagga och
  prenumerations-id sparas, men `status` finns inte i uppdateringen, och `UPDATE`:en har
  `WHERE status = 'exempt'` (och den vanliga synken `status <> 'exempt'`) så att ett byte
  mellan läsning och skrivning inte kan skriva över. Avslutad prenumeration rensar bara id:t.
- **Ta bort gratis åtkomst** (`revokeExemptAction`, regeln `revokeExemptPlan`): levande
  prenumeration i Stripe (listas live, äldsta behålls) → kontot sätts till `trialing` och
  synkas direkt från Stripe (misslyckas synken ligger kontot kvar i 30 dagars provperiod tills
  nästa webhook, `?error=billing-sync`); annars `trialing` med `now() + 30 d`. Anteckning och
  beviljare nollas, provperiodsmejlen kan gå igen. Sajter där kontot är betalansvarigt får
  `sites.billing_trial_ends_at` satt till samma datum.
- **Ändra provperiod** (`changeTrialAction`, `validateTrialEnd`, `canChangeTrial`): datumfält
  (`YYYY-MM-DD`), provperioden gäller hela den dagen i svensk tid, måste vara i framtiden och
  högst 365 dagar fram. Bara för konton med status `trialing` som är i provperiod eller låsta
  med `trial_ended`. Uppdaterar kontots `trial_ends_at` och sajtdatumet (samma undantag som
  ovan) och nollar provperiodsmejlens markörer.
- **Audit:** `billing.exempt_granted`, `billing.exempt_revoked`, `billing.trial_changed`
  (svenska etiketter i `lib/audit-labels.ts`, svensk detail med e-post och datum).
- Admin-konton är alltid exempt och kan inte ändras här (`?error=billing-admin`).

## Åtkomst (`lib/billing/access.ts`)

Ren funktion + en DB-läsare. Rena delen ska ha tester utan databas.

```ts
type BillingState =
  | { kind: "exempt"; maxSites?: number }   // maxSites saknas för admin; = TRIAL_MAX_SITES för gratis konton
  | { kind: "trial"; endsAt: Date; daysLeft: number }
  | { kind: "active"; plan: PlanId; maxSites: number; periodEnd: Date | null; cancelAtPeriodEnd: boolean }
  | { kind: "past_due"; plan: PlanId; maxSites: number }   // betalning misslyckad — INTE låst, banner
  | { kind: "locked"; reason: "trial_ended" | "canceled" }
  | { kind: "locked"; reason: "over_limit"; plan: PlanId; maxSites: number; siteCount: number };

resolveBillingState(row | null, userCreatedAt, now, siteCount): BillingState   // ren
getBillingState(userId): Promise<BillingState>
getSiteBilling(siteId): Promise<{ payerId: string | null; state: BillingState; locked: boolean }>
canCreateSite(state, ownedSiteCount): { ok: true } | { ok: false; reason: "locked" | "limit" }
siteBillingState(payerState, siteTrialEndsAt, now): BillingState   // ren
```

- `past_due` låser inte (Stripe försöker dra kortet igen i ~3 veckor; när Stripe ger upp
  blir prenumerationen `canceled` eller `unpaid` → låst).
- Avslutad prenumeration (`cancel_at_period_end`) är aktiv tills perioden tar slut.
- **Fler sajter än planen rymmer** (t.ex. nedgradering i portalen; i kassan går det inte
  att välja en för liten plan): kontot är `locked` med `reason: "over_limit"` (plan och
  maxSites följer med i state) tills det uppgraderar eller tar bort sajter. Gäller både
  `active` och `past_due`. Att radera en sajt är alltid öppet, så kontot kan alltid ta
  sig ur låsningen själv. `canCreateSite` → `limit`.

## Låsning — vad som stängs

Låst sajt = `siteBillingState(betalansvariges state, sajtens provperiodsdatum)` är `locked`.

**Stängt:** alla server actions som ändrar innehåll, struktur, media, medlemmar,
integration och inställningar för sajten; `/api/upload`; `…/preview`-sessioner;
"Räkna om" SEO. `POST …/schema` skriver ingenting men svarar 200
`{ ok: true, locked: true, created/updated/pruned: 0 }` — `sitecms-next sync` körs som
prebuild hos kunden och ett felsvar skulle stoppa kundens deploy.

**Säkerhetsventil — alltid öppet även på låst sajt:** att ta bort åtkomst får aldrig
blockeras av en obetald faktura: `removeMember`, `revokeInvite`, `deleteApiKey` (och
`removeSite`). Att lägga till eller ändra (bjuda in, byta roll, skapa nyckel) är stängt.

**Öppet — rör inte:** `GET …/content`, `…/posts`, `…/health` (kundsajten lever);
`POST …/events` och `POST …/quote-requests` (+attachments) — besökarnas förfrågningar
ska aldrig tappas; läsa allt i panelen inklusive förfrågningar; radera sajten; exportera.

Implementering: en central `assertSiteWritable(siteId)` i `lib/billing/guard.ts` som
redirectar till `/admin/sites/[siteId]?error=locked`. Anropas från `requireSiteAccess*`-
kedjan via nya varianter (`requireSiteWrite`, `requireSiteOwnerWrite`) som actions byter
till — **läs-sidor behåller de gamla guardsen**. Gå igenom varje fil i `lib/actions/`
och varje muterande API-route; lista i slutrapporten vilka som bytts och vilka som
medvetet lämnats.

`createSite`: `canCreateSite` → `?error=locked` / `?error=site-limit` med länk till
abonnemangssidan.

## Panel

- `/admin/abonnemang` (alla inloggade som äger minst en sajt eller saknar sajter; för
  rena redaktörer: förklarande text). Visar status, dagar kvar, plan, antal sajter av
  max, nästa dragning. Planväljare månad/år → Checkout. Aktiv → "Hantera abonnemang"
  → Stripe-portalen (byta plan, kort, fakturor, avsluta).
- Planer med `maxSites` < antal ägda sajter är avstängda i väljaren med förklaring.
- `AdminShell`: menyrad "Abonnemang" under Konto. Banner överst i panelen:
  provperiod ≤ 7 dagar kvar (ägare), `past_due` (ägare), låst (ägare: "Välj plan";
  `over_limit`: "Du har N sajter men planen X rymmer M. Uppgradera eller ta bort
  sajter." med länk till abonnemangssidan/portalen; redaktör: "Kontot som äger sajten
  har inget aktivt abonnemang – hör av dig till den som byggt sajten"). Aldrig banner
  för `exempt`.
- Redaktörer ser på abonnemangssidan sitt eget kontos provperiod (räknas från att
  kontot skapades; konton som fanns vid lanseringen fick 30 dagar från den).
- Samma designsystem och svensk text som resten (se docs/DESIGN.md, docs/SELF-SERVICE.md).

## Stripe

- Beroende: `stripe` (npm). Klient i `lib/billing/stripe.ts`, lat, API-versionen pinnad
  till paketets (`Stripe.API_VERSION`).
- **Checkout Session** `mode: subscription`, pris via `lookup_keys`, `client_reference_id =
  userId`, `metadata.userId`, kund skapas/återanvänds (`stripe_customer_id`), `locale: "sv"`,
  `billing_address_collection: required`, `tax_id_collection` och `automatic_tax` bara
  när `STRIPE_AUTOMATIC_TAX=1` (se "Moms"), `allow_promotion_codes: true`.
  Kundens öppna Checkout-sessioner expireras innan en ny skapas. Ett konto med levande
  abonnemang skickas inte till kassan.
  Ingen Stripe-trial — provperioden sköts i appen. success → `/admin/abonnemang?success=1`.
- **Portal** för allt efter köp. Planbyte görs i portalen. Sessionen använder Stripes
  standardkonfiguration (dashboarden), eller `STRIPE_PORTAL_CONFIGURATION` om satt.
- **Webhook** `POST /api/stripe/webhook` (nodejs runtime, rå body, signatur verifieras,
  idempotent: event-id:t tas atomiskt med `INSERT … ON CONFLICT DO NOTHING RETURNING`,
  bara den som skapar raden behandlar eventet, raden tas bort om behandlingen kastar):
  `checkout.session.completed`,
  `customer.subscription.created|updated|deleted`, `invoice.payment_failed`,
  `invoice.paid`. Sanningen är alltid prenumerationsobjektet — hämta det från Stripe och
  spegla (`status`, plan via lookup_key, `current_period_end` från prenumerationsposterna,
  `cancel_at_period_end`/`cancel_at`). Ur eventet läses bara typ och objekt-id.
  Stripe-status → vår: `active|trialing` → `active`; `past_due|incomplete` → `past_due`;
  `canceled|incomplete_expired|unpaid|paused` → `canceled` (låst).
  `billing.subscribed` loggas högst en gång per prenumeration (engångsmarkör i databasen).
- **Dubbla prenumerationer:** efter varje synk av en levande prenumeration listas kundens
  alla prenumerationer i Stripe. Finns fler än en levande behålls den äldsta (created,
  sedan id), övriga avslutas direkt (utan proration) och deras senaste betalda
  faktura återbetalas i sin helhet; audit `billing.duplicate_canceled`. Oberoende av eventordning.
- **Kontoavslut** (eget i `account.ts`, admin i `users.ts`): levande prenumerationer
  avslutas direkt innan användaren raderas. Misslyckas Stripe-anropet avbryts
  raderingen med ett fel. Utan `STRIPE_SECRET_KEY` hoppas steget över.
- `scripts/stripe-setup.ts` (`npm run stripe:setup`): idempotent. Befintliga priser (via
  lookup_key) rörs aldrig — avvikelser i belopp/intervall/valuta rapporteras (exit 2).
  Saknade priser skapas (SEK). Portalkonfiguration bara med `--portal`. Läser
  `STRIPE_SECRET_KEY` från miljön. Skriver aldrig ut nyckeln.
- **Utan `STRIPE_SECRET_KEY`** ska allt bygga och köra: abonnemangssidan visar planerna
  men knappen är ersatt med "Betalning öppnar snart", och **ingenting låses**
  (`billingEnforced()` = nyckel + webhook-hemlighet finns). Så kan koden mergas innan
  Oskar lagt in nycklarna.
- Env: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_AUTOMATIC_TAX` (valfri, av),
  `STRIPE_PORTAL_CONFIGURATION` (valfri).

## Moms (beslut 2026-11-30)

Företaget bakom sitecms är **inte momsregistrerat**. Ingen moms tas ut; priset som visas
är hela beloppet kunden betalar, och Stripes kvitton visar ingen moms. Ingen text får
lova moms eller momsavdrag, och JSON-LD-offers har inget `valueAddedTaxIncluded`.
`STRIPE_AUTOMATIC_TAX` är av som standard; med den av är även `tax_id_collection` av.

**Den dag företaget momsregistreras:** sätt `STRIPE_AUTOMATIC_TAX=1` (slår på Stripe Tax
och momsnummer i kassan), se till att priserna har `tax_behavior` (eller en standard i
Stripe Tax), och ändra texterna:
- `lib/site-facts.ts` `PRICE_NOTE` (används av /fakta, llms.txt, llms-full.txt, jämförelser
  och guiden "Vad kostar ett CMS…")
- `lib/pricing-content.ts` (`pricingAnswer` och FAQ "Ingår moms i priserna?")
- `components/public/PricingCards.tsx`, `app/(sv)/priser/page.tsx` (description), `app/(sv)/page.tsx`
  (FAQ och prislista), `lib/compare/us.ts` (`pricingShort`)
- `lib/pages/content/{fakta,vad-ar-ett-cms,for-utvecklare,for-foretag,basta-cms-for-nextjs,basta-cms-for-smaforetag}.ts`
- `lib/guides/content/{cms-for-nextjs-sa-valjer-du,vad-kostar-ett-cms-for-en-foretagssajt}.ts`
- `app/admin/abonnemang/page.tsx` (texten över planerna), `lib/billing/plans.ts` (kommentar)
- `lib/seo.ts` `planOffer` (lägg tillbaka `valueAddedTaxIncluded` med rätt värde)

## Mejl (lib/emails.ts-mönstret, Resend)

Via dagliga cronen (`/api/cron/daily`): 5 dagar före provperiodens slut, och dagen den
tar slut. Från webhook: betalning misslyckad, kvitto behövs inte (Stripe skickar).
Skickas bara till betalansvariga med minst en sajt. Markeras i `billing_accounts` så
de aldrig dubbelskickas.

## Övrigt

- Audit: `billing.checkout_started`, `billing.subscribed`, `billing.plan_changed`,
  `billing.canceled`, `billing.payment_failed`, `billing.duplicate_canceled` med svenska
  etiketter.
- `/api/stats` (Mission Control): `billing: { trialing, active, pastDue, locked, mrr, exempt }`
  (`mrr` i öre; `over_limit` räknas som låst men ingår i MRR). `exempt` = icke-admin-konton med
  gratis åtkomst; de räknas aldrig i `trialing`, `locked` eller `mrr`, inte ens med en
  sparad plan. Admin-konton ingår inte.
- Admin-vyn Användare: kolumn med plan/status, "Gratis · <anteckning>" och admin-kontroller
  (se "Gratis åtkomst och provperiod").
- Tester: `npm run test:billing` (tsx-skript som övriga) — `resolveBillingState`,
  `canCreateSite`, betalansvarig-val, webhook-statusmappning, `over_limit`, provperiod per
  sajt, dubblettval och säkerhetsventilen. Gratis åtkomst: exempt överlever synken
  (`exemptSnapshotUpdate`), revoke-regeln, datumvalidering inklusive sommartid, vilka konton
  provperioden får ändras för, `exempt` i statistiken och att inga provperiodsmejl går till exempt.
