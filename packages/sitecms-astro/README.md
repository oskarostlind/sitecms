# sitecms-astro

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

**This package:** Astro 5 or later: a typed client and an Astro integration that adds the webhook, preview and analytics routes. Set up with `npx sitecms-astro init`.

Koppla en Astro-sajt till [sitecms](https://sitecms.se) med **en miljövariabel och
ett kommando**: typad klient, en Astro-integration som lägger till webhook-,
förhandsgransknings- och trafikrutter, live-förhandsgranskning i panelen,
offertförfrågningar med bilagor, cookiefri trafikmätning och CLI för schema-sync.
Bygger på den ramverksoberoende kärnan
[`sitecms-js`](https://www.npmjs.com/package/sitecms-js) (som installeras
automatiskt); inga tredjepartsberoenden. MIT-licens.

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
npx sitecms-astro init
```

Kör kommandot i projektets rotkatalog (där `package.json` finns). Klistra in
API-nyckeln från **Integration** för sajten i sitecms-panelen (eller kör
`npx sitecms-astro init <nyckel>`). Kommandot:

- kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs,
- sparar `CMS_API_KEY` i `.env.local` (och ser till att `.gitignore` täcker den),
- installerar `sitecms-astro` om det saknas,
- lägger `import sitecms from "sitecms-astro/integration"` och `sitecms()` i
  `astro.config.*` — går det inte att ändra filen entydigt skrivs exakt vad som ska dit ut,
- skapar `sitecms.config.ts` — från strukturen som redan finns i sitecms; annars gissad
  ur anropen i koden (`text(content, "home", "hero.title")`, `image(…)`, `block(…)`,
  `seo(…)`, `editable(…)` med strängar som sida och fält); hittas inget ett kort exempel,
- lägger till `"prebuild": "sitecms-astro sync"` i `package.json` (om inget script
  redan kör `sitecms-astro sync`) och synkar direkt.

Rutterna (`/api/sitecms/revalidate`, `/events`, `/preview`) skapas **inte** som filer i
projektet — integrationen lägger till dem.

Det går att köra flera gånger. Exakt vad som rörs:

- **Skrivs aldrig över:** `sitecms.config.*`. `astro.config.*` får bara en importrad och
  `sitecms()` i `integrations` (och bara om `sitecms()` saknas); resten av filen, radslut
  och citattecken lämnas som de var.
- **Kompletteras:** `.env.local` (raden `CMS_API_KEY=…` läggs till), `.gitignore`
  (raden `.env.local` om den inte redan täcks) och `package.json` (bara `scripts.prebuild`).
  Paketinstallationen (`npm install` m.fl.) uppdaterar `package.json` och lockfilen som vanligt.
- **Annan nyckel:** finns redan en annan `CMS_API_KEY` i `.env.local` frågar init innan den
  ersätts (i terminal), annars krävs `--force`. Den gamla raden kommenteras ut, raderas inte.
- **Ingen `package.json`:** init avbryter utan att skriva något. `--force` sparar ändå
  `CMS_API_KEY` i `.env.local` och hoppar över resten.

**Sedan:** lägg `CMS_API_KEY=…` som miljövariabel hos ditt webbhotell och deploya. Klart.

Gör det för hand i stället:

```js
// astro.config.mjs
import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import sitecms from "sitecms-astro/integration";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [sitecms()],
});
```

```ts
// src/env.d.ts — typer för Astro.locals.sitecms (valfritt)
/// <reference types="sitecms-astro/env" />
```

## Statiskt eller on-demand? Vad kräver vad

Astro bygger statiskt som standard. Det mesta av sitecms fungerar då, men tre saker
kräver att sidor eller rutter renderas **vid anropet** (en adapter: Node, Vercel,
Netlify, Cloudflare …). Integrationen känner av det: utan adapter läggs inga rutter till
(och byggloggen säger det), med adapter läggs de till. `astro dev` kör alltid rutterna.

| | Rent statisk sajt (ingen adapter) | `output: "static"` + adapter | `output: "server"` + adapter |
|---|---|---|---|
| Hämta innehåll (`getContent` m.fl.) | vid bygget | vid bygget (förrenderade sidor) eller vid anropet (sidor med `prerender = false`) | vid varje anrop |
| Kunden sparar eller publicerar → sajten uppdateras | **deploy hook**: bygget körs om. Klistra in hookens URL som revalidate-URL i sitecms | `/api/sitecms/revalidate` anropar deploy hooken (`SITECMS_DEPLOY_HOOK_URL`); utan hook svarar den med en förklaring | direkt (ingen cache), eller när `/api/sitecms/revalidate` tömt minnescachen |
| Live-förhandsgranskning i panelen | **nej** | bara sidor med `prerender = false` | ja |
| Besöksstatistik (`/api/sitecms/events`) | **nej** (inget ställe att skicka till) | ja (rutten renderas vid anropet; skriptet fungerar på alla sidor) | ja |
| `editable()` | ja (attributet är ofarligt) | ja | ja |
| Offertförfrågningar | bara från en endpoint/action som renderas vid anropet | ja | ja |

Förhandsgranskning och statistik kräver on-demand-rendering eftersom de läser cookies och
tar emot POST — förrenderade sidor och statiska filer har ingen request att läsa (Astro:
`Astro.request.headers` och `clientAddress` finns bara för rutter som renderas vid anropet).
Förrenderade sidor kör inte heller din middleware vid anropet (Vercel-adaptern säger det
uttryckligen). Vill du ha förhandsgranskning på en sida i en annars statisk sajt: lägg
`export const prerender = false;` på just den sidan.

## Hämta innehåll

Alla anrop gäller serversidan — API-nyckeln får aldrig nå webbläsaren. Anropa dem i
frontmatter (`---`) i en `.astro`-fil, i en endpoint eller i middleware; aldrig i ett
`<script>` eller i en klientkomponent.

```astro
---
// src/pages/index.astro
import { getContent, getPosts, text, image, block, seo, editable } from "sitecms-astro";

// { request: Astro } gör att sidan visar osparade ändringar i förhandsgranskningen.
const content = await getContent({ request: Astro });
const hero = image(content, "home", "hero.image");
const posts = (await getPosts()).slice(0, 3);
---
<html lang="sv">
  <head>
    <title>{seo(content, "home")?.title ?? content.site.name}</title>
  </head>
  <body>
    <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
    {hero && <img {...editable("home", "hero.image")} src={hero.src} alt={hero.alt} />}
    <div {...editable("home", "intro.body")} set:html={block(content, "home", "intro.body").html} />
    <ul>{posts.map((p) => <li><a href={`/blogg/${p.slug}`}>{p.title}</a></li>)}</ul>
  </body>
</html>
```

Även `getPost(slug)`, `getCollections()`, `getEntries(key)`, `getEntry(key, slugOrId)`,
`health()`, `submitQuoteRequest()` och `uploadQuoteAttachment()` — samma som i
[`sitecms-js`](https://www.npmjs.com/package/sitecms-js), med klienten förinställd på
`CMS_API_KEY`/`CMS_API_URL`.

**Statisk sida med dynamiska adresser** (hämtas vid bygget). Med `output: "server"`
ignorerar Astro `getStaticPaths` (varning i bygget) om sidan saknar
`export const prerender = true`:

```astro
---
// src/pages/blogg/[slug].astro
import { getPost, getPosts } from "sitecms-astro";

export const prerender = true; // behövs med output: "server"

export async function getStaticPaths() {
  return (await getPosts()).map((p) => ({ params: { slug: p.slug } }));
}
const post = await getPost(Astro.params.slug!);
if (!post) return new Response("Inlägget finns inte.", { status: 404 });
---
<article>
  <h1>{post.title}</h1>
  <div set:html={post.bodyHtml} />
</article>
```

### Förhandsgranskningens token: `request` eller kontext

`getContent()` hämtar osparade ändringar när sidan visas i panelens förhandsgranskning
(cookien `sitecms_preview`). Token hittas på två sätt:

1. **Explicit:** `getContent({ request: Astro })` (eller `request: Astro.request`, `context`
   i en endpoint). Fungerar överallt, även i layouter och komponenter om du skickar in `Astro`.
2. **Via kontext:** integrationens middleware kör sidan i en `AsyncLocalStorage`, så
   `getContent()` utan argument i en komponent hittar token själv (där `node:async_hooks`
   finns: Node, Vercel, Netlify; Cloudflare med `nodejs_compat`). Utan explicit `request` och
   utan kontext visas sparat innehåll.

Förrenderade sidor får aldrig token (`{ request: Astro }` på en förrenderad sida läser inga
headers, så Astro varnar inte). `isPreview(Astro)` / `isPreview()` säger om sidan visas i
förhandsgranskningen; `Astro.locals.sitecms.preview` gör detsamma.

### Språk och samlingar

```ts
const cms = createSitecms({ locale: "en" });     // alla anrop på engelska
await getContent({ request: Astro, locale: "de" }); // eller per anrop
const team = await getEntries("medarbetare", { limit: 20 });
```

`?locale=` skickas bara när ett språk är satt; utan det levereras standardspråket exakt som
förut. Samlingar och flera språk kräver en sitecms-server med stöd för dem.

### Egen klient och minnescache

`createSitecms({ apiKey, apiUrl, locale, cacheSeconds, fetch })` skapar en klient med samma
metoder (flera sajter i ett projekt, tester). Läsanrop kan cachas i processens minne:
`cacheSeconds: 300` (eller env `SITECMS_CACHE_SECONDS=300`). Av som standard. Det är kärnans
läscache (`createSitecms({ cache })` i sitecms-js). Revalidate-rutten tömmer cachen när kunden
sparar (`clearCache()` gör det för hand); förhandsgranskning, `health()` och fel (t.ex. 404)
cachas aldrig. Cachen finns per process: på serverless-hosting med flera instanser når webhooken
bara en av dem — använd ingen cache eller en kort TTL där. Förhandsgranskningens token går per
anrop (`getContent({ request: Astro })`), så en klient delas mellan samtidiga förfrågningar.

## Deklarera fälten

`sitecms.config.ts` beskriver sidorna och fälten; `sitecms-astro sync` (körs före varje
bygge via `prebuild`) skapar det som saknas i sitecms. Kundens innehåll skrivs aldrig över.

```ts
import { defineConfig } from "sitecms-astro";

export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
        { key: "hero.image", type: "image", label: "Hero-bild" },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
  ],
});
```

Sida och fält får bara innehålla a–z, 0–9, punkt, bindestreck och understreck.

## Revalidate och deploy hook

sitecms POST:ar till sajtens **revalidate-URL** varje gång kunden sparar eller publicerar. `sitecms-astro sync`
skickar sajtens adress vid produktionsbyggen (`SITE_URL`, `VERCEL_PROJECT_PRODUCTION_URL`,
`URL` på Netlify …) så att sitecms sätter `<adress>/api/sitecms/revalidate` om URL:en är tom.

`POST /api/sitecms/revalidate` (läggs till av integrationen när det finns en adapter)
verifierar signaturen (`x-sitecms-signature`, HMAC med `CMS_API_KEY`; äldre
`CMS_REVALIDATE_SECRET` i bodyn godkänns också) och gör sedan:

1. tömmer minnescachen,
2. anropar **deploy hooken** med POST om `SITECMS_DEPLOY_HOOK_URL` är satt (Vercel:
   Settings → Git → Deploy Hooks; Netlify: Build hooks — båda tar emot POST utan
   autentisering, så URL:en är en hemlighet: lägg den i miljön, inte i koden),
3. svarar `200 { revalidated: true, now, cacheCleared, deployHook }`.

| Läge | Svar |
|---|---|
| Fel signatur, saknad signatur, klockfel | `401 { revalidated: false, error, reason }` |
| Ingen `CMS_API_KEY` | `500 { revalidated: false, error }` |
| `output: "static"` och ingen deploy hook | `500 { revalidated: false, error, deployHook: "not-configured" }` med en förklaring av vad som saknas, i stället för ett falskt "ok" |
| Deploy hooken svarar fel eller nås inte | `502 { revalidated: false, error, deployHook: "failed" }` (bara värdnamnet nämns, aldrig hela URL:en) |

Vid 500 och 502 visar panelens felrad bara "Svarade HTTP 500. Felet uppstod på kundsajten —
kolla dess loggar.". Förklaringen står i svaret och, från 0.1.1, i serverloggen
(`sitecms: revalidate svarade 500: …`).
| `GET` | `405` med `Allow: POST` |

**Rent statisk sajt (ingen adapter):** det finns ingen server som kan ta emot webhooken.
Skapa en deploy hook hos webbhotellet (Netlify, Vercel, Cloudflare Pages och Render har alla en)
och klistra in hookens URL direkt som **revalidate-URL** under Integration i sitecms-panelen —
sitecms POST:ar dit och sajten byggs om. Hooks har egna gränser (Vercel: 60 anrop per timme och projekt).

Egen route i stället för den injicerade (t.ex. extra steg):

```ts
// src/pages/api/sitecms/revalidate.ts
import { createRevalidateEndpoint } from "sitecms-astro/endpoints";
export const prerender = false;
export const POST = createRevalidateEndpoint({ staticOutput: true, onRevalidate: () => purgeMyCdn() });
```

Sätt `sitecms({ revalidate: false })` då.

## Live-förhandsgranskning

När kunden redigerar en sida i panelen visas den riktiga sajten i en iframe bredvid fälten
och uppdateras medan hen skriver — innan något sparas. Klick på ett markerat element hoppar
till fältet. Kräver on-demand-rendering för sidorna som ska förhandsgranskas (se tabellen).

Allt utom två rader sköter integrationen:

1. **Routen** `GET /api/sitecms/preview` — panelen öppnar `…/api/sitecms/preview?token=…&path=/`
   i iframen. Routen verifierar token mot sitecms, sätter cookiesen (`HttpOnly`; `Secure`,
   `SameSite=None`, `Partitioned` så att de fungerar i en iframe från en annan domän; lax på
   `http://localhost`) och skickar vidare till `path`. Dessutom sätts `sitecms_preview_panel`
   (panelens origin, läsbar för skriptet — de riktiga cookiesen är HttpOnly).
2. **Middleware** — vid preview-cookien: `Content-Security-Policy: frame-ancestors 'self'
   <panelen>` så att panelen får bädda in sajten (ett befintligt `frame-ancestors` ersätts, andra
   direktiv behålls), `X-Frame-Options` tas bort och svaret blir `Cache-Control: private, no-store`.
   Ändra vilka som får bädda in med `sitecms({ panelOrigins: ["https://sitecms.se"] })`.
3. **Klientskriptet** — läggs på varje sida av integrationen. Finns `sitecms_preview_panel`
   laddas förhandsgranskningens klientdel (en egen chunk som inga andra besökare hämtar):
   hover-ramar, klick-för-att-redigera, direkt textbyte och omladdning när kunden skriver.
4. **Du:** `getContent({ request: Astro })` (eller utan argument, se ovan) och
   **markera redigerbara element** med `editable(sida, fält)`:

   ```astro
   <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title")}</h1>
   <!-- → <h1 data-sitecms="home:hero.title"> -->
   ```

Text uppdateras direkt medan kunden skriver om elementet bara innehåller texten (inga
barnelement); bilder (`<img>` eller första `<img>` inuti) byter `src` direkt. Allt annat
(t.ex. richtext) uppdateras när panelen laddar om sidan, ungefär 0,4 s efter att kunden slutat
skriva. Har sajten en egen CSP: släpp igenom skript från din egen origin (skripten är
first-party, inga inline-skript förutom Astros egna).

I `astro dev` fungerar allt lokalt: panelen på samma värd (`localhost`) kan bädda in sajten.

## Trafik

Besökare, sidvisningar, sidor, källor, länder och enheter visas i panelen under
**SEO & Trafik** — utan cookies, utan skript från tredje part och utan cookie-meddelande.
Kräver on-demand-rendering för rutten (sidorna kan vara statiska).

Integrationen lägger till `POST /api/sitecms/events` och ett litet klientskript på varje
sida. Skriptet skickar en sidvisning vid start och vid varje byte av adress i ett SPA
(`pushState`/`popstate`, t.ex. med `<ClientRouter />`); rutten lägger till IP, user agent och land
från anropet och skickar vidare till sitecms med `x-api-key`. Nyckeln når aldrig webbläsaren,
och sitecms lagrar bara dagsaggregat (aldrig IP, user agent eller råevents). Inget skickas i
förhandsgranskningen, på localhost, från automatiserade webbläsare (`navigator.webdriver`) eller
kända bottar, och aldrig samma sida två gånger i rad. Rutten svarar alltid 204.

**IP-adressen** är Astros `clientAddress`. Är den en lokal eller privat adress (en omvänd proxy
på samma maskin) och anropet har `x-forwarded-for`/`x-real-ip` används proxyns header i
stället. Astro litar själv på `x-forwarded-*` först när du angett `security.allowedDomains` —
gör det om du kör Node-adaptern bakom en proxy.

**Vill du placera skriptet själv:** `sitecms({ analytics: false })` och

```astro
---
import SitecmsAnalytics from "sitecms-astro/SitecmsAnalytics.astro";
---
<body>
  <slot />
  <SitecmsAnalytics />
</body>
```

Egenskaper: `endpoint` (default `/api/sitecms/events`) och `history` (default `true`). Både
integrationens skript och komponenten på samma sida ger ändå bara en sidvisning.

## Offertförfrågningar

Anropen bär API-nyckeln och går därför bara på serversidan. Sajten gör spamkontrollerna som
kräver webbläsaren (honeypot, tidsfälla) innan den anropar sitecms.

```ts
// src/pages/api/offert.ts
import type { APIRoute } from "astro";
import { SitecmsError, hashIp, submitQuoteRequest } from "sitecms-astro";

export const prerender = false;

export const POST: APIRoute = async ({ request, clientAddress }) => {
  const form = await request.formData();
  try {
    const result = await submitQuoteRequest({
      name: String(form.get("name") ?? ""),
      phone: String(form.get("phone") ?? ""),
      email: String(form.get("email") ?? ""),
      jobType: String(form.get("jobType") ?? ""),
      description: String(form.get("description") ?? ""),
      consent: form.get("consent") === "on",
      // Valfritt: saltad hash av IP-adressen, bara för rate limit (5 förfrågningar/h).
      ipHash: await hashIp(clientAddress, import.meta.env.CMS_IP_SALT ?? ""),
    });
    return Response.json(result);
  } catch (err) {
    if (err instanceof SitecmsError && err.status === 400) return Response.json({ fields: err.fields }, { status: 400 });
    throw err;
  }
};
```

`uploadQuoteAttachment(file, namn)` laddar upp en bilaga (jpg/png/webp/heic/pdf, max 10 MB)
och returnerar objektet som skickas i `attachments`. `SitecmsError.status` är `400` med
`fields` (fältnamn → svenskt fel) vid valideringsfel, `429` vid för många förfrågningar och `0`
när sitecms inte kunde nås. Astros inbyggda origin-kontroll (`security.checkOrigin`) släpper
igenom formulär från din egen sajt.

## Miljövariabler

| Variabel | |
|---|---|
| `CMS_API_KEY` | **Krävs.** Identifierar sajten. Finns under Integration i panelen. |
| `CMS_API_URL` | Valfri. Default `https://sitecms.se`. |
| `CMS_SITE` | Valfri. Satt → äldre slug-routes `/api/v1/sites/<slug>/…`. |
| `CMS_REVALIDATE_SECRET` | Valfri. Äldre revalidate-hemlighet, godkänns fortfarande. |
| `SITECMS_DEPLOY_HOOK_URL` | Valfri. Deploy hook som revalidate-rutten anropar (hemlig). |
| `SITECMS_CACHE_SECONDS` | Valfri. Minnescache för läsanrop, default 0 (av). |
| `SITE_URL` / `CMS_SITE_URL` | Valfri. Sajtens adress, skickas vid sync. |
| `CMS_IP_SALT` | Valfri (ditt eget namn). Salt till `hashIp()` — läses inte av paketet. |

**Så läses de.** Astro lägger inte `.env`-filer på `process.env`, och Node-adaptern laddar dem
inte heller i produktion (Astros dokumentation: ladda dem själv, eller sätt dem hos
webbhotellet). sitecms-astro läser `process.env`. Integrationen läser därför `.env`,
`.env.local`, `.env.<läge>` och `.env.<läge>.local` (bara `CMS_*`, `SITECMS_*` och `SITE_URL`) och
sätter det som saknas på `process.env` i `astro dev` och `astro build`. I produktion
(`node dist/server/entry.mjs`) måste variablerna finnas i miljön: Vercel/Netlify ger dem
automatiskt, vid egen drift sätter du dem (`CMS_API_KEY=… node …`, Docker `ENV`, systemd). Stäng
av inläsningen med `sitecms({ loadEnv: false })`.

I runtimes utan `process.env` (Cloudflare Workers): skicka värdena uttryckligen,
`createSitecms({ apiKey: env.CMS_API_KEY })`. De injicerade rutterna läser `process.env`; med
`nodejs_compat` fungerar det, annars skriv egna rutter med `sitecms-astro/endpoints` och
skicka värdena som alternativ (`apiKey`, `deployHookUrl` …). Ej testat här.

## Integrationens inställningar

```js
sitecms({
  revalidate: true,   // /api/sitecms/revalidate
  events: true,       // /api/sitecms/events
  preview: true,      // /api/sitecms/preview + förhandsgranskningens klientdel
  analytics: true,    // lägg trafikskriptet på varje sida (false → använd <SitecmsAnalytics />)
  middleware: true,   // token i kontext, frame-ancestors i förhandsgranskningen
  routes: { revalidate: "/api/sitecms/revalidate", events: "/api/sitecms/events", preview: "/api/sitecms/preview" },
  panelOrigins: ["https://sitecms.se", "https://www.sitecms.se"], // som får bädda in sajten
  deployHookUrl: undefined, // annars SITECMS_DEPLOY_HOOK_URL
  loadEnv: true,
});
```

Allt har rimliga standardvärden; `sitecms()` räcker. Pakets kod går genom Vite
(`vite.ssr.noExternal: ["sitecms-astro"]`) så att integrationen kan skicka sin konfiguration till
rutterna via en virtuell modul.

## Adaptrar och versioner

Testat: Astro 7.4.13 med `@astrojs/node` 11.1.14 (hela rökprovet, även i Chrome), samt bygge och
rökprov mot Astro 5.18.2 (`@astrojs/node` 9.5.5) och 6.4.8 (`@astrojs/node` 10.1.4). Vercel- och
Netlify-adaptrarna är inte körda här; rutterna är vanliga Astro-endpoints och middleware.

- **Astros origin-kontroll** (`security.checkOrigin`) nekar POST med formulärtyper som
  `text/plain` när `Origin` inte stämmer med `Astro.url.origin`. Trafikpixeln skickar därför
  `application/json` (sitecms-js), som kontrollen inte gäller — `/api/sitecms/events` fungerar även
  bakom en proxy utan `security.allowedDomains`. (`allowedDomains` behövs fortfarande för att Astro
  ska lita på `x-forwarded-for` som besökarens IP.)
- **Cloudflare:** rutterna och middlewaren läser `locals.runtime.env` (Astro 5:s
  Cloudflare-adapter) före `process.env`, vid varje anrop. Med `nodejs_compat` och ett
  kompatibilitetsdatum från 2025-04-01 finns variablerna också i `process.env`. Egna endpoints:
  `createEventsEndpoint({ env })` m.fl. tar en egen env-källa.
- **Vercel:** förrenderade sidor och statiska filer kör inte middleware. Deploy hooks tar emot
  POST.
- **Node:** bakom en proxy, sätt `security.allowedDomains` (annars blir `clientAddress` proxyns
  adress och origin-kontrollen kan neka POST).
- Node 22.23.4 eller senare krävs av Astro 7; paketet i sig kräver Node 18.17+.

## Egen mottagare: `verifyWebhook`

Vill du ta emot anropet själv (egen server, Edge-funktion …):

```ts
import { verifyWebhook } from "sitecms-astro";

export const prerender = false;
export async function POST({ request }: { request: Request }) {
  const rawBody = await request.text(); // läs bodyn en gång, oförändrad
  const ok = await verifyWebhook({ rawBody, headers: request.headers });
  if (!ok) return new Response("Fel signatur", { status: 401 });
  // … töm din cache / bygg om
  return Response.json({ ok: true });
}
```

`verifyWebhook({ rawBody, headers, apiKey?, legacySecret?, toleranceSeconds? })` returnerar
`Promise<boolean>`; `verifyWebhookDetailed(…)` returnerar `{ ok: true, method }` eller
`{ ok: false, reason, message }`. Formatet: `x-sitecms-timestamp: <unix-sekunder>` och
`x-sitecms-signature: v1=<hex>`, där `<hex>` är HMAC-SHA256 med nyckeln `sha256hex(CMS_API_KEY)`
över `` `${timestamp}.${rawBody}` ``; tidsstämpeln får avvika högst 300 sekunder.

## CLI

| Kommando | Gör |
|---|---|
| `sitecms-astro init [nyckel] [--force] [--no-install]` | Kopplar projektet (se ovan), inkl. integrationen i `astro.config` |
| `sitecms-astro sync [--prune] [--strict] [--config <fil>]` | Synkar configen till sitecms |
| `sitecms-astro check` | Verifierar nyckeln och visar webhook-status |
| `sitecms-astro pull` | Skriver ut strukturen i sitecms som JSON |
| `sitecms-astro doctor` | Astro-kontroller (integration, adapter, `output`, deploy hook) och sedan Node, paketet, nyckeln, configen, anslutningen och webhooken |

`sitecms-astro` använder samma motor som `npx sitecms-js` (`sitecms-js/cli`).

## Exporter

`sitecms-astro` — klienten (`getContent`, `getPosts`, `getPost`, `getCollections`, `getEntries`,
`getEntriesPage`, `getEntry`, `health`, `submitQuoteRequest`, `uploadQuoteAttachment`, `createSitecms`), hjälparna
(`text`, `image`, `block`, `seo`, `editable`), `defineConfig`, `isPreview`, `clearCache`,
`hashIp`, `verifyWebhook`, `verifyWebhookDetailed`, `verifyRevalidateSecret`, `SitecmsError` och
typerna. `sitecms-astro/integration` — `sitecms()` (default och namngiven). `sitecms-astro/endpoints`
— `createRevalidateEndpoint`, `createEventsEndpoint`, `createPreviewEndpoint`, `triggerDeployHook`.
`sitecms-astro/middleware` — `createMiddleware`. `sitecms-astro/client` — `boot` (webbläsaren).
`sitecms-astro/SitecmsAnalytics.astro` — komponenten.

Dokumentation: https://sitecms.se/docs

MIT
