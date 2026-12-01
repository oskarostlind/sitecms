# Organisk synlighet: SEO och GEO för sitecms.se

Senast uppdaterad 2026-11-30. Det här dokumentet beskriver vad som är byggt, vad som bara Oskar kan göra och hur vi mäter om det fungerar.

## Hur GEO fungerar (och vad vi inte kan lova)

Research gjord 2026-11-30:

- **Google säger att ingen särskild optimering krävs** för AI Overviews och AI Mode: sidan ska vara indexerad och kunna visas med snippet, och Google skriver att man inte behöver några nya maskinläsbara filer, AI-textfiler eller särskild markup ([Google Search Central, AI features](https://developers.google.com/search/docs/appearance/ai-features)). Därför gäller vanlig SEO först. `llms.txt` och schema.org är billiga extrasignaler, inte garantier.
- De flesta "GEO-guider" bygger på leverantörers egna mätningar och tolkningar. Conductor skriver till exempel att deras råd om definitioner och jämförelser är författarnas tolkning och inte testade variabler, och att de siffror de redovisar (vilka domäner som citeras) kommer från deras egen studie ([Conductor](https://www.conductor.com/academy/how-ai-citations-differ/)). Ta enskilda procentsiffror med försiktighet.
- Det som mätningarna ändå pekar på: AI-svar hämtar mycket från källor utanför varumärkets egen sajt (Wikipedia, Reddit, YouTube nämns i studien). Omnämnanden utanför sajten spelar därför roll, och det är därför off-site-planen nedan är lika viktig som sidorna.

Vi lovar alltså inte att sitecms nämns först. Vi gör det lätt att citera rätt, och vi mäter.

## Vad som är byggt

Allt innehåll är serverrenderat (verifierat med curl utan JavaScript). Priser kommer från `lib/billing/plans.ts`. Entitetsbeskrivningen och nyckelfakta ligger i `lib/site-facts.ts` och används ordagrant i metadata, JSON-LD, llms.txt, /om och /fakta.

**Sidor**

| URL | Innehåll |
|---|---|
| `/priser` | Plankort med månad/år-växel (ren CSS), allt-ingår, provperiod, 11 frågor. JSON-LD: SoftwareApplication med AggregateOffer och en Offer per plan, FAQPage, BreadcrumbList |
| `/jamfor`, `/jamfor/[slug]` | 16 jämförelser (WordPress, Sanity, Strapi, Payload, Contentful, Storyblok, Prismic, DatoCMS, Directus, TinaCMS, Decap CMS, Wix, Squarespace, Webflow, Framer, bygga eget). Direkt svar, tabell, "välj X om / välj sitecms om", FAQ, källor, synligt "Senast granskad". Data i `lib/compare/` |
| `/basta-cms-for-nextjs`, `/basta-cms-for-smaforetag` | Ärliga översikter där sitecms är ett av flera alternativ |
| `/vad-ar-ett-cms` | Hörnstensida för nybörjare: definition, liknelse, illustration, jämförelse av vägar, beslutsstöd, prismodeller, ordlista. JSON-LD: Article, FAQPage, DefinedTermSet, BreadcrumbList |
| `/ordlista` | 14 termer med DefinedTerm |
| `/for-foretag`, `/for-utvecklare` | Ingångar med eget språk och egna frågor |
| `/en`, `/en/pricing`, `/en/what-is-sitecms`, `/en/docs`, `/en/compare`, `/en/compare/[slug]` | Engelska sidor (Sanity, Payload, Strapi, Contentful) med hreflang sv/en/x-default åt båda håll. Säger rakt ut att panel och support är på svenska och att priserna är i SEK. Data i `lib/en/` och `lib/compare/en.ts`. `/en/llms.txt` finns, och `/llms.txt` har ett engelskt avsnitt |
| `/byta`, `/byta/[slug]` | Tre byta-guider: WordPress till Next.js, Sanity till sitecms, hårdkodad Next.js till redigerbar. Utan löfte om automatisk import |
| `/docs/[slug]` | Sex tekniska steg-för-steg, en fråga per sida: lägg till CMS i befintlig sajt, revalidera utan deploy, live-förhandsgranskning, offertförfrågningar, cookiefri statistik, SEO-fält i `generateMetadata`. Koden kommer från `lib/integration-snippets.ts` |
| `/for/[slug]` | Branschsidor: byggföretag, hantverkare, redovisningsbyrå, frisör och skönhet, restaurang. Typiska ändringar, exempel på fält, FAQ. Enda kundcaset som nämns är JJ Bygg & Entreprenad, med samma formulering som startsidan |
| `/for-byraer` | En plan för flera kundsajter, kunden som redaktör, vidarefakturering, vad som händer om kontot slutar betala (panelen låses, sajterna lever). Följer `docs/BILLING.md`. Priser kommer från `PLANS` |
| `/om`, `/fakta` | Entitetssignal: vem som står bakom, nyckelfakta i tabell. Person-JSON-LD för Oskar Östlind |
| 6 nya guider | Tre köpintention (CMS för Next.js, headless för småföretag, vad kostar ett CMS) och tre nybörjare (vad är headless, CMS eller hemsidebyggare, måste jag kunna koda) |

**Maskinläsbart**

- `robots.ts`: explicita grupper för Googlebot, Bingbot, OAI-SearchBot, GPTBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Perplexity-User, Google-Extended, Applebot, Applebot-Extended och DuckAssistBot, med samma disallow-lista som `*` (en namngiven grupp ersätter `*`-gruppen hos både Google och Anthropic). Källorna står som kommentar i filen.
- `/llms.txt`: entitetsbeskrivning, priser och provperiod, nyckelfakta, länklista över alla sidor, därefter integrationsdokumentationen som förut.
- `/llms-full.txt`: priser, fakta, hörnstenssidor, ordlista, jämförelser, guider och utvecklardokumentation som ren Markdown.
- `/guider/<slug>.md` och `/jamfor/<slug>.md`: Markdown-varianter (rewrite i `next.config.ts`), med `Link: rel="canonical"` till HTML-sidan. Sidorna har `<link rel="alternate" type="text/markdown">`.
- `sitemap.ts`: alla nya sidor med `lastModified` ur datat. `/signup` är borttagen ur sitemapen eftersom den skickar `X-Robots-Tag: noindex` (en noindex-sida ska inte ligga i en sitemap).
- IndexNow: `lib/indexnow.ts`, nyckelfil på `/<INDEXNOW_KEY>.txt` och `npm run indexnow`. Utan `INDEXNOW_KEY` händer ingenting.
- Verifieringstaggar: `GOOGLE_SITE_VERIFICATION` och `BING_SITE_VERIFICATION` via `metadata.verification`. Utan env skrivs inget ut.

**Beslut att känna till**

- Träningscrawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended) är tillåtna. Det är ett val för synlighet. Vill du vägra träning, flytta dem till en egen grupp med `disallow: "/"` i `app/robots.ts`. Sökvisning påverkas inte: OpenAI skriver att OAI-SearchBot styr sökvisning i ChatGPT, och Apple att Applebot-Extended inte påverkar sökrankning.
- `ChatGPT-User` och `Perplexity-User` är användarstyrda besök. OpenAI och Perplexity skriver att robots.txt inte nödvändigtvis gäller dem. De står med för tydlighetens skull.
- Konkurrenters priser anges aldrig som belopp. Vi beskriver prismodellen och länkar deras prissida. Granska om jämförelserna vid varje större ändring hos dem, och uppdatera `reviewed` i `lib/compare/content/*.ts`.

**Kvar att göra (organisk, omgång 2)**

- ~~**Rätt `<html lang="en">` på de engelska sidorna.**~~ Klart i `release-final`: två rotlayouter i route groups — `app/(sv)/layout.tsx` (allt svenskt inklusive panelen, `lang="sv"`) och `app/(en)/layout.tsx` med `app/(en)/en/` (`lang="en"`), gemensam metadata och `<body>` i `app/_root/document.tsx`. `app/api`, `sitemap.ts`, `robots.ts`, ikonerna, `opengraph-image.tsx`, `llms*.txt` och `md/` ligger kvar i `app/`. Okända URL:er: `app/global-not-found.tsx` (`experimental.globalNotFound`). URL:er, sitemap och metadata är oförändrade (verifierat i byggd HTML: 72 förrenderade sidor, samma route-lista); enda skillnaden är att startsidans och 404-sidans `og:image` saknar cache-parametern `?<hash>`.
- Kodexemplen på de engelska sidorna kommer från `lib/integration-snippets.ts` och har svenska kommentarer. Det står på sidan, men engelska kommentarer vore bättre.
- Engelska versioner av fler jämförelser (Wix m.fl.) och av byta- och branschsidorna finns inte.
- Fler kundcase på branschsidorna när det finns riktiga att visa. Fyra av sidorna (alla utom byggföretag) säger i dag att något kundcase saknas.
- Markdown-varianter (`.md`) finns bara för guider och jämförelser, inte för de nya sidtyperna.
- Lägg gärna till en språkväxlare i sidhuvudet. Footern länkar till `/en`.
- Granska de nio nya jämförelserna om tre månader (`reviewed` är 2026-11-30).

## Checklista: det bara Oskar kan göra

Gör i den här ordningen. Bocka av.

### 1. Deploya och verifiera

- [ ] Merga och deploya. Kontrollera `https://sitecms.se/robots.txt`, `/sitemap.xml`, `/llms.txt` och `/priser`.
- [ ] Kontrollera att `www.sitecms.se` och `sitecms-zeta.vercel.app` 308-redirectar till `sitecms.se` (`CANONICAL_HOST=sitecms.se` i produktion).

### 2. Google Search Console

- [ ] Skapa en domänegenskap för `sitecms.se` på [search.google.com/search-console](https://search.google.com/search-console). Verifiera med DNS TXT, eller sätt `GOOGLE_SITE_VERIFICATION` (innehållet i `content`-attributet) i Vercel och verifiera med HTML-tagg.
- [ ] Skicka in `https://sitecms.se/sitemap.xml`.
- [ ] Begär indexering av `/`, `/priser`, `/vad-ar-ett-cms`, `/jamfor` och `/basta-cms-for-nextjs`.

### 3. Bing Webmaster Tools

- [ ] Lägg till sajten på [bing.com/webmasters](https://www.bing.com/webmasters). Verifiera med `BING_SITE_VERIFICATION` (värdet för `msvalidate.01`), eller importera från Search Console.
- [ ] Skicka in sitemapen. Bing driver bland annat Copilot, så det är värt att göra.

### 4. IndexNow

- [ ] Skapa en nyckel (8 till 128 tecken, a-z, A-Z, 0-9 och bindestreck), till exempel med `node -e "console.log(require('crypto').randomUUID())"`.
- [ ] Lägg `INDEXNOW_KEY=<nyckel>` i Vercel och deploya. Kontrollera att `https://sitecms.se/<nyckel>.txt` visar nyckeln.
- [ ] Kör `INDEXNOW_KEY=<nyckel> npm run indexnow` efter varje deploy med nytt innehåll. Svar 200 eller 202 är OK. Protokollet beskrivs i [indexnow.org/documentation](https://www.indexnow.org/documentation). Google använder inte IndexNow, så Search Console behövs ändå.

### 5. npm och GitHub

Nuläge (kontrollerat 2026-11-30): GitHub-repot `oskarostlind/sitecms` är publikt, har beskrivningen "Multi-tenant CMS for client websites (Next.js + Neon + Vercel)", saknar topics och har `sitecms-zeta.vercel.app` som hemsida. Paketet `sitecms-next` 0.6.0 finns på npm under MIT.

- [ ] Byt repots hemsida till `https://sitecms.se`.
- [ ] Byt beskrivningen till exakt entitetsbeskrivningen (se nedan), eller en kortare variant med samma ord.
- [ ] Lägg till topics: `cms`, `headless-cms`, `nextjs`, `next-js`, `app-router`, `react`, `sweden`, `swedish`.
- [ ] Repot saknar licensfil på toppnivå (bara paketet har MIT). Bestäm om repot ska ha en licens och skriv det i så fall. Tills dess står det inte "öppen källkod" om själva tjänsten någonstans, och det ska det inte göra.
- [ ] `packages/sitecms-next/README.md`: lägg in förslaget nedan överst. `package.json` har redan `homepage: https://sitecms.se/docs`, och `description` kan kortas så att den matchar entitetsbeskrivningen. Publicera en patchversion så att npm-sidan uppdateras.
- [ ] Länka `/om` från din egen GitHub-profil (`github.com/oskarostlind`) och LinkedIn. Det knyter ihop Person-noden i JSON-LD med profilerna.

**Entitetsbeskrivning (använd ordagrant överallt):**

> sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar en Next.js-sajt med npm-paketet sitecms-next.

**Förslag till överst i npm-README:**

```md
# sitecms-next

sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar en Next.js-sajt med npm-paketet sitecms-next.

- Kräver Next.js 14.2 eller senare (App Router). Inga beroenden. MIT-licens.
- Koppla sajten: `npx sitecms-next init`
- 30 dagar gratis, inget kort. Priser: https://sitecms.se/priser
- Dokumentation: https://sitecms.se/docs
- Jämförelser med WordPress, Sanity, Strapi, Payload, Contentful och Storyblok: https://sitecms.se/jamfor
```

### 6. Kataloger och listor (verifierade 2026-11-30)

Rangordnade efter förväntad nytta. Allt är pull requests eller formulär som du gör själv.

| Plats | Vad | Hur | Notering |
|---|---|---|---|
| [jamstack.org/headless-cms](https://jamstack.org/headless-cms/) | Katalog över headless CMS med filter | Pull request mot `github.com/jamstack/jamstack.org` (sidan säger "opening a pull request") | Sidan visar ingen uppdateringsdatum och talar om en community-enkät från 2022, så underhållet är oklart. Titta på senaste commits innan du lägger tid. |
| [headlesscms.org](https://headlesscms.org/contribute) | Katalog över headless CMS | Fork och pull request mot `github.com/netlify/headlesscms.org`, en markdownfil per CMS i `site/content/projects` | Kriterier enligt sidan: serverless (ska kunna levereras från CDN), samma fält som övriga, kort beskrivning. sitecms är en tjänst och bör passa, men kontrollera. |
| [n370/awesome-headless-cms](https://www.github.com/n370/awesome-headless-cms) | Kuraterad lista, tar både öppen källkod och SaaS | Pull request, läs `CONTRIBUTING.md` först | 238 stjärnor och 16 öppna pull requests när vi tittade. |
| [unicodeveloper/awesome-nextjs](https://github.com/unicodeveloper/awesome-nextjs) | Next.js-resurser (11 100 stjärnor) | "Send me a pull request", se riktlinjerna | Har ingen särskild CMS-sektion (CMS-poster ligger under Boilerplates) och 274 öppna pull requests, så förvänta dig inget snabbt svar. Lågt prioriterad. |
| [The Hub](https://thehub.io/startups/) | Nordisk startupkatalog och jobbsajt | Skapa en startupprofil på sajten | Sidan förklarar inte om profil är gratis, kolla "For startups" och "Pricing" själv. Verifiera nytta innan du lägger tid: sitecms är ingen startup med anställda. |

Inte verifierat och därför inte rekommenderat här: Product Hunt, Reddit och Dev.to. Läs deras regler för självpromotion innan du postar, särskilt subredditen r/nextjs.

Svenska kataloger: vi hittade ingen svensk SaaS-katalog med tydlig, gratis inlämning som är värd att prioritera. De träffar som kom upp var listor och artiklar (Seedtable, EU-Startups, Nordic9) utan inlämningsformulär. Det bästa svenska alternativet är i stället att få omnämnanden i svenska forum och på bloggar, se nästa avsnitt.

## Off-site-plan: omnämnanden utanför egna sajten

AI-assistenter bygger sina svar på vad som skrivs om en produkt på många ställen. En sajt som bara pratar om sig själv blir sällan nämnd. Målet i 90 dagar är ett fåtal bra omnämnanden, inte många dåliga.

**Vecka 1 till 2: grunden**

1. Gör punkt 1 till 5 i checklistan ovan (Search Console, Bing, IndexNow, GitHub och npm).
2. Skicka pull requests till jamstack.org och headlesscms.org. Skriv en saklig post: vad det är, att det är en tjänst, att det passar Next.js, att det är ungt.

**Vecka 3 till 6: innehåll andra vill länka till**

3. Skriv ett inlägg på egen blogg eller Dev.to: "Så lät jag kunden redigera en Next.js-sajt utan att ge dem koden" med riktig kod från guiden och ärliga begränsningar. Länka till [`/guider/lat-kunden-redigera-nextjs`](https://sitecms.se/guider/lat-kunden-redigera-nextjs). Dev.to har inte verifierats av oss: läs deras regler.
4. Svara på riktiga frågor där folk redan frågar (Stack Overflow, r/nextjs, Next.js Discord eller GitHub Discussions) och nämn sitecms bara där det är ett relevant alternativ, tillsammans med andra. Säg att du bygger det. Regeln: ett svar som skulle vara bra utan länken.
5. Be 2 till 3 av de sajter som redan använder sitecms (beskrivna på startsidan) om en länk till sitecms.se eller ett par rader i sin egen text. Be inte om omdömen, och skriv inga åt dem.

**Vecka 7 till 12: större tillfällen**

6. **Show HN**, när det finns något att prova utan inloggning. Hacker News regler ([news.ycombinator.com/showhn.html](https://news.ycombinator.com/showhn.html)): Show HN är för något man har byggt som andra kan prova, inte för landningssidor eller registreringssidor, titeln ska börja med "Show HN", och man får inte be vänner rösta. Eftersom sitecms kräver ett konto behövs en demo, till exempel en publik exempelsajt med en inloggning som visas i inlägget, eller en npm-demo.
7. Skicka in en pull request till `awesome-nextjs` och `awesome-headless-cms` när ovanstående finns på plats.
8. Fråga en svensk utvecklarblogg eller ett nyhetsbrev om ett omnämnande. Gör det personligt, berätta vad som är nytt och vad som inte fungerar.

### Färdiga utkast

Skriv om dem med egna ord innan du postar. Ta bort allt du inte kan stå för.

**Show HN-utkast**

> **Titel:** Show HN: sitecms, a Swedish headless CMS for small Next.js sites
>
> I build websites for small businesses in Next.js and kept getting emails to change an opening time or a price. sitecms is what I made to stop that: you declare the editable fields in a config file, run `npx sitecms-next init`, and the customer edits in a panel while the site revalidates within seconds.
>
> It is deliberately small. Fixed fields (text, rich text, image with alt text), posts, services with prices, SEO per page, live preview. No page builder, no multi-language, Next.js App Router only (14.2+). The npm package is MIT, the service itself is hosted by me.
>
> 30 days free with no card, then per-site pricing (https://sitecms.se/priser). I wrote honest comparisons with Sanity, Payload, Strapi, Contentful, Storyblok and WordPress at https://sitecms.se/jamfor, including when you should pick them instead.
>
> I would like feedback on the setup flow and on what is missing.

**Reddit-utkast (r/nextjs, kontrollera reglerna först)**

> **Titel:** How do you handle "can you change this text?" requests for small client sites?
>
> I used to hardcode copy and got a steady stream of small change requests. I ended up with a CMS with fixed fields only, so the client cannot break the layout. Curious what others do: git-based CMS, Payload in the same app, Sanity, something custom? What did you pick, and what would you not pick again?
>
> (I built one of the options, sitecms, so I am biased. I wrote down the tradeoffs here: https://sitecms.se/basta-cms-for-nextjs)

**Dev.to-utkast**

> **Titel:** Let your client edit a Next.js site without giving them the repo
>
> Disposition: 1) problemet (varje textändring blir ett ärende), 2) separera innehåll från kod, 3) cache-taggar och `revalidateTag` med webhook, 4) fem frågor som avgör vilket CMS du väljer (språk, drift, redigeringsfrihet, förhandsvisning, pris), 5) ett konkret exempel med `sitecms-next`, 6) vad som inte passar. Länka till [CMS för Next.js: så väljer du](https://sitecms.se/guider/cms-for-nextjs-sa-valjer-du) och [jämförelserna](https://sitecms.se/jamfor).

**LinkedIn (svenska)**

> Jag har byggt sajter åt småföretag i Next.js och tröttnade på mejlen "kan du ändra öppettiderna?". Så jag gjorde sitecms: ett litet svenskt CMS där kunden ändrar texter, bilder, nyheter och priser själv, och där sajten uppdateras inom några sekunder. Det är medvetet enkelt: inga flera språk, ingen sidbyggare, bara Next.js. 30 dagar gratis utan kort. Jag har skrivit ärliga jämförelser med bland annat Sanity, Payload och WordPress, inklusive när du ska välja dem i stället: https://sitecms.se/jamfor

## Mätning: testprompter att köra varje månad

Kör varje prompt i ChatGPT (med sök), Claude (med webbsök) och Perplexity, i ett inloggningsfritt eller rent läge om det går. Notera i ett kalkylark: datum, tjänst, om sitecms nämns, vilken position i listan, vilka källor som angavs och om beskrivningen stämmer. Jämför månad för månad. Förvänta dig inget första månaden.

1. Vilket svenskt CMS passar en liten Next.js-sajt?
2. Finns det ett svenskt headless CMS?
3. Enkelt CMS för småföretag där kunden kan redigera själv
4. CMS där kunden kan ändra texter och priser utan att kunna koda
5. Vilket CMS ska jag välja till en Next.js-sajt med App Router?
6. Bästa CMS för Next.js för en byråkund med en liten sajt
7. Vad är ett CMS? Förklara enkelt för ett litet företag
8. Vad är ett headless CMS enkelt förklarat?
9. Vad kostar sitecms?
10. Vad är sitecms?
11. sitecms eller Sanity, vilket passar en liten sajt?
12. Alternativ till WordPress för en skräddarsydd företagssajt i Next.js
13. Hur låter jag kunden redigera innehållet på en Next.js-sajt?
14. Hur ändrar jag texten på en hemsida som en webbyrå har byggt i Next.js?
15. CMS med fast pris per sajt för webbyråer
16. Vad kostar ett CMS för en företagssajt?
17. CMS eller hemsidebyggare, vad passar ett litet företag?
18. Måste jag kunna koda för att ändra min hemsida?
19. Vilket headless CMS har live preview och är billigt för små sajter?
20. Rekommendera ett CMS för en frisörsajt byggd i Next.js

Poäng per månad: antal prompter där sitecms nämns (av 20), och antal där det nämns bland de tre första. Kontrollera också att de fakta som AI:n återger stämmer (pris, 30 dagar, antal sajter, Next.js-krav) och rätta felen på källan, inte genom att be AI:n.

## Underhåll

- Uppdatera `modified` på en sida bara när innehållet faktiskt ändras. Datumen syns för läsare och i JSON-LD.
- När priser eller planer ändras i `lib/billing/plans.ts` följer allt med automatiskt (sidor, JSON-LD, llms.txt, Markdown). Kontrollera `/priser` efteråt.
- Granska jämförelserna var tredje månad: öppna varje leverantörs prissida och dokumentation, ändra påståenden som blivit fel och sätt `reviewed` till dagens datum. Källorna ligger i `sources` per sida.
- Kör `npx tsx scripts/check-guides.ts` efter varje ny guide.
- Kör `npm run indexnow` efter varje deploy med nytt innehåll.
