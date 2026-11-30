import {
  aiPromptSnippet,
  ANALYTICS_FILES,
  ANALYTICS_ROUTE_PATH,
  ANALYTICS_STEPS,
  analyticsLayoutSnippet,
  analyticsRouteSnippet,
  DEFAULT_CMS_URL,
  DEPLOY_HOOK_HOSTS,
  DOCS_URL,
  INIT_COMMAND,
  INIT_STEPS,
  LEGACY_SITE_API_PATH,
  npmConfigSnippet,
  npmPostsSnippet,
  npmRevalidateSnippet,
  npmSeoSnippet,
  npmUsageSnippet,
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
  webhookBodyExample,
} from "@/lib/integration-snippets";
import { COMPARISONS } from "@/lib/compare";
import { GUIDES } from "@/lib/guides";
import { BYTA_PAGES, DOCS_PAGES, FOR_PAGES, PAGES } from "@/lib/pages";
import { EN_COMPARISONS } from "@/lib/compare/en";
import { EN_PAGES } from "@/lib/en/pages";
import { enCompareToMarkdown, enPageToMarkdown, enPricingToMarkdown, enSectionForSwedishLlms } from "@/lib/en/llms";
import { formatKr, INCLUDED_FEATURES, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "@/lib/billing/plans";
import { AFTER_TRIAL, AUTHOR, ENTITY_DESCRIPTION, keyFacts, LAUNCH_DATE, PRICE_NOTE, TRIAL_PHRASE } from "@/lib/site-facts";
import { absoluteUrl } from "@/lib/seo";
import {
  comparisonIndexMarkdown,
  compareToMarkdown,
  factsToMarkdown,
  glossaryToMarkdown,
  guideToMarkdown,
  pageToMarkdown,
  pricingToMarkdown,
} from "@/lib/markdown-export";

/**
 * Texten bakom /llms.txt och /llms-full.txt. Integrationsdelen kommer från
 * lib/integration-snippets.ts (samma källa som panelen och /docs), priser
 * från lib/billing/plans.ts.
 */
/** integrationen beskriven för AI-assistenter (ChatGPT, Cursor,
 * Claude …) enligt llms.txt-konventionen. Statisk text, samma källa
 * (lib/integration-snippets.ts) som panelen och /docs.
 */
const API = `${DEFAULT_CMS_URL}${SITE_API_PATH}`;

function code(lang: string, body: string): string {
  return "```" + lang + "\n" + body.trim() + "\n```";
}


const INTEGRATION_INTRO = `Utvecklaren deklarerar vilka texter och bilder som ska gå att redigera, kunden ändrar dem själv i en enkel panel på ${DEFAULT_CMS_URL}, och sajten visar ändringen inom några sekunder utan ny deploy. Integrationen kräver ett kommando (\`${INIT_COMMAND}\`) och en miljövariabel (\`CMS_API_KEY\`).`;

function priceTable(): string {
  return [
    "| Plan | Antal sajter | Per månad | Per år |",
    "| --- | --- | --- | --- |",
    ...PLANS.map((p) => `| ${p.name} | ${p.maxSites} | ${formatKr(p.monthly)} | ${formatKr(p.yearly)} |`),
  ].join("\n");
}

function pricingSection(): string {
  return `## Priser och provperiod

${priceTable()}

${PRICE_NOTE} Provperiod: ${TRIAL_DAYS} dagar gratis, alla funktioner, upp till ${TRIAL_MAX_SITES} sajter, utan kort. Alla funktioner ingår i alla planer, planerna skiljer sig bara i antal sajter. Ingår i alla planer: ${INCLUDED_FEATURES.join("; ")}. ${AFTER_TRIAL} Fler än 20 sajter: mejla ${AUTHOR.email}. Mer: ${absoluteUrl("/priser")}`;
}

function factsSection(): string {
  return `## Nyckelfakta

${keyFacts()
  .map(([k, v]) => `- **${k}:** ${v}`)
  .join("\n")}

Mer: ${absoluteUrl("/fakta")} och ${absoluteUrl("/om")}`;
}

function linkList(): string {
  const page = (slug: string) => PAGES.find((p) => p.slug === slug)!;
  const line = (url: string, title: string, note: string) => `- [${title}](${absoluteUrl(url)}): ${note}`;
  return `## Sidor på sitecms.se

Läs gärna Markdown-varianterna (lägg till .md efter adressen för guider och jämförelser). Allt samlat i en fil: ${absoluteUrl("/llms-full.txt")}

### Grunderna
${["vad-ar-ett-cms", "for-foretag", "for-utvecklare"].map((s) => line(`/${s}`, page(s).h1, page(s).description)).join("\n")}
${line("/ordlista", "Ordlista", "Korta definitioner av CMS, headless CMS, API, deploy, redaktör, block, publicera och SEO.")}

### Pris
${line("/priser", "Priser", "Planer, vad som ingår, provperioden och vanliga frågor.")}
${line("/fakta", "Fakta om sitecms", "Nyckelfakta i en tabell.")}

### Jämförelser
${line("/jamfor", "Alla jämförelser", "sitecms mot andra CMS.")}
${COMPARISONS.map((c) => line(`/jamfor/${c.slug}`, c.h1, c.description)).join("\n")}
${["basta-cms-for-nextjs", "basta-cms-for-smaforetag"].map((s) => line(`/${s}`, page(s).h1, page(s).description)).join("\n")}

### För olika branscher och byråer
${line("/for-byraer", page("for-byraer").h1, page("for-byraer").description)}
${FOR_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Byta till Next.js och sitecms
${line("/byta", "Alla guider för att byta", "Från WordPress, från Sanity och från hårdkodade texter.")}
${BYTA_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Tekniska steg-för-steg
${DOCS_PAGES.map((p) => line(`/${p.slug}`, p.h1, p.description)).join("\n")}

### Guider
${GUIDES.map((g) => line(`/guider/${g.slug}`, g.h1, g.description)).join("\n")}

### Om
${line("/om", "Om sitecms", `Byggs av ${AUTHOR.name}, ${AUTHOR.place}. Kontakt ${AUTHOR.email}.`)}

${enSectionForSwedishLlms()}`;
}

/** Integrationsdokumentationen (utan rubriken överst). Används också av /llms-full.txt. */
export const INTEGRATION_DOCS = `Viktigast för dig som AI-assistent:

- Använd npm-paketet \`sitecms-next\` (Next.js 14.2+ med App Router). Skriv ingen egen CMS-klient och ingen egen fetch mot sitecms.
- Kör \`${INIT_COMMAND}\` i projektets rot. Utvecklaren har API-nyckeln — be inte om den i chatten och skriv den aldrig i koden.
- Hämta innehållet i serverkomponenter med \`getContent()\` och hjälparna \`text()\`, \`image()\`, \`block()\`, \`seo()\`; inlägg med \`getPosts()\`/\`getPost()\`.
- Hårdkoda inte innehåll som ska gå att redigera — deklarera det i \`${SNIPPET_FILES.config}\` med nuvarande text som \`default\`.
- Den enda miljövariabeln är \`CMS_API_KEY\`. Den ska finnas i \`.env.local\` och hos webbhotellet.
- Besöksstatistik finns inbyggd (sitecms-next 0.6): routen \`${ANALYTICS_FILES.route}\` + \`<SitecmsAnalytics />\` i layouten. Lägg inte till Google Analytics eller ett cookie-meddelande för det.

## Koppla en Next.js-sajt (App Router)

1. Utvecklaren skapar en sajt i panelen och får en API-nyckel (visas en gång).
2. I kundsajtens rotkatalog:

${code("bash", `${INIT_COMMAND} <api-nyckel>`)}

   Utan argument läser kommandot nyckeln från CMS_API_KEY / .env.local, eller frågar efter den. Det går att köra flera gånger — befintliga filer skrivs inte över. Kommandot:
${INIT_STEPS.map((s) => `   - ${s}`).join("\n")}

3. Lägg \`CMS_API_KEY\` (samma värde) i webbhotellets miljövariabler — Vercel, Netlify, Cloudflare, Render eller egen server.
4. Deklarera fälten i \`${SNIPPET_FILES.config}\` och läs dem i serverkomponenter (exempel nedan).
5. Deploya. \`prebuild\` kör \`sitecms-next sync\`, som skapar sidorna och fälten i panelen och fyller i sajtens revalidate-URL (\`https://<domän>${REVALIDATE_ROUTE_PATH}\`) om den saknas. Adressen tas från \`SITE_URL\` eller från webbhotellets egna variabler (Vercel, Netlify, Render).
6. Kontrollera med \`npx sitecms-next check\` och knappen "Testa anslutningen" under Integration i panelen.

### Miljövariabler

- \`CMS_API_KEY\` — krävs. Avgör vilken sajt innehållet hämtas från och verifierar webhooken.
- \`CMS_API_URL\` — valfri, standard \`${DEFAULT_CMS_URL}\`.
- \`CMS_SITE\`, \`CMS_REVALIDATE_SECRET\` — bara för äldre integrationer (sitecms-next 0.2). Behövs inte i nya projekt.

### ${SNIPPET_FILES.revalidate}

\`init\` skapar den här filen. Den verifierar webhookens signatur och tömmer cache-taggen \`sitecms\`:

${code("ts", npmRevalidateSnippet())}

### ${SNIPPET_FILES.config}

${code("ts", npmConfigSnippet())}

Format:

- \`pages[]\`: \`slug\` (unik, \`^[a-z0-9][a-z0-9._-]*$\`), \`title\`, valfri \`description\`, \`blocks[]\`. Max 100 sidor.
- \`blocks[]\`: \`key\` (unik per sida, samma mönster, t.ex. \`hero.title\`), \`type\`, valfria \`label\` (etiketten kunden ser), \`help\` (hjälptext), \`default\` (startvärde), \`defaultAlt\` (alt-text för bilder). Max 200 block per sida.
- \`type\`: \`text\` (standard om det utelämnas; en- eller flerradstext), \`richtext\` (markdown, levereras även som färdig HTML), \`image\` (bild-URL + alt-text).
- Synken skriver aldrig över det kunden har skrivit. Nya fält får \`default\`; tomma fält fylls med \`default\`. Fält som tagits bort ur configen ligger kvar tills \`sitecms-next sync --prune\` körs.

### Läsa innehållet

${code("tsx", npmUsageSnippet())}

- \`getContent()\` → hela sajten: \`{ site, pages, services, seo }\`.
- \`text(content, sida, nyckel, fallback?)\` → sträng.
- \`image(content, sida, nyckel)\` → \`{ src, alt }\` eller \`null\`.
- \`block(content, sida, nyckel)\` → \`{ value, html, alt }\`, alltid strängar. \`html\` är färdig HTML för richtext och escapad text annars.
- \`seo(content, sida)\` → \`{ title, description, ogImage }\` eller \`null\`.
- \`getPosts()\` → publicerade inlägg utan brödtext, nyast först. \`getPost(slug)\` → inlägg med \`body\` (markdown) och \`bodyHtml\`, eller \`null\`.
- \`createSitecms({ apiKey, apiUrl? })\` → egen klient (t.ex. flera sajter i samma projekt).
- \`verifyWebhook({ rawBody, headers })\` → \`Promise<boolean>\`, för egna webhook-mottagare.

${code("tsx", npmSeoSnippet())}

${code("tsx", npmPostsSnippet())}

## Live-förhandsgranskning (sitecms-next 0.4+)

När kunden redigerar en sida i panelen visas den riktiga sajten i en iframe bredvid fälten och uppdateras medan hen skriver, innan något sparas. Osparade ändringar ligger bara i en kortlivad session (2 h, förlängs medan kunden skriver) och syns bara i förhandsgranskningen. Det finns inga utkast — Spara går live direkt som vanligt. Inga nya miljövariabler.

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

- \`editable(sida, nyckel)\` → \`{ "data-sitecms": "sida:nyckel" }\`. Samma sida (slug) och nyckel som i \`${SNIPPET_FILES.config}\`; båda matchar \`^[A-Za-z0-9._-]+$\`. Attributet renderas alltid och är ofarligt i produktion.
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

## Trafik (sitecms-next 0.6+)

Egen cookiefri mätning: besökare, sidvisningar, sidor, källor, länder och enheter visas i panelen under "SEO & Trafik". Inga cookies, ingen localStorage, inget tredjepartsskript och inget cookie-meddelande behövs. sitecms lagrar bara dagssummor — aldrig IP, user agent eller råevents. Unika besökare räknas med en dagsbunden hash (sha256 av salt, dag, sajt, IP och UA), så ingen kan följas mellan dagar. Robotar filtreras bort. Inga nya miljövariabler.

${ANALYTICS_STEPS.map((s, i) => `${i + 1}. ${s}`).join("\n")}

### ${ANALYTICS_FILES.route}

${code("ts", analyticsRouteSnippet())}

Routen tar emot \`{ p, r, q }\` från webbläsaren (max 2 kB), lägger till \`ua\`, \`ip\` (x-forwarded-for) och \`c\` (x-vercel-ip-country/cf-ipcountry) och skickar \`{ events: [{…}] }\` till \`POST ${SITE_API_PATH}/events\` med \`x-api-key\`. Svarar alltid 204 till webbläsaren, även utan CMS_API_KEY (då skickas inget vidare). Egna värden: \`createAnalyticsRoute({ apiKey?, apiUrl?, site?, fetch? })\`.

### ${ANALYTICS_FILES.layout}

${code("tsx", analyticsLayoutSnippet())}

- \`<SitecmsAnalytics endpoint? />\` är en async serverkomponent: i förhandsgranskningen (draft mode) renderar den null, annars klienten som skickar en sidvisning vid mount och vid varje byte av pathname (inte query/hash) med \`sendBeacon\`, annars \`fetch keepalive\`.
- Inget skickas från localhost/127.0.0.1, när \`navigator.webdriver\` är satt eller för samma pathname två gånger i rad. \`r\` = document.referrer (bara första visningen), \`q\` = querysträngen bara om den innehåller \`utm_\`.
- Felsökning: nätverksfliken ska visa \`POST ${ANALYTICS_ROUTE_PATH}\` → 204 vid varje sidbyte. 404 = routen saknas; 204 men inget i panelen = CMS_API_KEY saknas hos webbhotellet eller hör till en annan sajt (serverloggen: "sitecms: trafikpixeln fick 401").

## Vanliga misstag

- Hämta innehållet i en klientkomponent (\`"use client"\`) eller i webbläsaren: API-nyckeln exponeras. Hämta alltid på servern.
- Egen \`fetch\` mot sitecms utan cache-taggen \`sitecms\` (\`next: { tags: ["sitecms"] }\`): revalidate-routen kan inte tömma cachen, så ändringar syns först efter nästa deploy. Använd sitecms-next.
- Innehåll hårdkodat i komponenterna i stället för deklarerat i \`${SNIPPET_FILES.config}\`: kunden kan inte ändra det.
- Glömt \`CMS_API_KEY\` hos webbhotellet: bygget hoppar över synken med en varning och sidorna kan inte hämta innehåll.
- \`output: "export"\` (helt statisk export) kan inte revalideras på servern — använd en deploy hook som revalidate-URL i stället.
- Revalidate-routen bakom inloggning, lösenordsskydd eller en omdirigering: webhooken får inte 2xx. Ange den slutliga publika adressen.

## REST-API

Bas-URL: \`${API}\`. Autentisering: headern \`x-api-key: <CMS_API_KEY>\` — nyckeln avgör sajten. Använd bara på serversidan. Svaren är JSON med \`Cache-Control: private, no-store\`; cacha på din sida.

- \`GET ${SITE_API_PATH}/content\` → \`{ "site": { "name", "domain" }, "pages": [{ "slug", "title", "description", "blocks": [{ "key", "type", "label", "value", "alt", "html" }] }], "services": [{ "title", "description", "price" }], "seo": [{ "pageSlug", "title", "description", "ogImage" }] }\`
- \`GET ${SITE_API_PATH}/posts\` → \`{ "posts": [{ "slug", "title", "excerpt", "coverImage", "coverImageAlt", "publishedAt" }] }\`
- \`GET ${SITE_API_PATH}/posts/<postSlug>\` → \`{ "post": { …, "body", "bodyHtml" } }\`, 404 om inlägget saknas eller inte är publicerat.
- \`GET ${SITE_API_PATH}/schema\` → nuvarande struktur, med \`hasValue\` per block.
- \`POST ${SITE_API_PATH}/schema\` → synka struktur. Body: \`{ "version": 1, "pages": [...], "prune"?: false, "siteUrl"?: "https://kund.se" }\`. Svar: \`{ "ok": true, "created": { "pages", "blocks" }, "updated": { "pages", "blocks" }, "orphans": [{ "pageSlug", "key" }], "revalidateUrl": string | null }\`. Ogiltigt schema → 400 \`{ "error", "issues": [...] }\`. \`siteUrl\` (publik https-adress) används för att fylla i revalidate-URL:en om den saknas — befintliga värden skrivs aldrig över.
- \`GET ${SITE_API_PATH}/health\` → \`{ "ok": true, "site": { "name", "slug" }, "pages", "lastSchemaSyncAt", "revalidateUrl", "webhook": { "configured", "lastStatus": "ok" | "failed" | null, "lastAt", "lastError" } }\` — \`revalidateUrl\` visas i sin helhet bara när sökvägen är \`/api/sitecms/revalidate\`, annars maskerad som \`https://värd/••••\`.
- \`GET ${SITE_API_PATH}/preview\` (headers \`x-api-key\` + \`x-sitecms-preview\`) → \`{ "ok": true, "expiresAt", "panelOrigin" }\` eller 401 \`{ "error", "code": "preview_invalid" }\`. Används av preview-routen.
- \`x-sitecms-preview: <token>\` på \`GET ${SITE_API_PATH}/content\` → panelens osparade värden i \`value\`/\`alt\`/\`html\` och \`"preview": true\`; ogiltig/utgången token → 401 \`preview_invalid\`. Utan headern är svaret oförändrat.
- \`POST ${SITE_API_PATH}/quote-requests\` → offertförfrågan från sajtens formulär (server-till-server, JSON). Body: \`{ "name", "phone" (svenskt nummer), "email", "jobType", "description" (10–3000), "consent": true, "company"?, "machine"?, "location"?, "desiredStart"? (YYYY-MM-DD), "customerType"?: "privat" | "foretag", "budget"? (max 100), "rot"?: boolean, "postalCode"? (max 10), "source"? (utm/referrer, max 500), "attachments"?: [{ "url" (https), "name", "contentType", "size" }] (max 10), "extra"?: { nyckel ^[a-zA-Z0-9_.-]{1,50}$: text max 500 } (max 20), "ipHash"? (hex 16–128, saltad sha256 av IP) }\`. Svar 201 \`{ "id", "emailStatus": "sent" | "failed" | "skipped" }\` (skipped = sajten saknar "E-post för förfrågningar" under Inställningar). 400 \`{ "error", "fields": { fält: svenskt meddelande } }\`, 429 vid fler än 5/h per ipHash. Raderas efter 12 månader.
- \`POST ${SITE_API_PATH}/quote-requests/attachments\` → ladda upp en bilaga innan förfrågan: multipart/form-data med \`file\` (jpg/png/webp/heic/pdf, max 10 MB, typen avgörs av innehållet) och valfritt \`ipHash\`. Svar 201 \`{ "url", "name", "contentType", "size" }\` — skickas som det är i \`attachments\`. 413 för stor, 400 fel filtyp, 429 fler än 30/h per ipHash. Oanvända uppladdningar raderas efter ett dygn. sitecms-next 0.5: \`submitQuoteRequest()\`, \`uploadQuoteAttachment()\`, \`hashIp()\`.
- \`POST ${SITE_API_PATH}/events\` → sidvisningar till trafikmätningen (server-till-server, JSON, max 4 kB). Body: \`{ "events": [{ "p" (sökväg, krävs, ≤ 2048), "r"? (referer), "q"? (querysträng, bara utm_source används), "ua"? (user agent — tom/robot ignoreras), "ip"? (annars anropets IP), "c"? (landskod), "t"? (ms, används inte) }] }\`, 1–20 events. Svar alltid 204 utan body (även när allt filtrerats bort). 400 ogiltig body, 401 nyckel, 413 över 4 kB, 429 fler än 600 events/min per sajt. Lagrar bara dagssummor per sökväg/källa/land/enhet plus unika besökare via dagsbunden hash — aldrig IP eller UA. sitecms-next 0.6: \`sitecms-next/analytics\` (\`POST\`, \`<SitecmsAnalytics />\`) gör anropet åt dig.
- Fel: \`{ "error": "…" }\` med 400 (ogiltig förfrågan), 401 (nyckel saknas/ogiltig), 404 (hittades inte), 413 (för stor body/fil), 429 (rate limit).
- Äldre slug-routes \`${LEGACY_SITE_API_PATH}/<slug>/…\` finns kvar med identiska svar.

${code("bash", `curl -s -H "x-api-key: $CMS_API_KEY" ${API}/content`)}

## Webhook (sitecms → sajten)

När kunden sparar skickar sitecms \`POST\` till sajtens revalidate-URL (timeout 5 s). Ange den slutliga adressen — en omdirigering med 301/302 gör om anropet till GET och misslyckas:

- Headers: \`content-type: application/json\`, \`user-agent: sitecms-webhook\`, \`x-sitecms-timestamp: <unix-sekunder>\`, \`x-sitecms-signature: v1=<hex>[,v1=<hex>…]\`
- Body: ${"`"}${webhookBodyExample()}${"`"} (plus \`"secret"\` för äldre sajter som har en revalidate-hemlighet)
- \`<hex>\` = HMAC-SHA256 där nyckeln är UTF-8-strängen \`sha256hex(CMS_API_KEY)\` och meddelandet är \`\${timestamp}.\${rawBody}\` (exakt den mottagna bodyn). En \`v1=\`-post per API-nyckel som sajten har; godkänn om någon matchar.
- Avvisa om |nu − timestamp| > 300 sekunder. Jämför i konstant tid. Svara 2xx när signaturen stämmer, annars 401.
- Säkerhet: HMAC-nyckeln är sha256 av API-nyckeln — det värde sitecms lagrar, aldrig klartextnyckeln. Ett uppfångat anrop kan spelas upp igen inom 300 s men ger bara en extra revalidering. Högst 3 omdirigeringar följs; revalidate-URL:er som pekar på interna adresser (localhost, privata nät) avvisas.

sitecms-next gör allt detta i \`sitecms-next/revalidate\` och \`verifyWebhook()\`. Panelen visar senaste anropets status (ok/failed, tid, fel).

## Andra ramverk och helt statiska sajter: deploy hooks

Webbhotellens deploy hooks / build hooks tar emot vilken POST som helst. Klistra in hookens URL som revalidate-URL under Integration i panelen, så byggs sajten om automatiskt varje gång kunden sparar (tar någon minut). Hook-URL:en är en hemlighet: sitecms visar den bara maskerad (\`https://värd/••••\`) i health-API:t, schema-svaret och CLI:t. Fungerar med alla ramverk (Astro, SvelteKit, Nuxt, Eleventy, Hugo …) som hämtar innehållet från REST-API:t vid build. Exempel: ${DEPLOY_HOOK_HOSTS.map((h) => `${h.name} (${h.term})`).join(", ")}.

## Prompt att ge en AI-assistent

${aiPromptSnippet()}

## Länkar

- [Utvecklardokumentation](${DOCS_URL}): snabbstart, sitecms-next, live-förhandsgranskning, trafik, SEO-poäng, CLI, schema-format, API-referens, webhook och uppgradering från 0.2
- [Kom igång](${DOCS_URL}#kom-igang)
- [API-referens](${DOCS_URL}#api)
- [Webhook-signaturen](${DOCS_URL}#api-webhook)
- [Deploy hooks](${DOCS_URL}#deploy-hooks)
- [Live-förhandsgranskning](${DOCS_URL}#forhandsgranskning)
- [Trafik — cookiefri mätning](${DOCS_URL}#trafik)
- [SEO-poäng — så räknas den](${DOCS_URL}#seo-poang)
- [POST events](${DOCS_URL}#api-events)
- [Uppgradera från sitecms-next 0.2](${DOCS_URL}#uppgradera)
- [npm: sitecms-next](https://www.npmjs.com/package/sitecms-next)
`;

/** /llms.txt */
export function buildLlmsTxt(): string {
  return `# sitecms

> ${ENTITY_DESCRIPTION}

${INTEGRATION_INTRO}

${pricingSection()}

${factsSection()}

${linkList()}

## Integration för AI-assistenter

${INTEGRATION_DOCS}
`;
}

export { pricingSection, factsSection, linkList };

/** /llms-full.txt: allt innehåll som ren Markdown i en fil. */
export function buildLlmsFull(): string {
  const parts = [
    `# sitecms: allt innehåll i en fil\n\n> ${ENTITY_DESCRIPTION}\n\nUppdaterad ${LAUNCH_DATE}. Källa: ${absoluteUrl("/")}`,
    factsToMarkdown(),
    pricingToMarkdown(),
    ...PAGES.filter((p) => !["fakta"].includes(p.slug)).map(pageToMarkdown),
    glossaryToMarkdown(),
    comparisonIndexMarkdown(),
    ...COMPARISONS.map(compareToMarkdown),
    ...GUIDES.map(guideToMarkdown),
    `# Utvecklardokumentation\n\n${INTEGRATION_DOCS}`,
    `# English\n\nThe pages below are the English versions of the site. The panel and support are in Swedish.`,
    enPricingToMarkdown(),
    ...EN_PAGES.map(enPageToMarkdown),
    ...EN_COMPARISONS.map(enCompareToMarkdown),
  ];
  return parts.join("\n\n---\n\n");
}
