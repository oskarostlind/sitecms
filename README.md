# sitecms

Se PROJECT.md for the project contract.

## Koppla en kundsajt

En ny kundsajt (Next.js 14.2+ med App Router) kopplas med ett kommando och en miljövariabel:

```bash
npx sitecms-next init <api-nyckel>
```

`init` verifierar nyckeln, sparar `CMS_API_KEY` i `.env.local`, installerar `sitecms-next`, skapar
`app/api/sitecms/revalidate/route.ts` och `sitecms.config.ts`, lägger till `"prebuild": "sitecms-next sync"` och
synkar fälten. Sedan läggs `CMS_API_KEY` hos webbhotellet (Vercel, Netlify, Cloudflare, Render, egen server) — det
är den enda variabeln. `CMS_API_URL` är valfri (default `https://sitecms.se`).

- Nyckelbaserade API-routes: `/api/v1/site/{content,posts,posts/<slug>,schema,health,quote-requests}` med `x-api-key`.
- Webhooken till sajtens revalidate-URL är signerad (`x-sitecms-signature: v1=…`, HMAC-SHA256 med `sha256hex(apiKey)`
  över `${timestamp}.${rawBody}`). Panelen visar status för senaste anropet.
- Sajter som inte är Next.js: klistra in webbhotellets deploy hook som revalidate-URL.
- För AI-assistenter: `/llms.txt`, och en färdig prompt under Integration i panelen.
- Äldre integrationer (sitecms-next 0.2 / copy-paste med `CMS_API_URL`, `CMS_SITE`, `CMS_API_KEY`,
  `CMS_REVALIDATE_SECRET` och slug-routes `/api/v1/sites/<slug>/…`) fortsätter fungera oförändrade.

Utvecklardokumentation: `/docs` (källa `app/docs/page.tsx`, snuttar i `lib/integration-snippets.ts`).

## Betalning

Kontrakt: `docs/BILLING.md`. Planer och priser: `lib/billing/plans.ts` (enda källan). Nya konton får 30 dagars
provperiod utan kort; därefter krävs Solo/Studio/Byrå. Efter provperioden utan betalning låses panelen för sajter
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
