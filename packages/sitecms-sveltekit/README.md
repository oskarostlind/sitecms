# sitecms-sveltekit

<!-- sitecms:intro -->
sitecms is a Swedish headless CMS for small businesses: the business owner edits
texts, images, news, services and prices on their own website, and the developer
connects the site with one npm package: `sitecms-next` (Next.js 14.2 or later),
`sitecms-astro` (Astro 5 or later), `sitecms-nuxt` (Nuxt 4), `sitecms-sveltekit`
(SvelteKit 2 or 3 with Svelte 5) or the framework-agnostic core `sitecms-js`, each a typed
client plus a one-command setup with live preview. Drafts, scheduled publishing,
version history, multiple languages, custom content types and custom roles are
included in every plan. The admin panel is in Swedish and English, support is in
Swedish, and prices are in SEK. There are 30 days free without a card. More at
[sitecms.se](https://sitecms.se).

sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar sajten med ett npm-paket för Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.
<!-- /sitecms:intro -->

**This package:** SvelteKit 2 and 3 with Svelte 5: client, `handle` hook, endpoints and components. Set up with `npx sitecms-sveltekit init`.

Koppla en sajt till [sitecms](https://sitecms.se) med **en miljövariabel och
ett kommando**: typad klient, signerad revalidate-endpoint, live-förhandsgranskning
i panelen (SSR), cookiefri trafikmätning och CLI för schema-sync. Bygger på den
ramverksoberoende kärnan [`sitecms-js`](https://www.npmjs.com/package/sitecms-js)
(som installeras automatiskt); inga tredjepartsberoenden. MIT-licens.

- Dokumentation: <https://sitecms.se/docs>
- Priser: <https://sitecms.se/priser>

<!-- sitecms:pris -->
## Pris

- **30 dagar gratis, inget kort.** Under provperioden ingår allt, upp till 20 sajter.
- Därefter betalar kontot för en plan (priset gäller per konto, inte per sajt):
  **Solo** 1 sajt, 149 kr/mån · **Studio** upp till 5 sajter, 499 kr/mån · **Byrå** upp till 20 sajter, 1 490 kr/mån. Allt ingår i alla planer, de skiljer sig bara i antal sajter.
  Årsbetalning kostar tio månader i stället för tolv.
- **Ingen moms tillkommer** — priset är hela beloppet.
- Aktuella priser och planer: <https://sitecms.se/priser>

**Gratis efter provperioden:** Hobby gäller en sajt där kontot är enda medlem, med alla funktioner.

**Utan abonnemang:** har kontot fler sajter eller medlemmar när provperioden är slut och
inget aktivt abonnemang låses panelen så att ingen kan redigera. Innehålls-API:t
fortsätter svara, så sajten visar det innehåll som sparades senast. CLI:ts `sync`
(`sitecms-next sync`, `sitecms-astro sync`, `sitecms-nuxt sync`, `sitecms-sveltekit sync`
eller `sitecms-js sync`) hoppar då över synken med en varning i byggloggen och avslutas
ändå med exit-kod 0, så bygget går igenom. Abonnemang hanteras på
<https://sitecms.se/admin/abonnemang>.
<!-- /sitecms:pris -->

## Kom igång

```bash
npx sitecms-sveltekit init
```

Kör kommandot i projektets rotkatalog (där `package.json` finns). Klistra in
API-nyckeln från **Integration** för sajten i sitecms-panelen (eller kör
`npx sitecms-sveltekit init <nyckel>`). Kommandot:

- kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs,
- sparar `CMS_API_KEY` i `.env.local` (och ser till att `.gitignore` täcker den),
- installerar `sitecms-sveltekit` om det saknas,
- skapar tre endpoints under `src/routes/api/sitecms/`: `revalidate/+server.ts`,
  `events/+server.ts` och `preview/+server.ts` (ett par rader var, se nedan),
- skapar `src/hooks.server.ts` (om den saknas) med `sitecmsHandle`, och i SvelteKit 3
  `src/env.ts` (om den saknas) som deklarerar `CMS_API_KEY` och `CMS_API_URL`,
- skapar `sitecms.config.ts` — från strukturen som redan finns i sitecms, annars ett kort exempel,
- lägger till `"prebuild": "sitecms-sveltekit sync"` i `package.json` (om inget script
  redan kör `sitecms-sveltekit sync`, t.ex. `build`) och synkar direkt,
- skriver ut stegen för layouten, förhandsgranskningen och trafiken (layouten ändras inte).

Det går att köra flera gånger. Exakt vad som rörs:

- **Skrivs aldrig över:** de tre `+server`-filerna, `src/hooks.server.*`, `src/env.*` och
  `sitecms.config.*` — finns de redan hoppas steget över. Finns `hooks.server` utan
  `sitecmsHandle` (eller `src/env` utan `CMS_API_KEY`) skriver `init` ut exakt vad som ska
  läggas till. `+layout.svelte`, `vite.config.*` och `svelte.config.js` rörs aldrig.
- **Kompletteras:** `.env.local` (raden `CMS_API_KEY=…` läggs till),
  `.gitignore` (raden `.env.local` läggs till om den inte redan täcks) och
  `package.json` (bara `scripts.prebuild` ändras; indrag, radslut, BOM och resten av
  filen lämnas som de var).
- **Annan nyckel:** finns redan en annan `CMS_API_KEY` i `.env.local` frågar init innan
  den ersätts (i terminal), annars krävs `--force`. Den gamla raden raderas inte utan
  kommenteras ut: `# CMS_API_KEY=… (ersatt av sitecms-sveltekit init <datum>)`.
- **Ingen `package.json`:** init avbryter utan att skriva något. `--force` sparar ändå
  `CMS_API_KEY` i `.env.local` och hoppar över resten.
- **Inget SvelteKit-projekt** (ingen `@sveltejs/kit` eller `src/routes`): inga endpoints
  skapas; init förklarar hur en deploy hook används i stället.

**Sedan:** lägg `CMS_API_KEY=…` som miljövariabel hos ditt webbhotell (Vercel, Netlify,
egen server …) och deploya. Klart.

### Revalidate-URL:en sätts av produktionsbygget

När bygget körs hos webbhotellet skickar `sitecms-sveltekit sync` sajtens adress
(`siteUrl`) till sitecms, som då sätter revalidate-URL:en
`<adress>/api/sitecms/revalidate` — **bara om den är tom**; befintliga inställningar
skrivs aldrig över. Adressen skickas bara när bygget ser ut som produktion, så att en
preview-adress aldrig fastnar:

| Variabel | Skickas när |
|---|---|
| `CMS_SITE_URL` | alltid (uttryckligen satt) |
| `SITE_URL` | alltid (uttryckligen satt) |
| `VERCEL_PROJECT_PRODUCTION_URL` | `VERCEL_ENV=production` |
| `URL` (Netlify) | `CONTEXT=production` |
| `RENDER_EXTERNAL_URL` | `IS_PULL_REQUEST` är inte `true` |

Den första som gäller används. Hos andra webbhotell: sätt `SITE_URL=https://din-domän.se`
i produktionsmiljön, eller fyll i `https://din-domän.se/api/sitecms/revalidate` under
Integration. Revalidate-URL:en visas maskerad i loggar (en deploy hook-URL är en hemlighet).

Kontrollera kopplingen när som helst: `npx sitecms-sveltekit check` eller `doctor`.

## Miljövariabler (viktigt i SvelteKit 3)

| Variabel | |
|---|---|
| `CMS_API_KEY` | Krävs. Finns under Integration i panelen. Skickas aldrig till webbläsaren. |
| `CMS_API_URL` | Valfri, default `https://sitecms.se`. |
| `CMS_SITE` | Valfri (äldre slug-routes). |
| `CMS_REVALIDATE_SECRET` | Valfri (äldre revalidate-hemlighet). |
| `SITECMS_DEPLOY_HOOK_URL` | Valfri. Deploy hook som revalidate-endpointen anropar (prerenderade sajter). |
| `SITECMS_ISR_BYPASS_TOKEN`, `SITECMS_ISR_PATHS` | Valfria. Vercel ISR, se [Cache och revalidering](#cache-och-revalidering-per-adapter). |

Paketet importerar **inga** av SvelteKits virtuella moduler (`$env/*`, `$app/env/*`):
de finns bara i en app, `$env/*` är utfasade i SvelteKit 3 (och ger en varning vid
import) och `$app/env/private` finns inte i SvelteKit 2. Variablerna läses i ordningen

1. `env` som skickas till ett anrop (`sitecms(event, { env })`, `createRevalidate({ env })` …),
2. `configureSitecms({ env })`, en gång vid uppstart,
3. `process.env`.

I **produktion** (adapter-node, Vercel, Netlify …) räcker `process.env`. Lokalt och vid
bygget läser SvelteKit `.env.local`, men lägger inte värdena i `process.env`; i SvelteKit 3
innehåller dessutom `$app/env/private` (och `$env/dynamic/private`) bara variabler som
deklarerats i `src/env.ts`. Därför skapar `init` det här — som du kan skriva själv:

```ts
// src/hooks.server.ts — SvelteKit 3
import * as env from "$app/env/private";
import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";

configureSitecms({ env });
export const handle = sitecmsHandle;
```

```ts
// src/env.ts — SvelteKit 3: deklarera variablerna (frivilliga, så att ett bygge utan nyckel inte stoppas)
import { defineEnvVars } from "@sveltejs/kit/env";

const optional = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);
export const variables = defineEnvVars({
  CMS_API_KEY: { schema: optional },
  CMS_API_URL: { schema: optional },
});
```

I SvelteKit 2 byter du bara importraden mot `import { env } from "$env/dynamic/private";`
och behöver ingen `src/env`. Saknas nyckeln kastar `sitecms(event)` ett svenskt fel som
säger just detta.

## Använd innehållet

```ts
// src/routes/+page.server.ts
import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => {
  const cms = sitecms(event);                       // läser CMS_API_KEY; preview-token ur requesten
  return { content: await cms.getContent(), posts: await cms.getPosts() };
};
```

```svelte
<!-- src/routes/+page.svelte -->
<script lang="ts">
  import { block, editable, image, text } from "sitecms-sveltekit";
  let { data } = $props();
  const hero = $derived(image(data.content, "home", "hero.image"));
</script>

<h1 {...editable("home", "hero.title")}>{text(data.content, "home", "hero.title", "Välkommen")}</h1>
{#if hero}<img src={hero.src} alt={hero.alt} />{/if}
{@html block(data.content, "home", "intro.body").html}
```

`block(...).html` är färdig HTML från sitecms (richtext) — innehållet kommer från sajtens
egen redaktör, men rendera inte främmande HTML med `{@html}`.

Även `cms.getPost(slug)` (null vid 404), `seo(content, pageSlug)` och `cms.health()`.
**Allt som använder `sitecms(event)` ska ligga i serverkod** (`+page.server.ts`,
`+layout.server.ts`, `+server.ts`, `$lib/server`) — nyckeln får aldrig nå webbläsaren.
`sitecms-sveltekit` (huvudingången) innehåller bara hjälpare och typer och kan importeras överallt.

### Språk och samlingar

```ts
const cms = sitecms(event, { locale: "en" });       // alla anrop på engelska
await cms.getContent({ locale: "de" });              // eller per anrop
const team = await cms.getEntries("medarbetare", { limit: 20 });
const anna = await cms.getEntry("medarbetare", "anna");   // slug eller id, eller null
```

`locale` skickas bara när det är satt. Läs inte `url.searchParams` i en prerenderad sida
(SvelteKit förbjuder det); använd en route-parameter (`/[lang]/…`) och skicka värdet till
`sitecms(event, { locale: event.params.lang })`. Samlingar och språk kräver en sitecms-server
som stöder dem; de deklareras i `sitecms.config` (`defineConfig`) och synkas med `sync`.

Vill du att anropen ska registreras som beroenden i `load` (för `invalidate(url)`):
`sitecms(event, { fetch: event.fetch })`.

## Endpoints

`init` skapar dessa filer; de är bara återexporter:

```ts
// src/routes/api/sitecms/revalidate/+server.ts
export { revalidate as POST } from "sitecms-sveltekit/server";
// src/routes/api/sitecms/events/+server.ts
export { events as POST } from "sitecms-sveltekit/server";
// src/routes/api/sitecms/preview/+server.ts
export { preview as GET } from "sitecms-sveltekit/server";
```

| Endpoint | Gör |
|---|---|
| `revalidate` (`POST`) | Tar emot webhooken när kunden sparar eller publicerar. Verifierar signaturen (`x-sitecms-signature`, med `CMS_API_KEY`): 401 vid fel, 500 utan nyckel, annars `{ revalidated: true }`. Därefter ISR-bypass (om konfigurerad), deploy hook (om `SITECMS_DEPLOY_HOOK_URL`) och din `onRevalidate`. Ett fel i något av dem ger 500, så att sitecms visar det. |
| `events` (`POST`) | Trafikpixeln. Lägger till IP (`event.getClientAddress()`), user agent och land och skickar vidare med `x-api-key`. Svarar alltid 204. |
| `preview` (`GET`) | Panelen öppnar den i en iframe: verifierar token, sätter cookies och svarar 307. `?disable=1` avslutar. |

Med egna inställningar använder du fabrikerna `createRevalidate`, `createEvents` och
`createPreview`:

```ts
import { createRevalidate } from "sitecms-sveltekit/server";
export const POST = createRevalidate({
  onRevalidate: async (payload) => { await clearMyCache(); },
});
```

## Cache och revalidering per adapter

Webhooken har inget att tömma på en SSR-sajt utan cache: sidorna hämtar innehållet vid varje
anrop och kunden ser ändringen direkt. Har du en egen cache, töm den i `onRevalidate`.

| Du kör | Så ser ändringen ut |
|---|---|
| **adapter-node**, SSR utan cache | Direkt. Inget att konfigurera. Egen cache: töm den i `onRevalidate`. |
| **adapter-vercel**, ISR (`export const config = { isr: { expiration: 60, bypassToken } }`) | Sätt `SITECMS_ISR_BYPASS_TOKEN` (samma token, minst 32 tecken) och `SITECMS_ISR_PATHS` (`/,/tjanster`, default `/`). `revalidate` anropar då varje sökväg med `GET` + headern `x-prerender-revalidate: <token>`, som enligt adaptern tömmer och bygger om ISR-cachen. `preview` sätter cookien `__prerender_bypass=<token>` så att förhandsgranskningen går förbi cachen. Webhookens egen origin används om inte `SITE_URL` är satt. |
| **adapter-netlify** | Adaptern har ingen inbyggd ISR. Cachar du svar med `Netlify-CDN-Cache-Control` och taggar dem (`Netlify-Cache-Tag: sitecms` via `setHeaders`), töm taggen i `onRevalidate` med `purgeCache({ tags: ["sitecms"] })` från `@netlify/cache`. |
| **Prerenderade sidor** (`export const prerender = true`) på en sajt med server (adapter-node, -vercel, -netlify) | Innehållet bakas in vid bygget och ändras först vid nästa bygge: sätt `SITECMS_DEPLOY_HOOK_URL` så bygger `revalidate` om sajten (POST till hooken). URL:en är en hemlighet och visas aldrig i fel eller loggar. |
| **adapter-static** (ingen server) | Ingen endpoint kan ta emot webhooken: klistra in deploy hook-URL:en som revalidate-URL under Integration i panelen. |
| **adapter-cloudflare** | Inte testad. `process.env` finns inte alltid; skicka `env` uttryckligen (`sitecms(event, { env })`, `createRevalidate({ env })`). |

Vercel- och Netlify-recepten är byggda på adapterns och Netlifys dokumentation men har inte
körts mot en riktig deployment i det här paketets tester (de körs mot mock med `fetch`).

## Live-förhandsgranskning

Klicka-för-att-redigera i panelen, direkt textbyte medan kunden skriver och omladdning när
ändringen sparats. Fungerar på sidor som renderas på servern vid varje anrop. En prerenderad
sida är statisk och kan inte visa osparade ändringar (hooken körs inte heller för den).

1. `init` har skapat `preview`-endpointen och hooken. `sitecmsHandle` sätter
   `event.locals.sitecmsPreview` och `Content-Security-Policy: frame-ancestors` på HTML-svar så
   att panelen får bädda in sajten (och tar bort `X-Frame-Options`, som annars blockerar iframen).
   Har sajten redan en egen `frame-ancestors` lämnas den; en annan CSP kompletteras. Vill du
   bara öppna sajten för panelen i förhandsgranskning: `createSitecmsHandle({ frameHeaders: "preview" })`.
   Panelens origins är som standard origin för `CMS_API_URL` (annars `https://sitecms.se`) och
   `https://www.sitecms.se`; en egen lista ersätter dem: `createSitecmsHandle({ panelOrigins: ["https://panel.example"] })`.
2. Layoutdata (token följer aldrig med till webbläsaren, bara panelens origin):

   ```ts
   // src/routes/+layout.server.ts
   import { sitecmsLayoutData } from "sitecms-sveltekit/server";
   export const load = (event) => sitecmsLayoutData(event);   // { sitecmsPreview: { panelOrigin } | null }
   ```

3. Komponenter i layouten:

   ```svelte
   <!-- src/routes/+layout.svelte -->
   <script lang="ts">
     import { SitecmsPreview } from "sitecms-sveltekit/preview";
     import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";
     let { data, children } = $props();
   </script>

   {@render children()}
   <SitecmsPreview preview={data.sitecmsPreview} />
   <SitecmsAnalytics disabled={!!data.sitecmsPreview} />
   ```

4. Markera redigerbara element med `{...editable("home", "hero.title")}` (se ovan).

`<SitecmsPreview />` laddar klientskriptet (`sitecms-js/preview-client`) med dynamisk import
bara när servern sagt att förhandsgranskning är aktiv — vanliga besökare får inget extra
JavaScript. Vid `refresh` från panelen hämtas sidans data om — med `refreshAll()` i
SvelteKit 3 (och Kit 2-versioner som har den), annars `invalidateAll()` — så sidans
`load`-funktioner körs om med preview-token (ingen sidomladdning), och `ready` skickas igen
efter varje klientnavigering (`afterNavigate`). Funktionen väljs vid körning, så varken Kit 2
(saknad export) eller Kit 3 (utfasad funktion) ger varningar. Utanför panelen visas en liten
bar med "Avsluta".

Cookiesen är `HttpOnly; Secure; SameSite=None; Partitioned` (lax på `http://localhost`) så
att de fungerar i panelens iframe.

## Trafik

`<SitecmsAnalytics />` skickar en sidvisning till `/api/sitecms/events` vid första visningen
och efter varje klientnavigering (`afterNavigate`). Inga cookies, ingen localStorage. Inget
skickas i förhandsgranskningen, från localhost, automatiserade webbläsare eller kända bottar.
sitecms lagrar bara dagsaggregat.

- Bakom en proxy: ställ in adapterns IP-header (adapter-node: `ADDRESS_HEADER` och `XFF_DEPTH`),
  annars får alla besökare proxyns adress.
- Pixeln skickas som `application/json` till sajtens egen origin (ingen preflight).
  SvelteKits CSRF-skydd (`csrf.checkOrigin`) gäller bara formulärtyper (`text/plain`,
  `application/x-www-form-urlencoded`, `multipart/form-data`), så events-endpointen fungerar
  även bakom en proxy där SvelteKit inte vet sajtens riktiga adress. Endpointen tar fortfarande
  emot `text/plain` från äldre klienter — då gäller CSRF-skyddet (sätt `ORIGIN` på adapter-node
  bakom en proxy).

## Prerenderat eller SSR

| | SSR | Prerenderat (`prerender = true`) |
|---|---|---|
| Innehållet | hämtas vid varje anrop | hämtas vid bygget (kräver `CMS_API_KEY` då) |
| Ny kunduppgift syns | direkt (eller efter `revalidate` med egen cache/ISR) | efter nytt bygge: deploy hook |
| Live-förhandsgranskning | ja | nej (statisk fil) |
| `sitecms(event)` | ja | ja (läser inte `getClientAddress` eller `url.searchParams`) |
| `sitecmsHandle` (frame-ancestors) | körs | körs vid bygget, inte vid anrop |
| `revalidate`/`events`/`preview` | ja, kräver server | kräver en server; på adapter-static används deploy hook direkt |

## CLI

```
sitecms-sveltekit init [nyckel] [--force] [--no-install]   Koppla projektet (en gång)
sitecms-sveltekit sync [--prune] [--strict] [--config <fil>]
sitecms-sveltekit doctor                                   Node, paketet, nyckeln, configen, anslutningen, webhooken
sitecms-sveltekit check                                    Verifierar nyckeln och visar webhook-status
sitecms-sveltekit pull                                     Skriver ut strukturen i sitecms (JSON)
```

`sync` bryter aldrig ett bygge: saknas nyckeln hoppas steget över (varning i CI, `--strict`
för att faila), och är sajtens panel låst (inget abonnemang) visas en varning och bygget fortsätter.

## Exporter

**`sitecms-sveltekit`** (hjälpare och typer, inget från SvelteKit): `text`, `image`, `block`,
`seo`, `editable`, `defineConfig`, konstanter (`PREVIEW_ROUTE_PATH` …) och typerna `Content`,
`Page`, `Block`, `Post`, `PostSummary`, `Service`, `Seo`, `Entry`, `Collection`, `SitecmsConfig` m.fl.

**`sitecms-sveltekit/server`**: `sitecms(event, options?)`, `sitecmsHandle`, `createSitecmsHandle`,
`sitecmsLayoutData`, `isPreview`, `previewState`, `revalidate`, `createRevalidate`, `events`,
`createEvents`, `preview`, `createPreview`, `configureSitecms`, samt `createSitecms`, `SitecmsError`,
`hashIp`, `verifyWebhook`, `previewFrameHeaders`, `getPreviewToken`, `readPreviewState`.

**`sitecms-sveltekit/analytics`**: `SitecmsAnalytics`. **`sitecms-sveltekit/preview`**: `SitecmsPreview`.

## Versioner

Testat med SvelteKit 3.4 (Svelte 5.59, Vite 8.4, adapter-node 6) och SvelteKit 2.70 (Vite 7,
adapter-node 5). SvelteKit 3 kräver Node 22.17+ och TypeScript 6+; själva paketet och CLI:t
fungerar från Node 18.17. Peer-beroenden: `@sveltejs/kit` ^2 eller ^3, `svelte` ^5.

## Licens

MIT
