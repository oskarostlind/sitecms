# Betalning — arkitekturkontrakt (beslutat 2026-11-30)

Mål: sitecms blir en kommersiell produkt. Nya konton testar allt gratis i 30 dagar
utan kort, sedan krävs en betald plan. Ingen kundsajt ska någonsin gå sönder på
grund av en obetald faktura.

## Beslut (Oskar)

- **Per konto, nivåer.** Det är kontot (utvecklaren/ägaren) som betalar, inte sajten.
- **Planer** (`lib/billing/plans.ts`, enda källan): Solo 1 sajt 149 kr/mån, Studio 5 sajter
  499 kr/mån, Byrå 20 sajter 1 490 kr/mån. Exkl. moms. Årsbetalning = 10 månader.
  Alla funktioner ingår i alla planer; bara antal sajter skiljer.
- **30 dagar gratis**, fullt ut, utan kort. Upp till 20 sajter under provperioden.
- **Efter provperioden utan betalning: panelen låses, API:t lever.** Kundsajten visar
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
| `created_at`, `updated_at` | |

Plus `stripe_events (id text PK, type, received_at)` för idempotenta webhooks.

Migration `drizzle-manual/0010_billing.sql` (idempotent):
- skapar tabellerna
- **Befintliga konton:** `role='admin'` → `exempt`. Alla andra befintliga users som äger
  minst en sajt → `trialing` med `trial_ends_at = now() + 30 dagar` (de får hela
  provperioden från lanseringen, inte från när de skapade kontot).
- Nya konton får raden när den först behövs: `trial_ends_at = users.created_at + 30 d`.

## Vem betalar för en sajt

Sajtens **betalansvarige** = `sites.created_by_user_id` om den användaren fortfarande är
owner-medlem, annars äldsta owner-medlemskapet. Finns ingen (seedade sajter, eller
ägaren är admin) → sajten är `exempt` och aldrig låst.

"Antal sajter" för en plan = sajter där användaren är betalansvarig.

## Åtkomst (`lib/billing/access.ts`)

Ren funktion + en DB-läsare. Rena delen ska ha tester utan databas.

```ts
type BillingState =
  | { kind: "exempt" }
  | { kind: "trial"; endsAt: Date; daysLeft: number }
  | { kind: "active"; plan: PlanId; maxSites: number; periodEnd: Date | null; cancelAtPeriodEnd: boolean }
  | { kind: "past_due"; plan: PlanId; maxSites: number }   // betalning misslyckad — INTE låst, banner
  | { kind: "locked"; reason: "trial_ended" | "canceled" };

resolveBillingState(row | null, userCreatedAt, now): BillingState   // ren
getBillingState(userId): Promise<BillingState>
getSiteBilling(siteId): Promise<{ payerId: string | null; state: BillingState; locked: boolean }>
canCreateSite(state, ownedSiteCount): { ok: true } | { ok: false; reason: "locked" | "limit" }
```

- `past_due` låser inte (Stripe försöker dra kortet igen i ~3 veckor; när Stripe ger upp
  blir prenumerationen `canceled` → låst).
- Avslutad prenumeration (`cancel_at_period_end`) är aktiv tills perioden tar slut.
- Fler sajter än planen tillåter (nedgradering blockeras i kassan, men kan uppstå): inget
  låses, men nya sajter kan inte skapas.

## Låsning — vad som stängs

Låst sajt = betalansvariges state är `locked`.

**Stängt:** alla server actions som ändrar innehåll, struktur, media, medlemmar,
integration och inställningar för sajten; `/api/upload`; `POST …/schema` (schema-sync);
`…/preview`-sessioner; "Räkna om" SEO.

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
  redaktör: "Kontot som äger sajten har inget aktivt abonnemang – hör av dig till den
  som byggt sajten"). Aldrig banner för `exempt`.
- Samma designsystem och svensk text som resten (se docs/DESIGN.md, docs/SELF-SERVICE.md).

## Stripe

- Beroende: `stripe` (npm). Klient i `lib/billing/stripe.ts`, lat, `server-only`.
- **Checkout Session** `mode: subscription`, pris via `lookup_keys`, `client_reference_id =
  userId`, `metadata.userId`, kund skapas/återanvänds (`stripe_customer_id`), `locale: "sv"`,
  `tax_id_collection` på, `billing_address_collection: required`,
  `automatic_tax` på när `STRIPE_AUTOMATIC_TAX=1`, `allow_promotion_codes: true`.
  Ingen Stripe-trial — provperioden sköts i appen. success → `/admin/abonnemang?success=1`.
- **Portal** för allt efter köp. Planbyte görs i portalen (konfigureras av setup-skriptet).
- **Webhook** `POST /api/stripe/webhook` (nodejs runtime, rå body, signatur verifieras,
  idempotent via `stripe_events`): `checkout.session.completed`,
  `customer.subscription.created|updated|deleted`, `invoice.payment_failed`,
  `invoice.paid`. Sanningen är alltid prenumerationsobjektet — hämta det från Stripe och
  spegla (`status`, plan via lookup_key, `current_period_end`, `cancel_at_period_end`).
  Stripe-status → vår: `active|trialing` → `active`; `past_due|unpaid|incomplete` →
  `past_due`; `canceled|incomplete_expired` → `canceled`.
- `scripts/stripe-setup.ts` (`npm run stripe:setup`): idempotent, skapar produkter + sex
  priser med lookup_keys (SEK, `tax_behavior: exclusive`) och portalkonfiguration. Läser
  `STRIPE_SECRET_KEY` från miljön. Skriver aldrig ut nyckeln.
- **Utan `STRIPE_SECRET_KEY`** ska allt bygga och köra: abonnemangssidan visar planerna
  men knappen är ersatt med "Betalning öppnar snart", och **ingenting låses**
  (`billingEnforced()` = nyckel + webhook-hemlighet finns). Så kan koden mergas innan
  Oskar lagt in nycklarna.
- Env: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_AUTOMATIC_TAX` (valfri).

## Mejl (lib/emails.ts-mönstret, Resend)

Via dagliga cronen (`/api/cron/daily`): 5 dagar före provperiodens slut, och dagen den
tar slut. Från webhook: betalning misslyckad, kvitto behövs inte (Stripe skickar).
Skickas bara till betalansvariga med minst en sajt. Markeras i `billing_accounts` så
de aldrig dubbelskickas.

## Övrigt

- Audit: `billing.checkout_started`, `billing.subscribed`, `billing.plan_changed`,
  `billing.canceled`, `billing.payment_failed` med svenska etiketter.
- `/api/stats` (Mission Control): lägg till `billing: { trialing, active, pastDue, locked, mrr }`.
- Admin-vyn Användare: kolumn med plan/status.
- Tester: `npm run test:billing` (tsx-skript som övriga) — `resolveBillingState`,
  `canCreateSite`, betalansvarig-val, webhook-statusmappning.
