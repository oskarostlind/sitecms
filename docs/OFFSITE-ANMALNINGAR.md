# Kataloganmälningar (off-site)

Förberett 2026-12-01. **Ingenting här är inskickat.** Varje post är skriven i katalogens eget format så att den kan
skickas in utan mer arbete. Reglerna är kontrollerade mot katalogens egna sidor eller repo samma dag. Källan står vid
varje katalog, och där en sida inte gick att nå står det "kunde inte verifiera".

Alla uppgifter om sitecms kommer från `lib/site-facts.ts`, `lib/en/facts.ts` och `lib/billing/plans.ts`: hanterad
tjänst (går inte att köra på egen server), panelen på svenska och engelska, supporten på svenska, lanserad 2026-11-30, priser i SEK utan moms
(Solo 149 kr/mån för 1 sajt, Studio 499 kr/mån för 5, Byrå 1 490 kr/mån för 20, årspris = 10 månader), 30 dagar gratis
utan kort, därefter gratis för en sajt med en enda medlem (Hobby). npm-paketen är MIT, appen är proprietär (`LICENSE`). Ändras något av det: uppdatera posterna innan de skickas.

**Typ av insats**

- **PR** – en pull request i katalogens repo. Kan göras åt ägaren (av den som har GitHub-åtkomst), men PR:en skickas
  från ett GitHub-konto och ägaren bör godkänna texten först.
- **Ägaren loggar in** – kräver ägarens eget konto (GitHub-inloggning, personligt konto e.d.). Kan inte göras åt honom.
- **Uppfyller inte** – vi uppfyller inte kraven i dag, eller sitecms passar inte i listan.

## Översikt, sorterad efter förväntad nytta för sökmotorer och AI-assistenter

| # | Katalog | Typ | Kostnad | Läge |
|---|---|---|---|---|
| 1 | nuxt.com/modules (repo `nuxt/modules`) | PR | gratis | redo, se vad som saknas i paketet |
| 2 | jamstack.org/headless-cms (repo `jamstack/jamstack.org`) | PR | gratis | redo |
| 3 | astro.build/integrations | — | gratis | **redan listat** (`sitecms-astro`); avatar via issue = ägaren loggar in |
| 4 | APIs.guru | **ägaren** (webbformulär) | gratis | efter deploy av `/openapi.json` |
| 5 | awesome-nextjs (`unicodeveloper/awesome-nextjs`) | PR | gratis | redo |
| 6 | Svelte Society (sveltesociety.dev) | **ägaren loggar in** (GitHub) | gratis | redo |
| 7 | awesome-headless-cms (`n370/awesome-headless-cms`) | PR | gratis | redo |
| 8 | awesome-astro (`one-aalam/awesome-astro`) | PR | gratis | redo, sporadiskt underhållen |
| 9 | Product Hunt | **ägaren loggar in** (personligt konto) | kunde inte verifiera | låg träffsäkerhet (engelsk publik, svensk support) |
| 10 | SaaSHub | **ägaren loggar in** | kunde inte verifiera | regler ej verifierade |
| 11 | StackShare | **ägaren loggar in** | kunde inte verifiera | regler för nya verktyg ej verifierade |
| – | AlternativeTo | uppfyller inte | – | kräver engelsk support |
| – | awesome-svelte (`TheComputerM/awesome-svelte`) | uppfyller inte i dag | – | inget passande avsnitt; kräver issue först |
| – | awesome-nuxt (`nuxt/awesome`) | passar inte | – | avsnittet Modules länkar bara till nuxt.com/modules |
| – | awesome-cms (`postlight/awesome-cms`), headless-cms-comparison (`gentics`) | passar inte | – | inte underhållna (senaste commit 2024-10-22 resp. 2021-11-09) |
| – | Svenska SaaS-kataloger | – | – | hittade ingen med verifierbar anmälningsväg |

Ordningen bygger på att nuxt.com och jamstack.org är stora, välindexerade sajter som både sökmotorer och AI-assistenter
läser, att Astro-katalogen redan är klar, att APIs.guru gör OpenAPI-specen hittbar för verktyg och AI, och att
awesome-listorna har lägre trafik men ger länkar från GitHub.

---

## 1. Nuxt modules – nuxt.com/modules

- **Typ:** PR i `nuxt/modules`. Gratis.
- **Underhåll:** aktivt; senaste commit 2026-12-01 ("feat: add nuxt-endpoints module (#1585)").
- **Regler** (källa: README i https://github.com/nuxt/modules, avsnitt "Contribution" och "Schema", samt
  `lib/modules.ts` och `lib/categories.ts` i repot):
  - "To list a module, open a pull request directly. You don't need to open an issue first."
  - Kör `pnpm install` och `pnpm sync <name> <repo>`, som skapar `./modules/<name>.yml` ur paketets `package.json`.
    Moduler i en monorepo: `pnpm sync scripts nuxt/scripts#main/packages/script`.
  - Sätt `category` till ett värde ur `lib/categories.ts` (här: `CMS & Content`). Ikon valfri, i `./icons`.
  - "The `description` should say what the module does. There's no need to mention Nuxt or Nuxt versions."
  - CI kör `pnpm sync --fail-on-archived` och sedan `git diff --exit-code`, så filen ska vara exakt den som `pnpm sync`
    skriver (kör sync efter att du satt category/icon/compatibility och committa resultatet).
  - Modulnamnet: "use lowercase letters, numbers, hyphens and dots (usually the npm package name)" och måste matcha
    filnamnet.
  - `compatibility.nuxt` läses ur `dist/module.json` i npm-paketet (`https://unpkg.com/<npm>@<version>/dist/module.json`).
    Finns den inte behålls värdet i yml-filen; standard för en ny modul är `>=3.0.0`.

**Vad som saknas eller bör fixas i `sitecms-nuxt` (0.1.1 på npm)**

1. `dist/module.json` saknas (kontrollerat: `https://unpkg.com/sitecms-nuxt@0.1.1/dist/module.json` ger 404). Paketet
   byggs med `tsc`, inte `@nuxt/module-builder`. Utan filen kan katalogen inte läsa kompatibiliteten själv, så
   `compatibility.nuxt: '>=4.0.0'` måste stå för hand i yml-filen (det gör den nedan). Bättre: låt bygget skriva
   `dist/module.json` med `{ "name": "sitecms-nuxt", "configKey": "sitecms", "compatibility": { "nuxt": ">=4.0.0" }, "version": "<version>" }`
   (samma som `meta` i `src/module.ts`), eller bygg med `@nuxt/module-builder`.
2. Ingen ikon i paketet. Lägg `icons/sitecms.svg` i PR:en (kopia av `public/logo-mark.svg`).
3. Paketets `description` är lång och tvåspråkig. Den används bara om yml-filen saknar description; posten nedan har
   en egen, kort.

**Filen `modules/sitecms.yml`** (skapa med `pnpm sync sitecms oskarostlind/sitecms#main/packages/sitecms-nuxt`,
ändra sedan till det här och kör sync igen):

```yaml
name: sitecms
description: Connects your site to sitecms, a hosted Swedish headless CMS, with composables for pages, posts and collections, live preview, cookie-free analytics and schema sync
repo: oskarostlind/sitecms#main/packages/sitecms-nuxt
npm: sitecms-nuxt
icon: sitecms.svg
github: https://github.com/oskarostlind/sitecms
website: https://sitecms.se/docs/lagga-till-cms-i-nuxt
learn_more: https://sitecms.se
category: CMS & Content
type: 3rd-party
maintainers:
  - name: Oskar Östlind
    github: oskarostlind
compatibility:
  nuxt: '>=4.0.0'
  requires: {}
```

PR-titel: `feat: add sitecms module`. PR-text: "Adds sitecms-nuxt, the Nuxt module for sitecms (hosted headless CMS from Sweden;
the editing panel is in Swedish and English). MIT, published on npm: https://www.npmjs.com/package/sitecms-nuxt. Docs:
https://sitecms.se/docs/lagga-till-cms-i-nuxt."

## 2. jamstack.org – Headless CMS

- **Typ:** PR i `jamstack/jamstack.org`. Gratis.
- **Underhåll:** tar fortfarande emot CMS-poster: "Add LeadCMS to the list of headless-cms (#1057)" 2026-02-10,
  "Updating GitCMS with latest features (#1062)" 2026-04-08 (senaste commit).
- **Regler** (källa: https://github.com/jamstack/jamstack.org, README "We accept contributions submitted as pull
  requests", och befintliga filer i `src/site/headless-cms/`): en Markdown-fil per CMS i `src/site/headless-cms/` med
  frontmatter `title`, `homepage`, `opensource` ("Yes"/"No"), `typeofcms`, `supportedgenerators`, `description`, valfritt
  `repo`, `twitter` och `images`. Listan filtrerar på `typeofcms` och `opensource` (`src/site/headless-cms.njk`; "No"
  visas som "Closed source"). Det finns ingen skriven regel om att CMS:et måste vara öppen källkod: 69 av 135 poster
  har `opensource: "No"`.
- `repo` utelämnas med flit: repot är publikt men inte öppen källkod, och fältet visar stjärnor och forks som om det
  vore ett öppet projekt.

**Filen `src/site/headless-cms/sitecms.md`:**

```markdown
---
title: sitecms
homepage: https://sitecms.se/en
opensource: "No"
typeofcms: "API Driven"
supportedgenerators:
  - Next.js
  - Astro
  - Nuxt
  - SvelteKit
description: A hosted headless CMS from Sweden where business owners edit the text, images, news, services and prices on their website themselves, and the developer connects the site with an npm package.
---

sitecms is a Swedish headless CMS where business owners edit the text, images, news, services and prices on their website themselves, and where the developer connects the site with an npm package for Next.js, Astro, Nuxt, SvelteKit or plain JavaScript.

It is a hosted service (SaaS) and cannot be self-hosted. The npm packages are MIT-licensed. The editing panel is in Swedish and English. Support is in Swedish.

## How it works

- The developer declares which texts, images and content types should be editable in a config file. `npx sitecms-next init` (or `sitecms-astro`, `sitecms-nuxt`, `sitecms-sveltekit`, `sitecms-js`) verifies the API key, sets `CMS_API_KEY`, adds a revalidation route and syncs the fields.
- The customer edits the content in the panel. A signed webhook revalidates the site within seconds, without a new deploy. Static sites can use a deploy hook instead.
- Content is read from a REST API with an `x-api-key` header. An OpenAPI 3.1 description is available at https://sitecms.se/openapi.json.

## Included in every plan

- Pages with fields, posts and services, plus custom content types (up to 20 collections, 30 fields and 2,000 entries per collection)
- Drafts and publishing, scheduled publishing and version history
- Up to 10 languages per site with `?locale=` and field-level fallback
- Custom roles with selectable permissions and unlimited editors
- Live preview, quote request forms with attachments, an SEO score and cookie-free visitor statistics

## Pricing

Plans differ only in the number of sites: Solo SEK 149/month (1 site), Studio SEK 499/month (5 sites), Byrå SEK 1,490/month (20 sites). Yearly billing costs ten months. 30 days free, no card. After that, one site with a single member stays free (Hobby). Pricing: https://sitecms.se/en/pricing
```

PR-titel: `Add sitecms to the list of headless CMS`.

## 3. Astro integrations – astro.build/integrations

- **Läge:** **redan listat.** En sökning på https://astro.build/integrations/?search=sitecms visar `sitecms-astro`
  märkt som ny (kontrollerat 2026-12-01). Inget att skicka in.
- **Regler** (källa: https://docs.astro.build/en/reference/publish-to-npm/): biblioteket hämtar paket med nyckelordet
  `astro-component`, `astro-integration` eller `withastro` och uppdateras automatiskt varje vecka. Det läser `name`,
  `description`, `repository` och `homepage` ur `package.json`. Kategori styrs av nyckelord (t.ex. `analytics` →
  Analytics, `astro-loader` → Content Loaders); det finns ingen CMS-kategori. `sitecms-astro` har `astro-integration`,
  `withastro` och `analytics`, så det hamnar enligt tabellen under Analytics.
- **Valfritt (ägaren loggar in på GitHub):** "File an issue" på https://github.com/withastro/astro.build/issues/new/choose
  för att lägga till en avatar eller byta till en kortare beskrivning. Förslag till issue:

  > **Title:** Integration listing update: sitecms-astro
  >
  > Please add the attached avatar (square SVG, `public/logo-mark.svg` in https://github.com/oskarostlind/sitecms) and
  > use this description for `sitecms-astro`: "Connects an Astro site to sitecms, a hosted Swedish headless CMS: typed
  > client, revalidate, preview and events endpoints, live preview and a schema sync CLI."

## 4. APIs.guru

- **Typ:** webbformulär på https://apis.guru/add-api – **ägaren skickar** (det är ett formulär för API-ägaren;
  om formuläret kräver inloggning kunde inte verifieras). Gratis (ingen avgift nämns).
- **Förutsättning:** `https://sitecms.se/openapi.json` måste vara deployad först. Formuläret vill ha "a stable URL to
  the definition".
- **Regler** (källa: https://apis.guru/add-api och https://www.github.com/APIs-guru/openapi-directory/blob/main/CONTRIBUTING.md):
  "Public - anyone can access it as long as they follow some clearly defined steps (subscribe, pay fees, etc.)",
  "Persistent", "Useful - API should provide useful functionality not only for its owner", och en maskinläsbar
  beskrivning. Nya API:er läggs till via webbformuläret, inte via PR.
- **Bedömning:** Public (vem som helst kan skapa konto) och Persistent uppfylls. "Useful" avgör APIs.guru; API:t är
  nyttigt för sitecms-kunder, inte för allmänheten utan konto.

**Fälten:**

| Fält | Värde |
|---|---|
| URL | `https://sitecms.se/openapi.json` |
| Format of the definition | OpenAPI/Swagger |
| Is the definition official? | Yes, by API owner |
| API Name | sitecms |
| Category | närmaste i listan (t.ex. ett CMS- eller content-alternativ) – listan kunde inte verifieras |
| API Logo URL | `https://sitecms.se/logo-mark.svg` |

## 5. awesome-nextjs

- **Typ:** PR i `unicodeveloper/awesome-nextjs`. Gratis.
- **Underhåll:** aktivt; 21 commits sedan 2026-09-01, senaste 2026-11-02.
- **Regler** (källa: `CONTRIBUTING.md` i https://github.com/unicodeveloper/awesome-nextjs): en PR per förslag, format
  `[Title Case Name](link) - Description.`, beskrivningen börjar med versal och slutar med punkt, PR:en ska ha en
  användbar titel och commit-meddelandet ska innehålla en länk till repot.
- **Avsnitt:** `## Extensions` (där finns paket som Next SEO, next-auth och next-i18next). Lägg raden sist i avsnittet:

```markdown
- [sitecms-next](https://github.com/oskarostlind/sitecms/tree/main/packages/sitecms-next) - Connects a Next.js App Router site to sitecms, a hosted Swedish headless CMS, with one command: typed client, signed revalidation webhook, draft mode preview and schema sync.
```

PR-titel: `Add sitecms-next to Extensions`. Commit-meddelande: `Add sitecms-next` + länken
`https://github.com/oskarostlind/sitecms/tree/main/packages/sitecms-next`.

## 6. Svelte Society – sveltesociety.dev

- **Typ:** **ägaren loggar in** med GitHub och fyller i formuläret på https://sveltesociety.dev/submit (typ "Library").
  Gratis. Granskas innan det publiceras.
- **Regler** (källor: https://sveltesociety.dev/announcement/launching-the-new-svelte-society-13de0b167e0e143e – "Just
  fill out a form, and we'll review it and get it up if it fits. You don't need to email us or make a PR on GitHub."
  – och sajtens källkod i https://github.com/svelte-society/sveltesociety.dev: `/submit` kräver inloggning, inloggningen
  är GitHub OAuth, och för "library" krävs beskrivning på minst 10 tecken, en GitHub-sökväg
  (`owner/repo/path` för monorepon) och minst en tagg). Själva formulärsidan kunde inte hämtas (robots.txt), och
  vilka taggar som finns kunde inte verifieras. Den äldre sidan https://sveltesociety.dev/help/submitting beskriver
  PR-flödet med `packages.json`, som enligt annonseringen ersatts av formuläret.

**Fälten:**

| Fält | Värde |
|---|---|
| GitHub Repository | `oskarostlind/sitecms/packages/sitecms-sveltekit` |
| Description | Connects a SvelteKit site to sitecms, a hosted Swedish headless CMS: typed client, revalidate, events and preview endpoints, live preview, cookie-free analytics and a schema sync CLI. Svelte 5, SvelteKit 2 or 3. |
| Tags | de som finns av: CMS, SvelteKit, Content, Integration (välj bland sajtens taggar) |
| Notes | The editing panel is in Swedish and English. The npm package is MIT-licensed: https://www.npmjs.com/package/sitecms-sveltekit |

## 7. awesome-headless-cms

- **Typ:** PR i `n370/awesome-headless-cms`. Gratis.
- **Underhåll:** låg aktivitet men tar emot verktyg: senaste commit 2026-04-06 ("Merge pull request #30 from
  jonradoff/add-lightcms").
- **Regler** (källa: `CONTRIBUTING.md` i https://github.com/n370/awesome-headless-cms): "Update README.md adding your
  contribution", "Run `npx awesome-lint` to make sure it has no issues", "Open a PR with your changes."
  Avsnittet `## Tools` är alfabetiskt och innehåller även hostade, slutna tjänster (Contentful, Storyblok, Hygraph).
- **Rad** i `readme.md` under `## Tools`, mellan `Silverstripe CMS` och `StoryBlok`:

```markdown
* [sitecms](https://sitecms.se/en) - Hosted headless CMS from Sweden where business owners edit their own website, with npm packages for Next.js, Astro, Nuxt, SvelteKit and plain JavaScript and an editing panel in Swedish and English.
```

Kör `npx awesome-lint` i den egna forken innan PR:en. PR-titel: `Add sitecms to Tools`.

## 8. awesome-astro

- **Typ:** PR i `one-aalam/awesome-astro`. Gratis.
- **Underhåll:** sporadiskt; PR:er slås ihop i omgångar, senast 2026-07-30 ("Add @aeorank/astro to Astro Integrations
  (#83)"). Ingen commit sedan dess.
- **Regler:** repot har ingen `CONTRIBUTING.md` (källa: https://github.com/one-aalam/awesome-astro). Följ formatet i
  avsnittet: `- [namn](länk) - Beskrivning`.
- **Rad** sist under `## Astro Integrations` (efter `@aeorank/astro`):

```markdown
- [sitecms-astro](https://github.com/oskarostlind/sitecms/tree/main/packages/sitecms-astro) - Astro integration for sitecms, a hosted Swedish headless CMS: typed client, revalidate, preview and events endpoints, live preview and a schema sync CLI
```

## 9. Product Hunt

- **Typ:** **ägaren loggar in** med ett personligt konto ("You need a personal account" och "New accounts need access
  to post", källa: https://help.producthunt.com/posting/how-to-post-a-product). Kostnad, fältlängder och språkregler
  kunde inte verifieras (sidan med detaljerna hämtades inte).
- **Bedömning:** publiken är engelskspråkig. Panelen finns på engelska, men supporten är på svenska. Låg träffsäkerhet; vänta tills det
  finns något att visa för en internationell publik.
- **Färdig text** (justera längder i formuläret):
  - Name: `sitecms`
  - Tagline: `Hosted Swedish headless CMS with npm packages for 5 stacks`
  - Description: `sitecms is a Swedish headless CMS where business owners edit the text, images, news, services and prices on their website themselves, and where the developer connects the site with an npm package for Next.js, Astro, Nuxt, SvelteKit or plain JavaScript. Hosted service, panel in Swedish and English, from SEK 149/month, 30 days free.`
  - Links: `https://sitecms.se/en`, `https://sitecms.se/en/pricing`, `https://sitecms.se/docs`

## 10. SaaSHub

- **Typ:** **ägaren loggar in.** Regler, kostnad och formulärfält **kunde inte verifieras**: sökningen gav bara
  tredjepartssammanfattningar, inte SaaSHubs egen sida, och de används inte här.
- **Färdig text:** samma som Product Hunt ovan, plus kategori "Headless CMS" och alternativ som redan jämförs på
  https://sitecms.se/en/compare.

## 11. StackShare

- **Typ:** **ägaren loggar in.** Hur ett nytt verktyg läggs till **kunde inte verifieras**:
  https://stackshare.io/docs/tools/managing-listings beskriver bara hur ett redan claimat verktyg redigeras ("If you've
  claimed a tool on StackShare, you have access to manage its listing").
- **Färdig text:** Name `sitecms`, Website `https://sitecms.se/en`, Description: `Hosted headless CMS from Sweden. Business owners edit their own website; developers connect it with an npm package for Next.js, Astro, Nuxt, SvelteKit or plain JavaScript.`

---

## Uppfyller inte / passar inte

- **AlternativeTo** – uppfyller inte. Källa https://alternativeto.net/faq: "English-language support is required",
  och appar som bara finns i ett land tas inte emot. Panelen finns på engelska, men sitecms har support bara på svenska. Kräver också konto
  med verifierad e-post; vanlig granskning är gratis, snabbgranskning kostar en engångsavgift.
- **awesome-svelte** (`TheComputerM/awesome-svelte`, aktiv, senaste 2026-11-23) – uppfyller inte i dag. Listan har
  inget avsnitt för CMS eller innehåll; `CONTRIBUTING.md` säger "If you cannot think of an appropriate field, open an
  issue." Ett issue om ett nytt avsnitt kräver att ägaren loggar in. Förslag på issue-text: "Would a `CMS & Content`
  section under Integrations be welcome? First entry would be sitecms-sveltekit (MIT), a SvelteKit connector for a
  hosted headless CMS."
- **awesome-nuxt** (`nuxt/awesome`) – passar inte. Avsnittet `### Modules` innehåller bara länkar till den officiella
  listan och GitHub-ämnet `nuxt-module`; moduler listas på nuxt.com/modules (punkt 1).
- **postlight/awesome-cms** (senaste commit 2024-10-22) och **gentics/headless-cms-comparison** (2021-11-09) – inte
  underhållna; en PR blir sannolikt liggande.
- **Svenska kataloger för SaaS och webbverktyg** – sökningen gav listor och artiklar om svenska SaaS-bolag men ingen
  katalog med en verifierbar anmälningsväg. Inget förslag.

---

## GitHub-repots metadata (förslag – inte ändrat)

Nuläge enligt `docs/ORGANISK.md`: hemsidan är `sitecms-zeta.vercel.app`, beskrivningen "Multi-tenant CMS for client
websites (Next.js + Neon + Vercel)" och inga topics. Ändras under repots ⚙ About.

- **Website:** `https://sitecms.se`
- **Beskrivning, svenska (270 tecken):**
  `Svenskt headless CMS som tjänst (sitecms.se): företagare redigerar texter, bilder, nyheter, tjänster och priser själva, och utvecklaren kopplar sajten med ett npm-paket för Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript. npm-paketen är MIT, tjänsten är proprietär.`
- **Beskrivning, engelska (283 tecken):**
  `Hosted Swedish headless CMS (sitecms.se): business owners edit the text, images, news, services and prices on their website themselves, and developers connect the site with an npm package for Next.js, Astro, Nuxt, SvelteKit or plain JavaScript. npm packages MIT, service proprietary.`
  GitHub visar en beskrivning; välj den engelska om repot ska hittas internationellt (paketen och katalogerna ovan är
  på engelska), annars den svenska.
- **Topics (12):** `headless-cms`, `cms`, `nextjs`, `astro`, `nuxt`, `sveltekit`, `typescript`, `content-management`,
  `saas`, `openapi`, `sweden`, `swedish`
