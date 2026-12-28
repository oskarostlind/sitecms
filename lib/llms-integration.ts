/**
 * Integrationsdokumentationen för AI-assistenter (avsnittet "Integration för
 * AI-assistenter" i /llms.txt och "Utvecklardokumentation" i /llms-full.txt).
 * Flyttad från lib/llms-text.ts i fas 6 och omskriven för release 1.0: alla
 * fem paket, samlingar, ?locale=, utkast och roller. Samma källor
 * (lib/integration-snippets.ts, lib/site-facts.ts) som panelen och /docs.
 */
import { FRAMEWORKS, LIMITS } from "@/lib/site-facts";
import { COLLECTION_LIMITS } from "@/lib/collections/types";
import { PERMISSION_INFO, PERMISSION_KEYS } from "@/lib/permissions";
import {
  aiPromptSnippet,
  ANALYTICS_FILES,
  ANALYTICS_ROUTE_PATH,
  ANALYTICS_STEPS,
  analyticsLayoutSnippet,
  analyticsRouteSnippet,
  astroConfigSnippet,
  astroPageSnippet,
  collectionsConfigSnippet,
  DEFAULT_CMS_URL,
  DEPLOY_HOOK_HOSTS,
  DOCS_URL,
  OPENAPI_URL,
  entriesUsageSnippet,
  INIT_COMMAND,
  INIT_STEPS,
  jsBuildSnippet,
  LEGACY_SITE_API_PATH,
  localeUsageSnippet,
  NODE_ENGINES,
  npmConfigSnippet,
  npmPostsSnippet,
  npmRevalidateSnippet,
  npmSeoSnippet,
  npmCacheComponentsSnippet,
  npmImagesConfigSnippet,
  npmUsageSnippet,
  nuxtConfigSnippet,
  nuxtPageSnippet,
  PREVIEW_FILES,
  PREVIEW_INSTALL,
  PREVIEW_ROUTE_PATH,
  PREVIEW_STEPS,
  previewEditableSnippet,
  previewLayoutSnippet,
  previewNextConfigSnippet,
  previewRouteSnippet,
  REVALIDATE_ROUTE_PATH,
  SITE_API_PATH,
  SNIPPET_FILES,
  svelteKitEndpointsSnippet,
  svelteKitHooksSnippet,
  svelteKitLoadSnippet,
  svelteKitPageSnippet,
  webhookBodyExample,
} from "@/lib/integration-snippets";

const API = `${DEFAULT_CMS_URL}${SITE_API_PATH}`;

function code(lang: string, body: string): string {
  return "```" + lang + "\n" + body.trim() + "\n```";
}

/** Integrationsdokumentationen (utan rubriken överst). Används också av /llms-full.txt. */
export const INTEGRATION_DOCS = `Viktigast för dig som AI-assistent:

- Välj npm-paket efter sajtens ramverk (tabellen nedan) och kör dess init-kommando i projektets rot. Skriv ingen egen CMS-klient och ingen egen fetch mot sitecms när det finns ett paket för ramverket. För andra ramverk och ren JavaScript finns kärnpaketet \`sitecms-js\`.
- Det finns inget npm-paket som heter bara "sitecms". Kommandot heter alltid som paketet, till exempel \`npx sitecms-astro init\`.
- Utvecklaren har API-nyckeln — be inte om den i chatten och skriv den aldrig i koden. Den enda miljövariabeln är \`CMS_API_KEY\`, i \`.env.local\` (Nuxt: \`.env\`) och hos webbhotellet.
- Hämta innehållet bara på servern: Next.js i serverkomponenter, Astro i frontmatter, Nuxt med modulens composables, SvelteKit i \`+page.server.ts\` med \`sitecms(event)\`, sitecms-js på servern eller vid bygget. Aldrig i webbläsaren eller i en klientkomponent.
- Hårdkoda inte innehåll som ska gå att redigera — deklarera det i \`${SNIPPET_FILES.config}\` med nuvarande text som \`default\`. Upprepat innehåll (medarbetare, referenser, projekt) deklareras som \`collections\` (schemaversion 2).
- API:t lämnar bara ut publicerat innehåll. Har sajten utkastläge går en ändring ut när någon publicerar, och först då skickas webhooken till sajten.
- Besöksstatistik finns inbyggd (cookiefri) i ramverkspaketen. Lägg inte till Google Analytics eller ett cookie-meddelande för den.

## Välj paket

| Ramverk | Paket | Version | Kräver | Node | Kom igång |
|---|---|---|---|---|---|
${FRAMEWORKS.map((f) => `| ${f.name} | \`${f.pkg}\` | ${f.version} | ${f.requires} | \`${(NODE_ENGINES[f.pkg] ?? `>=${f.node}`).replace(/\|/g, "\\|")}\` | \`${f.init}\` |`).join("\n")}

Alla paket har licensen MIT. Ramverkspaketen bygger på \`sitecms-js\`, som installeras automatiskt. Klienten är densamma i alla: \`getContent()\`, \`getPosts()\`, \`getPost(slug)\`, \`getCollections()\`, \`getEntries(nyckel, { limit, offset, locale })\`, \`getEntry(nyckel, slugEllerId)\`, \`health()\`, \`submitQuoteRequest()\`, \`uploadQuoteAttachment()\` och hjälparna \`text()\`, \`image()\`, \`block()\`, \`seo()\`, \`editable()\` och \`defineConfig()\`. Läsfunktionerna för innehåll, inlägg och samlingar tar \`locale\`. I Nuxt heter de \`useSitecmsContent()\`, \`useSitecmsPosts()\`, \`useSitecmsPost()\`, \`useSitecmsEntries()\` och \`useSitecmsEntry()\`; i SvelteKit anropas de på \`sitecms(event)\`.

Alla init-kommandon kontrollerar nyckeln mot sitecms innan något skrivs, sparar \`CMS_API_KEY\`, installerar paketet, skapar \`${SNIPPET_FILES.config}\` (från strukturen i sitecms, annars ett exempel), lägger till \`"prebuild": "<paket> sync"\` och synkar. Befintliga filer skrivs aldrig över, så kommandot går att köra igen. Skillnaderna:

- \`sitecms-next\`: skapar \`app/api/sitecms/revalidate\`, \`/preview\` och \`/events\` (route.ts). Layouten och next.config rörs inte.
- \`sitecms-astro\`: lägger \`sitecms()\` i \`astro.config\`. Integrationen lägger till \`/api/sitecms/revalidate\`, \`/events\` och \`/preview\` när det finns en adapter.
- \`sitecms-nuxt\`: sparar nyckeln i \`.env\`, lägger \`"sitecms-nuxt"\` i \`modules\` och lägger till både \`prebuild\` och \`pregenerate\`. Modulen lägger till routerna.
- \`sitecms-sveltekit\`: skapar tre endpoints under \`src/routes/api/sitecms/\`, \`src/hooks.server.ts\` och i SvelteKit 3 \`src/env.ts\`. Layouten rörs inte.
- \`sitecms-js\`: skapar config (\`sitecms.config.mjs\`, eller \`.ts\` när projektet har tsconfig.json) och prebuild. Route-handlers för webhook, förhandsgranskning och trafik finns i \`sitecms-js/server\`.

## Koppla en Next.js-sajt (sitecms-next, App Router)

1. Utvecklaren skapar en sajt i panelen och får en API-nyckel (visas en gång).
2. I kundsajtens rotkatalog:

${code("bash", `${INIT_COMMAND} <api-nyckel>`)}

   Utan argument läser kommandot nyckeln från CMS_API_KEY / .env.local, eller frågar efter den. Det går att köra flera gånger — befintliga filer skrivs inte över. Kommandot:
${INIT_STEPS.map((s) => `   - ${s}`).join("\n")}

3. Lägg \`CMS_API_KEY\` (samma värde) i webbhotellets miljövariabler eller på din egen server.
4. Deklarera fälten i \`${SNIPPET_FILES.config}\` och läs dem i serverkomponenter (exempel nedan).
5. Deploya. \`prebuild\` kör \`sitecms-next sync\`, som skapar sidorna och fälten i panelen och fyller i sajtens revalidate-URL (\`https://<domän>${REVALIDATE_ROUTE_PATH}\`) om den saknas. Adressen tas från \`SITE_URL\` eller från webbhotellets egna variabler (Vercel, Netlify, Render) i produktionsbyggen.
6. Kontrollera med \`npx sitecms-next check\` (eller \`doctor\`) och knappen "Testa anslutningen" under Integration i panelen.

### Miljövariabler

- \`CMS_API_KEY\` — krävs. Avgör vilken sajt innehållet hämtas från och verifierar webhooken.
- \`CMS_API_URL\` — valfri, standard \`${DEFAULT_CMS_URL}\`.
- \`CMS_SITE\`, \`CMS_REVALIDATE_SECRET\` — bara för äldre integrationer (sitecms-next 0.2). Behövs inte i nya projekt.

### ${SNIPPET_FILES.revalidate}

\`init\` skapar den här filen. Den verifierar webhookens signatur och tömmer cache-taggen \`sitecms\`:

${code("ts", npmRevalidateSnippet())}

### ${SNIPPET_FILES.config}

${code("ts", npmConfigSnippet())}

Format (version 1, sidor och fält; samlingar se nedan):

- \`pages[]\`: \`slug\` (unik, \`^[a-z0-9][a-z0-9._-]*$\`), \`title\`, valfri \`description\`, \`blocks[]\`. 1–100 sidor.
- \`blocks[]\`: \`key\` (unik per sida, \`^[a-zA-Z0-9][a-zA-Z0-9._-]*$\`, t.ex. \`hero.title\`), \`type\`, valfria \`label\` (etiketten kunden ser), \`help\` (hjälptext), \`default\` (startvärde), \`defaultAlt\` (alt-text för bilder). Högst 200 block per sida.
- \`type\`: \`text\` (standard om det utelämnas; en- eller flerradstext), \`richtext\` (markdown, levereras även som färdig HTML), \`image\` (bild-URL + alt-text).
- Synken skriver aldrig över det kunden har skrivit. Nya fält får \`default\`; tomma fält fylls med \`default\`. Fält som tagits bort ur configen ligger kvar tills \`sitecms-next sync --prune\` körs.

### Läsa innehållet

${code("tsx", npmUsageSnippet())}

\`next/image\` kräver att bildvärden finns i \`images.remotePatterns\` (bilder som kunden laddar upp ligger på Vercel Blob), annars svarar \`/_next/image\` 400:

${code("ts", npmImagesConfigSnippet())}

Next.js 16 med \`cacheComponents: true\` (standard i create-next-app): lägg hämtningen i \`"use cache"\` med \`cacheTag("sitecms")\`, annars stoppar \`next build\` ("uncached or runtime data during prerendering"). Dynamiska routes behöver \`generateStaticParams()\` eller \`<Suspense>\`; \`<SitecmsAnalytics />\` kräver sitecms-next 0.7.1+.

${code("tsx", npmCacheComponentsSnippet())}

- \`getContent({ locale? })\` → hela sajten: \`{ site, pages, services, seo }\`.
- \`text(content, sida, nyckel, fallback?)\` → sträng.
- \`image(content, sida, nyckel)\` → \`{ src, alt }\` eller \`null\`.
- \`block(content, sida, nyckel)\` → \`{ value, html, alt }\`, alltid strängar. \`html\` är färdig HTML för richtext och escapad text annars.
- \`seo(content, sida)\` → \`{ title, description, ogImage }\` eller \`null\`.
- \`getPosts()\` → publicerade inlägg utan brödtext, nyast först. \`getPost(slug)\` → inlägg med \`body\` (markdown) och \`bodyHtml\`, eller \`null\`.
- \`getEntries(nyckel, { limit?, offset?, locale? })\`, \`getEntry(nyckel, slugEllerId)\` och \`getCollections()\` → samlingar (0.7, se nedan).
- \`createSitecms({ apiKey?, apiUrl?, locale? })\` → egen klient (t.ex. flera sajter i samma projekt); \`.getEntriesPage()\` ger hela listsvaret med \`total\`.
- \`verifyWebhook({ rawBody, headers })\` → \`Promise<boolean>\`, för egna webhook-mottagare.

${code("tsx", npmSeoSnippet())}

${code("tsx", npmPostsSnippet())}

## Koppla en Astro-sajt (sitecms-astro)

${code("bash", "npx sitecms-astro init")}

Hämta innehållet i frontmatter (\`---\`) i en \`.astro\`-fil, i en endpoint eller i middleware — aldrig i ett \`<script>\`. \`getContent({ request: Astro })\` gör att sidan visar osparade ändringar i förhandsgranskningen. Utan adapter (helt statisk sajt) läggs inga routes till: klistra in en deploy hook som revalidate-URL i panelen. Live-förhandsgranskning och besöksstatistik kräver sidor och routes som renderas vid anropet (\`output: "server"\` eller \`export const prerender = false\`). Med förrenderade sidor och en adapter anropar revalidate-routen \`SITECMS_DEPLOY_HOOK_URL\`.

${code("js", astroConfigSnippet())}

${code("astro", astroPageSnippet())}

## Koppla en Nuxt-sajt (sitecms-nuxt, Nuxt 4)

${code("bash", "npx sitecms-nuxt init")}

Modulen lägger en privat \`runtimeConfig.sitecms\` och läser nyckeln vid körning (\`NUXT_SITECMS_API_KEY\` eller \`CMS_API_KEY\`), så den når aldrig klientbunten. Composables (auto-importerade, byggda på \`useAsyncData\`) hämtar via modulens serverroutes och cachas i Nitro i \`cacheSeconds\` (standard 60, alltid 0 i \`nuxt dev\`). Revalidate-routen tömmer Nitro-cachen. Hjälparna importeras från \`sitecms-nuxt/helpers\`; huvudingången \`sitecms-nuxt\` används bara i nuxt.config och sitecms.config. I \`server/\` finns \`useSitecms(event)\` med hela klienten. En helt statisk sajt (\`nuxt generate\`) byggs om via en deploy hook som revalidate-URL.

${code("ts", nuxtConfigSnippet())}

${code("vue", nuxtPageSnippet())}

## Koppla en SvelteKit-sajt (sitecms-sveltekit, Svelte 5)

${code("bash", "npx sitecms-sveltekit init")}

Allt som använder \`sitecms(event)\` ska ligga i serverkod (\`+page.server.ts\`, \`+layout.server.ts\`, \`+server.ts\`). Huvudingången \`sitecms-sveltekit\` har bara hjälpare och typer. Paketet importerar inga \`$env\`-moduler: hooken skickar SvelteKits env med \`configureSitecms({ env })\`. Prerenderade sidor ändras först vid nästa bygge (sätt \`SITECMS_DEPLOY_HOOK_URL\`); med \`adapter-static\` används en deploy hook direkt som revalidate-URL.

${code("ts", svelteKitHooksSnippet())}

${code("ts", svelteKitEndpointsSnippet())}

${code("ts", svelteKitLoadSnippet())}

${code("svelte", svelteKitPageSnippet())}

Förhandsgranskning och trafik i layouten: \`export const load = (event) => sitecmsLayoutData(event)\` i \`src/routes/+layout.server.ts\`, och \`<SitecmsPreview preview={data.sitecmsPreview} />\` (från \`sitecms-sveltekit/preview\`) och \`<SitecmsAnalytics disabled={!!data.sitecmsPreview} />\` (från \`sitecms-sveltekit/analytics\`) i \`+layout.svelte\`.

## Ren JavaScript (sitecms-js)

${code("bash", "npx sitecms-js init")}

Kärnpaketet har inga beroenden och fungerar i Node 18.17+, Deno, Bun, Cloudflare Workers och Edge-runtimes. \`createSitecms()\` läser \`CMS_API_KEY\` (och valfria \`CMS_API_URL\`) från \`process.env\`; i runtimes utan den skickar du \`createSitecms({ apiKey })\`. \`sitecms-js/server\` har \`handleRevalidateWebhook\`, \`handlePreview\` och \`handleEvents\` (Web \`Request\` in, \`Response\` ut), \`sitecms-js/preview-client\` och \`sitecms-js/analytics-client\` klientskripten.

${code("js", jsBuildSnippet())}

## Egna innehållstyper (samlingar)

Deklareras under \`collections\` i \`${SNIPPET_FILES.config}\`; \`sync\` skickar då schemaversion 2. Högst ${LIMITS.collections} samlingar per sajt, ${LIMITS.fields} fält per samling och ${LIMITS.entries} poster per samling. Inga relationer mellan innehållstyper. Poster kan inte förhandsgranskas på kundsajten.

${code("ts", collectionsConfigSnippet())}

- Samling: \`key\` (\`^[a-z0-9][a-z0-9_-]*$\`, högst ${COLLECTION_LIMITS.keyLength} tecken, används i URL:en), \`label\` (krävs), \`singular\` (standard \`label\`), \`description\`, \`titleField\` (ett textfält; standard det första), \`slug\` (poster får egen slug), \`sortable\` (manuell ordning), \`fields\` (1–${COLLECTION_LIMITS.fields}).
- Fält: \`key\` (\`^[a-zA-Z][a-zA-Z0-9_-]*$\`), \`type\`, \`label\`, \`help\`, \`required\`; \`options\` bara för \`select\` (strängar eller \`{ value, label }\`, 1–${COLLECTION_LIMITS.selectOptions}); \`min\`, \`max\`, \`integer\` bara för \`number\`; \`maxLength\` (1–${COLLECTION_LIMITS.textLength}) och \`multiline\` bara för \`text\`.
- Fälttyper och värde i API:t: \`text\` sträng (högst ${COLLECTION_LIMITS.textLength} tecken), \`richtext\` \`{ value, html }\` (markdown, högst ${COLLECTION_LIMITS.richtextLength}), \`image\` \`{ value, alt }\` (http(s) eller \`/sökväg\`), \`number\` tal, \`boolean\` true/false (tomt = false), \`date\` "ÅÅÅÅ-MM-DD", \`select\` värdet, \`url\` sträng (http(s), \`/sökväg\`, \`mailto:\`, \`tel:\`). Tomt fält = \`null\`.
- Ett fält som tas bort ur configen döljs (datat ligger kvar) tills \`sync --prune\`. Saknas \`collections\` helt i configen rörs befintliga samlingar inte, inte ens med \`--prune\`.

${code("tsx", entriesUsageSnippet())}

## Flera språk (?locale=)

Upp till ${LIMITS.locales} språk per sajt. Ägaren lägger till dem under Inställningar → Språk (BCP-47, t.ex. \`en\`, \`en-GB\`, \`zh-Hant\`); kunden översätter fält för fält. Routing och hreflang på kundsajten är utvecklarens ansvar.

${code("tsx", localeUsageSnippet())}

- \`?locale=\` fungerar på \`content\`, \`posts\`, \`posts/<slug>\` och alla tre \`collections\`-anropen. Paketen skickar parametern bara när \`locale\` är satt.
- Utan parameter (eller tom): svaret är byte för byte detsamma som innan sajten fick fler språk. Standardspråket: samma svar plus \`locale\`, \`locales\` och \`defaultLocale\` sist.
- Annat språk: översatta fält med fallback per fält till standardspråket. Block får \`fallback: true|false\`; tjänster, SEO-rader, inlägg och poster får \`fallback\` och \`fallbackFields\`. \`html\`/\`bodyHtml\` räknas om.
- Översätts: blockens text och alt-text, inläggens titel, ingress, brödtext och omslagsbildens alt-text, tjänsternas titel, beskrivning och pris, SEO-titel och beskrivning, text- och richtext-fält i poster. Delas: bild-URL:er, nummer, datum, ja/nej, select-värden, länkar, slugs, ordning, synlighet. Sidtitlar, samlingarnas namn, fältetiketter och select-etiketter översätts inte.
- Okänt eller ogiltigt språk → 400 \`{ "error", "code": "locale_unknown" }\` (i paketen \`SitecmsError\` med status 400).
- Live-förhandsgranskningen visar det språk som är valt i panelen (sitecms-next 0.7 och sitecms-js läser cookien \`sitecms_preview_locale\`). Äldre paket visar standardspråket.

## Utkast, schemaläggning och historik

- Utkastläge väljs per sajt av ägaren under Inställningar. Nya sajter har det på, befintliga av. Inget behöver ändras i koden.
- Utan utkastläge: Spara skriver live, sparar en version och skickar webhooken. Med utkastläge: Spara skapar ett utkast; API:t lämnar fortfarande ut det publicerade. Publicera skriver live och skickar webhooken.
- Utkast finns för sidor, inlägg, tjänster, SEO-rader och poster, per språk. Ett nytt inlägg i utkastläge skapas opublicerat.
- Schemalagt: ett utkast publiceras vid vald tid, inom någon minut (minst två minuter och högst ett år fram). Ett jobb startas vid den schemalagda tiden, och varje anrop till content-, posts- och collections-API:t publicerar förfallna utkast först. Kan ett utkast inte publiceras (till exempel ett tomt obligatoriskt fält) tas schemaläggningen bort och utkastet ligger kvar. En låst sajt (inget abonnemang och inte Hobby) publicerar inte schemalagda utkast; de ligger kvar och publiceras när sajten låses upp. Sparar någon utan publiceringsrätt i ett schemalagt utkast tas schemaläggningen bort.
- Förhandsgranskning (\`x-sitecms-preview\` på \`GET ${SITE_API_PATH}/content\`, som paketen skickar själva): utkast för sidor, tjänster och SEO ovanpå det publicerade, plus osparade ändringar, bara för de sidor som den inloggades roll får redigera. Inlägg och poster kan inte förhandsgranskas på kundsajten.
- Versionshistorik: de ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna per sida, inlägg, tjänstelista, SEO-rad och post. Återställ blir ett utkast i utkastläge, annars publiceras det direkt.

## Roller

Ägare och redaktörer, plus upp till ${LIMITS.roles} egna roller per sajt byggda av ${LIMITS.permissions} behörigheter. En redaktör har alla ${LIMITS.permissions}. Inställningar, medlemmar, roller, integration och API-nycklar, sidor och fält (struktur) och abonnemang är alltid ägarens. Roller gäller bara panelen — API-nyckeln läser allt publicerat innehåll oavsett roll.

${PERMISSION_KEYS.map((key) => `- \`${key}\` (${PERMISSION_INFO[key].label[0]}): ${PERMISSION_INFO[key].description[0]}`).join("\n")}

\`pages.edit\` och \`collections.edit\` kan gälla valda sidor (slug) eller samlingar (nyckel). En roll utan \`content.publish\` sparar utkast och begär publicering (kräver utkastläge). Begäran mejlar dem som får publicera, högst ett mejl per innehåll och timme och högst 10 per användare och timme.

## Live-förhandsgranskning i Next.js (sitecms-next 0.4+)

När kunden redigerar en sida i panelen visas den riktiga sajten i en iframe bredvid fälten och uppdateras medan hen skriver, innan något sparas. Osparade ändringar ligger bara i en kortlivad session (2 h, förlängs medan kunden skriver) och syns bara i förhandsgranskningen. Har sajten utkastläge visas sparade utkast för sidor, tjänster och SEO under de osparade ändringarna. Inga nya miljövariabler. Astro-integrationen, Nuxt-modulen och SvelteKit-paketet sätter upp motsvarande routes, cookies och headers själva (se respektive avsnitt ovan).

Steg på kundsajten:

${PREVIEW_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}

${code("bash", PREVIEW_INSTALL)}

### ${PREVIEW_FILES.route}

${code("ts", previewRouteSnippet())}

\`GET ${PREVIEW_ROUTE_PATH}?token=<t>&path=<p>\` verifierar token mot \`GET ${SITE_API_PATH}/preview\`, slår på draft mode, sätter cookies (SameSite=None; Secure; Partitioned — på http://localhost vanliga cookies) och svarar 307 till \`path\`. \`?disable=1&path=/\` stänger av draft mode.

### ${PREVIEW_FILES.layout}

${code("tsx", previewLayoutSnippet())}

### Markera redigerbara element

${code("tsx", previewEditableSnippet())}

- \`editable(sida, nyckel)\` → \`{ "data-sitecms": "sida:nyckel" }\`. Samma sida (slug) och nyckel som i \`${SNIPPET_FILES.config}\`; båda matchar \`^[A-Za-z0-9._-]+$\`. Attributet renderas alltid och är ofarligt i produktion. Samma funktion finns i alla paket.
- Sätt det på elementet som innehåller texten (direkta textbyten kräver att elementet saknar barnelement) eller på \`<img>\`/ett element runt bilden.
- I draft mode hämtar \`getContent()\` automatiskt med headern \`x-sitecms-preview\` och utan cache. Vid fel visas vanligt innehåll — sajten går aldrig sönder.

### ${PREVIEW_FILES.nextConfig}

${code("ts", previewNextConfigSnippet())}

- \`previewFrameHeaders(panelOrigins?)\` → \`[{ key: "Content-Security-Policy", value: "frame-ancestors 'self' https://sitecms.se https://www.sitecms.se" }]\`. Ange egna origins om panelen körs någon annanstans (t.ex. \`["http://localhost:3000"]\`).
- Ta bort \`X-Frame-Options\` — den blockerar iframen. Har sajten redan en CSP: lägg till \`frame-ancestors\` i den.

### Adressen panelen öppnar

"Adress för förhandsgranskning" under Inställningar (https:// eller http://localhost) → \`https://\` + sajtens domän → origin för revalidate-URL:en om den slutar på \`${REVALIDATE_ROUTE_PATH}\`. Startsidan (\`home\`) öppnas som \`/\`, övriga sidor som \`/slug\`.

### postMessage (hanteras av \`<SitecmsPreview />\`, v1)

- Panel → sajt (\`source: "sitecms"\`, \`v: 1\`): \`refresh\`, \`patch { page, key, kind: "text" | "image", value, alt? }\`, \`highlight { page, key }\`, \`overlays { enabled }\`.
- Sajt → panel (\`source: "sitecms-preview"\`, \`v: 1\`): \`ready { path, title, fields }\`, \`refreshed { path }\`, \`focus { page, key }\`.
- Sajten tar bara emot från \`panelOrigin\` och postar bara dit; panelen bara till och från iframens origin.

## Trafik i Next.js (sitecms-next 0.6+)

Egen cookiefri mätning: besökare, sidvisningar, sidor, källor, länder och enheter visas i panelen under "SEO & Trafik". Inga cookies, ingen localStorage, inget tredjepartsskript och inget cookie-meddelande behövs. sitecms lagrar bara dagssummor — aldrig IP, user agent eller råevents. Unika besökare räknas med en dagsbunden hash (sha256 av salt, dag, sajt, IP och UA), så ingen kan följas mellan dagar. Robotar filtreras bort. Inga nya miljövariabler. Astro-integrationen och Nuxt-modulen lägger till route och skript själva; i SvelteKit lägger du \`<SitecmsAnalytics />\` i layouten.

${ANALYTICS_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}

### ${ANALYTICS_FILES.route}

${code("ts", analyticsRouteSnippet())}

Routen tar emot \`{ p, r, q }\` från webbläsaren (max 2 kB), lägger till \`ua\`, \`ip\` (x-forwarded-for) och \`c\` (x-vercel-ip-country/cf-ipcountry) och skickar \`{ events: [{…}] }\` till \`POST ${SITE_API_PATH}/events\` med \`x-api-key\`. Svarar alltid 204 till webbläsaren, även utan CMS_API_KEY (då skickas inget vidare). Egna värden: \`createAnalyticsRoute({ apiKey?, apiUrl?, site?, fetch? })\`.

### ${ANALYTICS_FILES.layout}

${code("tsx", analyticsLayoutSnippet())}

- \`<SitecmsAnalytics endpoint? />\` är en async serverkomponent: i förhandsgranskningen (draft mode) renderar den null, annars klienten som skickar en sidvisning vid mount och vid varje byte av pathname (inte query/hash) med \`sendBeacon\`, annars \`fetch keepalive\`.
- Inget skickas från localhost/127.0.0.1, när \`navigator.webdriver\` är satt eller för samma pathname två gånger i rad. \`r\` = document.referrer (bara första visningen), \`q\` = querysträngen bara om den innehåller \`utm_\`.
- Felsökning: nätverksfliken ska visa \`POST ${ANALYTICS_ROUTE_PATH}\` → 204 vid varje sidbyte. 404 = routen saknas; 204 men inget i panelen = CMS_API_KEY saknas hos webbhotellet eller hör till en annan sajt (serverloggen: "sitecms: trafikpixeln fick 401").

## CLI

Varje paket har ett kommando med samma underkommandon: \`sitecms-next\`, \`sitecms-astro\`, \`sitecms-nuxt\`, \`sitecms-sveltekit\` och \`sitecms-js\`. Första gången med \`npx\`, till exempel \`npx sitecms-js init\`.

- \`<paket> init [nyckel] [--force] [--no-install]\` — kopplar projektet (se ovan). \`--force\` ersätter en annan nyckel i env-filen (den gamla raden kommenteras ut) eller sparar bara nyckeln när package.json saknas.
- \`<paket> sync [--prune] [--strict] [--config <fil>]\` — skickar \`sitecms.config.ts\` (eller .mts/.mjs/.js/.json) till sitecms; schemaversion 2 när configen har \`collections\`. Saknas nyckeln hoppas synken över (exit 0, varning i CI) om inte \`--strict\` anges. På en låst sajt fortsätter bygget med en varning.
- \`<paket> check\` — verifierar nyckeln och visar webhook-status. \`<paket> pull\` — skriver ut strukturen i sitecms som JSON. \`<paket> doctor\` — går igenom Node, paketet, nyckeln, configen, anslutningen och webhooken.

## Vanliga misstag

- Hämta innehållet i en klientkomponent (\`"use client"\`), i ett Astro-\`<script>\`, i SvelteKits \`+page.ts\` eller en Svelte-komponent (körs även i webbläsaren) eller i webbläsaren: API-nyckeln exponeras. Hämta alltid på servern.
- Egen \`fetch\` mot sitecms i Next.js utan cache-taggen \`sitecms\` (\`next: { tags: ["sitecms"] }\`): revalidate-routen kan inte tömma cachen, så ändringar syns först efter nästa deploy. Använd sitecms-next.
- Ett init-kommando utan paketnamn: det finns inget npm-paket som heter bara "sitecms". Använd paketets eget kommando, t.ex. \`npx sitecms-next init\`.
- Innehåll hårdkodat i komponenterna i stället för deklarerat i \`${SNIPPET_FILES.config}\`: kunden kan inte ändra det.
- Glömt \`CMS_API_KEY\` hos webbhotellet: bygget hoppar över synken med en varning och sidorna kan inte hämta innehåll.
- Helt statisk export (Next.js \`output: "export"\`, Astro utan adapter, \`nuxt generate\`, \`adapter-static\`) kan inte revalideras på servern — använd en deploy hook som revalidate-URL i stället.
- Förvänta sig att en sparning syns direkt på en sajt med utkastläge: ändringen går ut först när någon publicerar.
- Revalidate-routen bakom inloggning, lösenordsskydd eller en omdirigering: webhooken får inte 2xx. Ange den slutliga publika adressen.

## REST-API

Maskinläsbar specifikation: ${OPENAPI_URL} (OpenAPI 3.1, alla routes nedan med scheman och exempel).

Bas-URL: \`${API}\`. Autentisering: headern \`x-api-key: <CMS_API_KEY>\` — nyckeln avgör sajten. Använd bara på serversidan. Svaren är JSON med \`Cache-Control: private, no-store\`; cacha på din sida. Bara publicerat innehåll lämnas ut. \`content\`, \`posts\` och \`collections\` tar \`?locale=\` (se ovan).

- \`GET ${SITE_API_PATH}/content\` → \`{ "site": { "name", "domain" }, "pages": [{ "slug", "title", "description", "blocks": [{ "key", "type", "value", "alt", "html", "label", "help" }] }], "services": [{ "title", "description", "price" }], "seo": [{ "pageSlug", "title", "description", "ogImage" }] }\`
- \`GET ${SITE_API_PATH}/posts\` → \`{ "posts": [{ "slug", "title", "excerpt", "coverImage", "coverImageAlt", "publishedAt" }] }\`
- \`GET ${SITE_API_PATH}/posts/<postSlug>\` → \`{ "post": { …, "body", "bodyHtml" } }\`, 404 om inlägget saknas eller inte är publicerat.
- \`GET ${SITE_API_PATH}/collections\` → \`{ "collections": [{ "key", "label", "singular", "description", "titleField", "slug", "sortable", "fields": [{ "key", "type", "label", "help", "required", "options"? }], "entryCount" }] }\` (entryCount = publicerade poster; dolda fält skickas inte).
- \`GET ${SITE_API_PATH}/collections/<key>?limit=${COLLECTION_LIMITS.apiDefaultLimit}&offset=0\` → \`{ "collection", "entries": [{ "id", "slug", "title", "sortOrder", "publishedAt", "updatedAt", "data" }], "total", "limit", "offset" }\`. limit 1–${COLLECTION_LIMITS.apiLimit} (standard ${COLLECTION_LIMITS.apiDefaultLimit}, över ${COLLECTION_LIMITS.apiLimit} sänks); ogiltigt limit/offset → 400. Ordning: manuell när samlingen är sortable, annars senast publicerad först. Okänd samling → 404.
- \`GET ${SITE_API_PATH}/collections/<key>/<slugOrId>\` → \`{ "collection", "entry" }\`. Okänd samling, okänd eller opublicerad post → 404.
- \`GET ${SITE_API_PATH}/schema\` → nuvarande struktur: \`{ "version": 1, "pages": [... med "hasValue" per block], "lastSchemaSyncAt", "collections": [... fält som de lagras, även dolda, och "entryCount"] }\`.
- \`POST ${SITE_API_PATH}/schema\` → synka struktur. Body: \`{ "version": 1 | 2, "pages": [...], "collections"?: [...], "prune"?: false, "siteUrl"?: "https://kund.se" }\` — version 2 när \`collections\` finns. Svar: \`{ "ok": true, "created": { "pages", "blocks" }, "updated": { "pages", "blocks" }, "orphans": [{ "pageSlug", "key" }], "orphanPages", "pruned": { "pages", "blocks" }, "syncedAt", "collections"?: { "created", "updated", "pruned": { "collections", "fields" }, "orphans": [{ "collection", "field" }], "orphanCollections" }, "revalidateUrl": string | null }\`. Ogiltigt schema (eller fler än ${COLLECTION_LIMITS.collections} samlingar) → 400 \`{ "error", "issues": [...] }\`. Låst sajt → 200 med \`"locked": true\` och nollor. Samtidig sync → 409. \`siteUrl\` (publik https-adress) fyller i revalidate-URL:en om den saknas — befintliga värden skrivs aldrig över.
- \`GET ${SITE_API_PATH}/health\` → \`{ "ok": true, "site": { "name", "slug" }, "pages", "lastSchemaSyncAt", "revalidateUrl", "webhook": { "configured", "lastStatus": "ok" | "failed" | null, "lastAt", "lastError" } }\` — \`revalidateUrl\` visas i sin helhet bara när sökvägen är \`/api/sitecms/revalidate\`, annars maskerad som \`https://värd/••••\`.
- \`GET ${SITE_API_PATH}/preview\` (headers \`x-api-key\` + \`x-sitecms-preview\`) → \`{ "ok": true, "expiresAt", "panelOrigin" }\` eller 401 \`{ "error", "code": "preview_invalid" }\`. Används av preview-routen.
- \`x-sitecms-preview: <token>\` på \`GET ${SITE_API_PATH}/content\` → utkast för sidor, tjänster och SEO plus panelens osparade värden i \`value\`/\`alt\`/\`html\` och \`"preview": true\`; ogiltig/utgången token → 401 \`preview_invalid\`. Utan headern är svaret oförändrat.
- \`POST ${SITE_API_PATH}/quote-requests\` → offertförfrågan från sajtens formulär (server-till-server, JSON). Body: \`{ "name", "phone" (svenskt nummer), "email", "jobType", "description" (10–3000), "consent": true, "company"?, "machine"?, "location"?, "desiredStart"? (YYYY-MM-DD), "customerType"?: "privat" | "foretag", "budget"? (max 100), "rot"?: boolean, "postalCode"? (max 10), "source"? (utm/referrer, max 500), "attachments"?: [{ "url" (https), "name", "contentType", "size" }] (max 10), "extra"?: { nyckel ^[a-zA-Z0-9_.-]{1,50}$: text max 500 } (max 20), "ipHash"? (hex 16–128, saltad sha256 av IP) }\`. Svar 201 \`{ "id", "emailStatus": "sent" | "failed" | "skipped" }\` (skipped = sajten saknar "E-post för förfrågningar" under Inställningar). 400 \`{ "error", "fields": { fält: svenskt meddelande } }\`, 429 vid fler än 5/h per ipHash. Raderas efter 12 månader.
- \`POST ${SITE_API_PATH}/quote-requests/attachments\` → ladda upp en bilaga innan förfrågan: multipart/form-data med \`file\` (jpg/png/webp/heic/pdf, max 10 MB, typen avgörs av innehållet) och valfritt \`ipHash\`. Svar 201 \`{ "url", "name", "contentType", "size" }\` — skickas som det är i \`attachments\`. 413 för stor, 400 fel filtyp, 429 fler än 30/h per ipHash. Oanvända uppladdningar raderas efter ett dygn. I paketen: \`submitQuoteRequest()\`, \`uploadQuoteAttachment()\`, \`hashIp()\`.
- \`POST ${SITE_API_PATH}/events\` → sidvisningar till trafikmätningen (server-till-server, JSON, max 4 kB). Body: \`{ "events": [{ "p" (sökväg, krävs, ≤ 2048), "r"? (referer), "q"? (querysträng, bara utm_source används), "ua"? (user agent — tom/robot ignoreras), "ip"? (annars anropets IP), "c"? (landskod), "t"? (ms, används inte) }] }\`, 1–20 events. Svar alltid 204 utan body (även när allt filtrerats bort). 400 ogiltig body, 401 nyckel, 413 över 4 kB, 429 fler än 600 events/min per sajt. Lagrar bara dagssummor per sökväg/källa/land/enhet plus unika besökare via dagsbunden hash — aldrig IP eller UA. Ramverkspaketens events-route gör anropet åt dig.
- Fel: \`{ "error": "…" }\` med 400 (ogiltig förfrågan; okänt språk har även \`"code": "locale_unknown"\`), 401 (nyckel saknas/ogiltig), 404 (hittades inte), 409 (samtidig schema-sync), 413 (för stor body/fil), 429 (rate limit).
- Äldre slug-routes \`${LEGACY_SITE_API_PATH}/<slug>/…\` finns kvar med identiska svar.

${code("bash", `curl -s -H "x-api-key: $CMS_API_KEY" "${API}/collections/medarbetare?limit=20&locale=en"`)}

## Webhook (sitecms → sajten)

När kunden sparar, eller publicerar om sajten har utkastläge (och när ett schemalagt utkast publiceras), skickar sitecms \`POST\` till sajtens revalidate-URL (timeout 5 s). Ange den slutliga adressen — en omdirigering med 301/302 gör om anropet till GET och misslyckas:

- Headers: \`content-type: application/json\`, \`user-agent: sitecms-webhook\`, \`x-sitecms-timestamp: <unix-sekunder>\`, \`x-sitecms-signature: v1=<hex>[,v1=<hex>…]\`
- Body: ${"`"}${webhookBodyExample()}${"`"} (plus \`"secret"\` för äldre sajter som har en revalidate-hemlighet)
- \`<hex>\` = HMAC-SHA256 där nyckeln är UTF-8-strängen \`sha256hex(CMS_API_KEY)\` och meddelandet är \`\${timestamp}.\${rawBody}\` (exakt den mottagna bodyn). En \`v1=\`-post per API-nyckel som sajten har; godkänn om någon matchar.
- Avvisa om |nu − timestamp| > 300 sekunder. Jämför i konstant tid. Svara 2xx när signaturen stämmer, annars 401.
- Säkerhet: HMAC-nyckeln är sha256 av API-nyckeln — det värde sitecms lagrar, aldrig klartextnyckeln. Ett uppfångat anrop kan spelas upp igen inom 300 s men ger bara en extra revalidering. Högst 3 omdirigeringar följs; revalidate-URL:er som pekar på interna adresser (localhost, privata nät) avvisas.

Alla paket verifierar signaturen åt dig (\`verifyWebhook()\` för egna mottagare). Next.js tömmer cache-taggen \`sitecms\`, Nuxt Nitro-cachen, Astro paketets minnescache; SvelteKit och sitecms-js kör din \`onRevalidate\`. Panelen visar senaste anropets status (ok/failed, tid, fel).

## Helt statiska sajter: deploy hooks

Webbhotellens deploy hooks / build hooks tar emot vilken POST som helst. Klistra in hookens URL som revalidate-URL under Integration i panelen, så byggs sajten om automatiskt varje gång innehållet ändras (tar någon minut). Hook-URL:en är en hemlighet: sitecms visar den bara maskerad (\`https://värd/••••\`) i health-API:t, schema-svaret och CLI:t. Har sajten en server men förrenderade sidor kan revalidate-routen i sitecms-astro, sitecms-nuxt och sitecms-sveltekit anropa hooken: sätt \`SITECMS_DEPLOY_HOOK_URL\`. Exempel: ${DEPLOY_HOOK_HOSTS.map((h) => `${h.name} (${h.term})`).join(", ")}.

## Prompt att ge en AI-assistent

${aiPromptSnippet()}

## Länkar

- [Utvecklardokumentation](${DOCS_URL}): snabbstart, alla ramverk, utkast, flera språk, samlingar, roller, live-förhandsgranskning, trafik, SEO-poäng, CLI, schema-format, API-referens, webhook och uppgradering
- [Kom igång](${DOCS_URL}#kom-igang)
- [Ramverk och paket](${DOCS_URL}#ramverk)
- [Lägga till ett CMS i Next.js](${DOCS_URL}/lagga-till-cms-i-nextjs)
- [Lägga till ett CMS i Astro](${DOCS_URL}/lagga-till-cms-i-astro)
- [Lägga till ett CMS i Nuxt](${DOCS_URL}/lagga-till-cms-i-nuxt)
- [Lägga till ett CMS i SvelteKit](${DOCS_URL}/lagga-till-cms-i-sveltekit)
- [Lägga till ett CMS med ren JavaScript](${DOCS_URL}/lagga-till-cms-med-javascript)
- [Hämta egna innehållstyper via API:t](${DOCS_URL}/hamta-egna-innehallstyper-api)
- [Flera språk med ?locale=](${DOCS_URL}/flera-sprak-locale-api)
- [Utkast och förhandsgranskning](${DOCS_URL}/utkast-och-forhandsgranskning)
- [Roller och behörigheter](${DOCS_URL}/roller-och-behorigheter)
- [Schema-format](${DOCS_URL}#schema)
- [API-referens](${DOCS_URL}#api)
- [OpenAPI-specifikation](${OPENAPI_URL}) (OpenAPI 3.1, JSON)
- [Webhook-signaturen](${DOCS_URL}#api-webhook)
- [Deploy hooks](${DOCS_URL}#deploy-hooks)
- [Live-förhandsgranskning](${DOCS_URL}#forhandsgranskning)
- [Trafik — cookiefri mätning](${DOCS_URL}#trafik)
- [Uppgradera](${DOCS_URL}#uppgradera)
- npm: ${FRAMEWORKS.map((f) => `[${f.pkg}](https://www.npmjs.com/package/${f.pkg})`).join(", ")}
`;
