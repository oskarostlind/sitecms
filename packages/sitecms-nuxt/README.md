# sitecms-nuxt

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

**This package:** a Nuxt 4 module with composables, server utils and routes. Set up with `npx sitecms-nuxt init`.

Koppla en Nuxt-sajt till [sitecms](https://sitecms.se) med **en miljövariabel och
ett kommando**: Nuxt-modul, composables för sidor, server-utils, signerad
revalidate-route som tömmer Nitro-cachen, live-förhandsgranskning i panelen,
cookiefri trafikmätning och CLI för schema-sync. Bygger på den ramverksoberoende
kärnan [`sitecms-js`](https://www.npmjs.com/package/sitecms-js) (som installeras
automatiskt). MIT-licens.

- Dokumentation: <https://sitecms.se/docs>
- Priser: <https://sitecms.se/priser>

Version 0.1 är testad mot Nuxt 4.7 (Nitro 2, h3 1) med Node 22. Nuxt 3 stöds inte
i 0.1.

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
npx sitecms-nuxt init
```

Kör kommandot i projektets rotkatalog (där `package.json` finns). Klistra in
API-nyckeln från **Integration** för sajten i sitecms-panelen (eller kör
`npx sitecms-nuxt init <nyckel>`). Kommandot:

- kontrollerar `package.json` och nyckeln mot sitecms innan något skrivs,
- sparar `CMS_API_KEY` i **`.env`** (Nuxt läser `.env`, inte `.env.local`) och ser till att
  `.gitignore` täcker `.env`,
- installerar `sitecms-nuxt` om det saknas,
- lägger `'sitecms-nuxt'` först i `modules` i `nuxt.config.ts` — eller, om filen har en
  ovanlig form, skriver ut exakt vad som ska läggas till,
- skapar `sitecms.config.ts` — från strukturen som redan finns i sitecms, annars ett kort exempel,
- lägger till `"prebuild": "sitecms-nuxt sync"` och `"pregenerate": "sitecms-nuxt sync"`
  i `package.json` (`nuxt generate` kör inte `prebuild`) och synkar direkt.

Rutterna (revalidate, events, preview), pluginen och headern läggs till av modulen
själv — det finns inga filer att skapa.

Det går att köra flera gånger. `sitecms.config.*` skrivs aldrig över. `.env`,
`.gitignore`, `nuxt.config` och `package.json` kompletteras med en rad var utan att
annat ändras. Finns en annan `CMS_API_KEY` i `.env` frågar init först (i en terminal);
utan terminal stoppar den utan att ändra något om du inte kör `--force`, och då
kommenteras den gamla raden ut i stället för att raderas.

**Sedan:** lägg `CMS_API_KEY=…` som miljövariabel hos ditt webbhotell och deploya.

Manuellt, utan `init`:

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ["sitecms-nuxt"],
  sitecms: {
    analytics: true, // cookiefri trafik (default)
    preview: true, // live-förhandsgranskning (default)
  },
});
```

```bash
# .env
CMS_API_KEY=…
```

## Inställningar

Alla är valfria:

| Inställning | Default | |
|---|---|---|
| `apiUrl` | `CMS_API_URL`, annars `https://sitecms.se` | Bara mot en egen/lokal sitecms. |
| `analytics` | `true` | Trafikpixel: klientplugin + `/api/sitecms/events`. Kräver en server. |
| `preview` | `true` | Förhandsgranskning: `/api/sitecms/preview`, klientplugin och `frame-ancestors`. Kräver en server. |
| `panelOrigins` | – | Origins som får bädda in sajten. Default: origin för `CMS_API_URL` (annars sitecms.se) och www.sitecms.se, räknat vid körning. En egen lista ersätter defaulten. |
| `frameHeaders` | `true` | Sätt `Content-Security-Policy: frame-ancestors …` på alla svar (servermiddleware, vid körning). Av om du hanterar CSP själv. |
| `cacheSeconds` | `60` | Sekunder som innehållet från composables cachas i Nitro. `0` = av. Alltid `0` under `nuxt dev`. |

## API-nyckeln stannar på servern

Modulen lägger en **privat** `runtimeConfig.sitecms` (aldrig under `public`):

```ts
runtimeConfig.sitecms = { apiKey: "", apiUrl: "", revalidateSecret: "", deployHookUrl: "", cacheSeconds: 60, frameHeaders: true, panelOrigins: [] }
```

Hemligheterna är tomma platshållare. Servern läser dem **vid körning**, från
`NUXT_SITECMS_API_KEY` (så når Nitro miljön även på Cloudflare och liknande) eller
annars `CMS_API_KEY` ur miljön — aldrig vid bygget. Nyckeln bakas därför inte in i
serverpaketet, och den når inte klientbunten eller HTML:en. Det kontrolleras av
rökprovet i `e2e/fixtures/nuxt` (nyckeln finns i miljön vid bygget; ingen fil under
`.output/` får innehålla den).

Composables hämtar innehållet via modulens interna serverrouter
(`/api/sitecms/data/…`), som anropar sitecms med nyckeln och returnerar bara
innehållet (som ändå är publikt på sajten).

## Använd innehållet

```vue
<script setup lang="ts">
import { block, image, text } from "sitecms-nuxt/helpers";

const { data: content } = await useSitecmsContent();
const { data: posts } = await useSitecmsPosts();

const hero = computed(() => (content.value ? image(content.value, "home", "hero.image") : null));
</script>

<template>
  <main v-if="content">
    <h1 v-bind="editable('home', 'hero.title')">{{ text(content, "home", "hero.title", "Välkommen") }}</h1>
    <img v-if="hero" :src="hero.src" :alt="hero.alt" />
    <div v-html="block(content, 'home', 'intro.body').html" />
    <NuxtLink v-for="post in posts" :key="post.slug" :to="`/posts/${post.slug}`">{{ post.title }}</NuxtLink>
  </main>
</template>
```

Sidan ligger i `app/pages/index.vue` och visas bara om `app/app.vue` renderar
`<NuxtPage />`. Nuxts minimal-mall (`npm create nuxt`) har `<NuxtWelcome />` där: byt
den mot `<NuxtPage />`, annars ser du fortfarande välkomstsidan.

Composables (auto-importeras, använder `useAsyncData` — innehållet renderas på servern,
följer med i payloaden och hämtas om av `refreshNuxtData()`):

| Composable | Ger |
|---|---|
| `useSitecmsContent(options?)` | Hela sajtens innehåll: sidor med block, tjänster, SEO. |
| `useSitecmsPosts(options?)` | Publicerade inlägg, nyast först (utan brödtext). |
| `useSitecmsPost(slug, options?)` | Ett inlägg, eller `null`. `slug` kan vara en ref eller getter. |
| `useSitecmsEntries(key, options?)` | Publicerade poster i en samling (`limit`, `offset`). |
| `useSitecmsEntry(key, slug, options?)` | En post i en samling (slug eller id), eller `null`. |

`options`: `locale` (t.ex. `"en"` — skickas bara när det är satt, annars levereras standardspråket
som förut) samt `lazy`, `server` och `immediate` som i `useAsyncData`. Samlingar och språk kräver en
sitecms-server med stöd för dem.

Ett okänt inlägg ger `null` (inte ett fel), så sidan bestämmer om det är en 404:

```ts
const route = useRoute();
const { data: post } = await useSitecmsPost(() => String(route.params.slug));
if (!post.value) throw createError({ statusCode: 404, message: "Inlägget finns inte", fatal: true });
```

**Hjälpare:** `text`, `image`, `block`, `seo`, `editable`, `hashIp`, `SitecmsError` och `defineConfig`
(plus typerna `Content`, `Post`, `Entry`, …) importeras från **`sitecms-nuxt/helpers`** i sidor och
serverkod. Modulens huvudingång `sitecms-nuxt` får inte importeras från appkod (Nuxt blockerar det);
den används av `nuxt.config` och av `sitecms.config.ts`, som får `import { defineConfig } from "sitecms-nuxt"`.
`editable` auto-importeras i mallarna.

### Server-utils

I `server/` (API-routes, middleware, Nitro-plugins) auto-importeras:

```ts
// server/api/kontakt.post.ts
export default defineEventHandler(async (event) => {
  const cms = useSitecms(event); // nyckel och adress ur runtimeConfig/miljön, preview-token ur cookien
  const content = await cms.getContent({ locale: "en" });
  return text(content, "kontakt", "epost");
});
```

- `useSitecms(event, { locale?, preview? })` — sitecms-klienten (`getContent`, `getPosts`, `getPost`,
  `getEntries`, `getEntry`, `submitQuoteRequest`, …) för anropet. Kastar ett tydligt fel om nyckeln saknas.
  Anropen cachas inte (det gör composables och route rules); `preview: false` ignorerar preview-cookien.
- `purgeSitecmsCache(prefixes?)` — tömmer Nitro-cacharna, samma som revalidate-webhooken.

## Revalidate: så uppdateras sajten när kunden sparar eller publicerar

sitecms anropar `POST /api/sitecms/revalidate` (signerat med `CMS_API_KEY`; äldre sajter med
`CMS_REVALIDATE_SECRET` fungerar också). Ett verifierat anrop **tömmer Nitro-cachen**:

| Nitro-cache | Nyckelprefix | Vad |
|---|---|---|
| sitecms-nuxt | `cache:sitecms` | Innehållet från composables (`cacheSeconds`). |
| Route rules | `cache:nitro:routes` | Sidor med `routeRules: { "/": { swr: 3600 } }` (och `cache`). Även `_payload.json`. |
| Cachade handlers | `cache:nitro:handlers` | `defineCachedEventHandler`. |
| Cachade funktioner | `cache:nitro:functions` | `defineCachedFunction` (t.ex. egna anrop med `useSitecms`). |

Webhooken innehåller inte vilka sidor som ändrats, så allt under prefixen töms och byggs om vid nästa
besök. (`storage.clear(prefix)` räcker inte — unstorage rensar bara monteringar under prefixet — så
nycklarna listas och raderas.) Fel signatur ger `401 { revalidated: false, error, reason }` utan att
något töms.

```ts
export default defineNuxtConfig({
  modules: ["sitecms-nuxt"],
  routeRules: { "/": { swr: 3600 }, "/nyheter/**": { swr: 600 } },
});
```

**Flera instanser och serverless:** Nitros `cache` ligger som standard i minnet, per instans — webhooken
töms bara på den instans som tar emot den. Kör du flera instanser eller en serverless-preset: välj en
delad lagring (`nitro: { storage: { cache: { driver: "redis", … } } }`), annars bestämmer `cacheSeconds`
(och `swr`-tiden) hur länge en annan instans kan visa gammalt innehåll.

**`isr` på Vercel/Netlify** cachar sidan i CDN:et, utanför Nitro: webhooken når inte den cachen. Använd
`swr`, eller en deploy hook (nedan). Förhandsgranskning fungerar inte på `isr`-routes.

### Förrenderade och helt statiska sajter: deploy hook

Sidor som förrenderas (`prerender: true`) och helt statiska sajter (`nuxt generate`) uppdateras bara av ett nytt bygge.

- **Hybrid** (server + några förrenderade sidor): sätt `SITECMS_DEPLOY_HOOK_URL=https://…` (webbhotellets
  deploy hook / build hook). Efter att cachen tömts anropar revalidate-routen hooken med `POST`. Hooken är
  en hemlighet: den läses vid körning, bakas aldrig in och nämns aldrig i felmeddelanden (bara värden).
  Svarar hooken fel svarar routen `500`, så att det syns i panelens felrad.
- **Helt statisk** (`nuxt generate`): det finns ingen server att anropa. Skapa en deploy hook (Netlify, Vercel,
  Cloudflare Pages och Render har alla en) och klistra in **dess URL som revalidate-URL** under Integration i
  panelen — sitecms POST:ar dit när kunden sparar eller publicerar och sajten byggs om.

| | SSR / hybrid (`nuxt build`) | Helt statisk (`nuxt generate`) |
|---|---|---|
| Composables | Renderas på servern, cachas `cacheSeconds` | Förrenderas vid bygget, följer med i payloaden |
| Uppdatering när kunden sparar eller publicerar | `/api/sitecms/revalidate` tömmer cachen (+ ev. deploy hook) | Deploy hook som revalidate-URL → nytt bygge |
| Live-förhandsgranskning | Ja | Nej (av automatiskt, med en rad i bygglogen) |
| Trafikmätning | Ja | Nej (av automatiskt) |
| `sitecms.config` + `sync` | Ja (`prebuild`) | Ja (`pregenerate`, se ovan) |

## Live-förhandsgranskning

När kunden redigerar en sida i panelen visas den riktiga sajten i en iframe bredvid fälten och
uppdateras medan hen skriver — innan något sparas. Klick på ett markerat element hoppar till fältet.
Kräver en server (SSR/hybrid). Allt sätts upp av modulen:

- `GET /api/sitecms/preview` — panelen öppnar `…/api/sitecms/preview?token=…&path=/` i iframen. Routen
  verifierar token mot sitecms och sätter cookies som fungerar i en iframe från en annan domän
  (`Partitioned; SameSite=Lax/None; Secure`, på `http://localhost` utan `Secure`).
- Ett klientplugin som startar **bara när servern sett preview-cookien** (läget skickas via `useState`;
  själva token lämnar aldrig servern). Det visar ramar, tar emot `patch`/`highlight`/`overlays` från panelen
  och vid `refresh` hämtar om all data med `refreshNuxtData()` — sidan laddas inte om. `ready()` skickas vid
  `page:finish`, så panelen vet när en ny sida visats.
- `Content-Security-Policy: frame-ancestors 'self' https://sitecms.se https://www.sitecms.se`, satt av
  servermiddlewaren **vid körning**: origin för `runtimeConfig.sitecms.apiUrl` / `CMS_API_URL` /
  `NUXT_SITECMS_API_URL` i stället för `https://sitecms.se` om den är satt i servermiljön (inte bara vid
  bygget); egna origins med `panelOrigins`. **Ta bort `X-Frame-Options`** om sajten sätter den — CSP:n ersätter den. Hanterar du CSP
  själv: `frameHeaders: false` och lägg origins från `previewFrameHeaders()` (`sitecms-js/preview`) i din policy.
- En servermiddleware som ger sidor med preview-cookien `Cache-Control: private, no-store` och går förbi
  Nitros route rule-cache, så den som förhandsgranskar varken får en cachad publik sida eller fyller cachen
  med osparat innehåll.

**Markera redigerbara element** med `editable(sida, fält)`:

```vue
<h1 v-bind="editable('home', 'hero.title')">{{ text(content, "home", "hero.title") }}</h1>
<!-- → <h1 data-sitecms="home:hero.title"> -->
```

Attributet är ofarligt i produktion. Text uppdateras direkt medan kunden skriver om elementet bara innehåller
texten (inga barnelement); bilder (`<img>` eller första `<img>` inuti) byter `src` direkt. Allt annat (t.ex.
richtext) uppdateras när panelen ber om en omhämtning, ungefär 0,4 s efter att kunden slutat skriva.
`page` och `key` får bara innehålla a–z, 0–9, punkt, bindestreck och understreck.

Fyll i **Adress för förhandsgranskning** under Inställningar i panelen om sajten inte ligger på sin domän än.

> **Lokalt mot en lokal sitecms:** panel och sajt får inte båda ligga på `localhost` (cookies gäller per
> värd, inte per port). Mot sitecms.se, eller med sajten på en annan värd, fungerar det.

Förhandsgranskningen gäller `useSitecmsContent()` (och `getContent()` via `useSitecms`); inlägg och samlingar
visar publicerat innehåll. Är token utgången eller sitecms inte svarar visas sparat innehåll — sajten går
aldrig sönder. Öppnas routen utanför panelen visas en liten bar "Förhandsgranskning · Avsluta"; `?disable=1` stänger av.

Den som lägger en `preview`-cookie på sig själv (den är inte hemlig, bara token) får sidor som renderas utan
cache — samma som draft mode i andra ramverk. Token verifieras alltid mot sitecms innan osparat innehåll visas.

## Trafik

Besökare, sidvisningar, sidor, källor, länder och enheter visas i panelen under **SEO & Trafik** — utan cookies, utan
skript från tredje part och utan cookie-meddelande. På som standard (`analytics: true`); inga nya
miljövariabler — routen använder samma `CMS_API_KEY`.

Klientpluginet skickar `{ p, r, q }` (sökväg, referer, utm-query) till sajtens egen `POST /api/sitecms/events`
vid första laddningen och vid varje sidbyte (`page:finish`), med `navigator.sendBeacon` och annars `fetch`
med `keepalive`. Routen lägger till IP (`getRequestIP` — plattformens adress om den finns, annars
`x-forwarded-for`), user agent och land (`x-vercel-ip-country`/`cf-ipcountry`) och skickar vidare till sitecms
med API-nyckeln — nyckeln når aldrig webbläsaren. Routen svarar **alltid 204**, även om sitecms svarar fel
(en `console.warn`, högst en per process) och även utan nyckel.

**Vad som mäts:** sidvisningar och unika besökare per dag (UTC), fördelade på sida, källa (`direkt`,
`utm:<utm_source>`, `google`, `linkedin`, `ai:chatgpt`, `ref:<domän>` …), land och enhet. **Vad som inte
lagras:** IP, user agent, tidsstämplar eller råevents; unika besökare räknas med en hash som byts varje dag.
Robotar filtreras bort. Inga cookies, ingen `localStorage`.

**Inget skickas** i förhandsgranskningen, från `localhost`/`127.0.0.1`, när `navigator.webdriver` är satt
(automatiserade webbläsare), från kända bottar eller för samma pathname två gånger i rad.

Felsökning — syns ingen trafik: öppna sajten med nätverksfliken öppen. `POST /api/sitecms/events` ska svara
`204` vid varje sidbyte. `404` → modulen saknas i `modules`, eller sajten är statisk. Inget anrop → du är på
localhost/i förhandsgranskningen, eller `analytics: false`. `204` men inget i panelen → `CMS_API_KEY` saknas på
servern eller hör till en annan sajt (serverloggen visar `sitecms: trafikpixeln fick 401 …`; kör
`npx sitecms-nuxt check`).

## Offertförfrågningar

Anropen bär API-nyckeln och görs i en server route:

```ts
// server/api/offert.post.ts
export default defineEventHandler(async (event) => {
  const form = await readBody(event);
  if (form.webbplats) return { ok: true }; // honeypot: ifyllt betyder bot
  const ip = getRequestIP(event, { xForwardedFor: true }) ?? "";
  const ipHash = await hashIp(ip, useRuntimeConfig(event).ipSalt); // egen salt (CMS_IP_SALT-liknande)
  try {
    const { id } = await useSitecms(event).submitQuoteRequest({
      name: form.namn, phone: form.telefon, email: form.epost,
      jobType: form.typ, description: form.beskrivning, consent: form.samtycke === true, ipHash,
    });
    return { ok: true, id };
  } catch (err) {
    if (err instanceof SitecmsError && err.status === 400) throw createError({ statusCode: 400, data: err.fields });
    throw err;
  }
});
```

`hashIp` och `SitecmsError` importeras från `sitecms-nuxt/helpers`. Fält, bilagor, spamskydd och felkoder:
se [sitecms-js](https://www.npmjs.com/package/sitecms-js).

## Deklarera fälten

```ts
// sitecms.config.ts
import { defineConfig } from "sitecms-nuxt";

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

`sitecms-nuxt sync` (körs som `prebuild`) skapar saknade sidor och fält i sitecms. Kundens innehåll skrivs
aldrig över. `collections`, `locales` och `defaultLocale` stöds som i `sitecms-js`. Saknas `CMS_API_KEY` hoppas
steget över med en tydlig varning i byggloggen (använd `--strict` för att låta bygget faila).

## CLI

```bash
npx sitecms-nuxt init [nyckel] [--force] [--no-install]   # koppla projektet (en gång, kan köras igen)
npx sitecms-nuxt sync [--prune] [--strict] [--config <fil>] # synka sitecms.config till sitecms
npx sitecms-nuxt pull                                      # visa strukturen som finns i sitecms
npx sitecms-nuxt check                                     # verifiera nyckeln och webhooken
npx sitecms-nuxt doctor                                    # gå igenom hela kopplingen
```

## Rutter som modulen lägger till

| Rutt | Metod | |
|---|---|---|
| `/api/sitecms/revalidate` | POST | Signerad webhook från sitecms; tömmer cachen (+ deploy hook). Bara när sajten inte är statisk. |
| `/api/sitecms/events` | POST | Trafikpixeln (`analytics: true`). |
| `/api/sitecms/preview` | GET | Förhandsgranskningen (`preview: true`). |
| `/api/sitecms/data/content`, `/posts`, `/posts/:slug`, `/entries/:key`, `/entries/:key/:slug` | GET | Datarouter för composables (`?locale`, `?limit`, `?offset`). |

Avvisade webhookanrop svarar `401 { revalidated: false, error, reason }`; vid klockfel är `error`
"Signaturen stämmer, men tidsstämpeln ligger utanför ±5 min (…) — kontrollera serverns klocka."

## Miljövariabler

| Variabel | |
|---|---|
| `CMS_API_KEY` | **Krävs.** Identifierar sajten. Finns under Integration i panelen. Även `NUXT_SITECMS_API_KEY`. |
| `CMS_API_URL` | Valfri. Default `https://sitecms.se`. Även `NUXT_SITECMS_API_URL`. |
| `CMS_REVALIDATE_SECRET` | Valfri. Äldre revalidate-hemlighet, godkänns fortfarande. |
| `SITECMS_DEPLOY_HOOK_URL` | Valfri. Deploy hook som anropas efter att cachen tömts (förrenderade sidor). |
| `SITE_URL` / `CMS_SITE_URL` | Valfri. Sajtens adress, skickas vid sync så att sitecms kan sätta revalidate-URL:en (`<adress>/api/sitecms/revalidate`) om den är tom. Utan dem används webbhotellets adress i produktionsbyggen (Vercel, Netlify, Render). |

`CMS_SITE` (äldre slug-routes) används inte av modulen: nyckeln identifierar sajten.

## Kända begränsningar i 0.1

- Nuxt 4 (testat 4.7.1). Nuxt 3 är inte testat och deklareras inte som stött.
- Preview-cookien och `route rules`-cachens förbigående bygger på Nitro 2:s interna routeRules-struktur
  (`event.context._nitro.routeRules`). Försvinner den är sidan ändå `private, no-store` och hamnar aldrig i cachen,
  men en förhandsgranskning kan då få den cachade publika sidan.
- `isr` (CDN-cache på Vercel/Netlify) nås inte av webhooken och fungerar inte med förhandsgranskning.
- `nuxt generate` kör inte `prebuild`; lägg `pregenerate` själv.
