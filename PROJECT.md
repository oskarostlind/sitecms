# sitecms

> Kontraktet för projektet. Runnern läser den här filen varje körning och bygger det som står här — inget annat. Ändra den när målet ändras.

## Läge: release 1.0 (2026-12-01)

Prototypens kontrakt längre ned (Scope, Definition of done, Autonomiläge, Deadline) är **historiskt** och beskriver läget i augusti 2026. Det som gäller nu är release 1.0, som har ett eget kontrakt i `docs/RELEASE-1.0.md` ("Så blev det" per fas). Där stod "Ingår inte: flerspråkighet" och "två roller"; det stämmer inte längre.

Release 1.0 innehåller, och allt ingår i alla planer:

- **Utkast och publicering**, valbart per sajt (nya sajter på, befintliga av), med **schemalagd publicering** (vald tid, några minuters fördröjning, högst ett år fram) och **versionshistorik** (de 50 senaste versionerna per innehåll och allt yngre än 90 dagar, jämför och återställ).
- **Flera språk:** upp till 10 per sajt, översättning fält för fält, `?locale=` i API:t med fallback till standardspråket. Panelen är bara på svenska.
- **Egna innehållstyper (samlingar):** högst 20 samlingar, 30 fält och 2 000 poster per samling. Inga relationer mellan innehållstyper.
- **Roller:** ägare, redaktör och upp till 20 egna roller per sajt av 11 behörigheter, med "Begär publicering" för roller som inte får publicera.
- **Ramverk:** `sitecms-next` 0.7.1 (Next.js 14.2+), `sitecms-astro` 0.1.1 (Astro 5+), `sitecms-nuxt` 0.1.0 (Nuxt 4), `sitecms-sveltekit` 0.1.0 (SvelteKit 2 eller 3 med Svelte 5) och `sitecms-js` 0.1.0 (ren JavaScript). Kommandona är `npx sitecms-<paket> init`, aldrig `npx sitecms`.
- **Utanför 1.0:** körning på egen server (sitecms erbjuds som tjänst), GraphQL, plugins, förhandsgranskning av inlägg på kundsajten.

Fas 0–5 (e2e-harness, funktioner, paket) och integrationen är byggda. Fas 6 är all publik dokumentation och SEO/GEO-text (sitecms.se, README:er, `docs/`, llms-filerna). **Kvar till Oskar:** publicera paketen på npm innan sajten deployas, slå ihop `release/1.0` och deploya.

## Mål

Ett multi-tenant CMS där Oskars kunder loggar in och själva redigerar innehållet på sina Next.js-sajter — texter, bilder, inlägg, tjänster/priser och SEO — medan Oskar som admin ser och hanterar alla sajter.

## Kund / ägare

Eget projekt (Oskar Östlind). Pilotkund: JJ Bygg & Entreprenad AB — Jesper Johansson, jesper@jjbyggboden.se, sajt jjbyggboden.se (repo: oskarostlind/Jjbygg). Sajt 2: timringskurs (repo: oskarostlind/timringskurs), läggs in när piloten fungerar.

## Målgrupp

Icke-tekniska småföretagare (som Jesper). De ska kunna logga in, ändra text och bilder på sina sidor, skapa/publicera inlägg, uppdatera tjänster & priser och sätta SEO-metadata — utan att kunna ha sönder sajten. Oskar (admin) ser alla sajter och alla funktioner.

## Scope (prototypen, historiskt)

**Ingår:**
- Auth med två roller: admin (ser allt) och kund (ser endast sin sajt) — *kompletterat i 1.0 med egna roller per sajt*
- Sajthantering (multi-tenant: allt innehåll knutet till site_id)
- Sidredigering via strukturerade block: text och bild per sektion
- Inlägg/nyheter: skapa, redigera, publicera, avpublicera
- Tjänster & priser: CRUD
- SEO-metadata per sida (title, description, og-bild)
- Bilduppladdning (Vercel Blob)
- Innehålls-API per sajt (API-nyckel) + on-demand revalidation mot kundsajten
- Integration i Jjbygg-repot på branch `cms-integration` (preview-deploy). När preview är verifierad felfri får runnern merga till main och verifiera skarpt på jjbyggboden.se (Oskars direktiv 2026-08-15).

**Ingår inte (i prototypen):**
- Betalning/Stripe, Slack/Gmail-integrationer, e-postutskick — *betalning och e-post byggdes senare (docs/BILLING.md)*
- Fri drag & drop-sidbyggare (v1 = strukturerade fält)
- Flerspråkighet, custom-domänhantering, analytics — *flerspråkighet ingår sedan 1.0 och cookiefri besöksstatistik sedan oktober 2026*

## Stack

- Framework: Next.js 15, App Router, TypeScript
- Styling: Tailwind
- Hosting: Vercel (projekt kopplat till detta repo)
- Databas: Neon Postgres via Vercel Marketplace (env: DATABASE_URL) + Drizzle ORM
- Auth: Auth.js v5, credentials (e-post + lösenord, bcrypt)
- Media: Vercel Blob

## Design

- Adminpanel: stram och professionell, ljust tema, svensk UI-text
- Referens på innehållsstruktur: https://www.jjbyggboden.se (hero, 6 tjänstekort, FAQ, "varför välja oss", footer/kontakt)

## Innehåll

Seedas från befintliga jjbyggboden.se — runnern hämtar texter/bilder ur repot oskarostlind/Jjbygg (samma token). Ingen platshållartext på pilotsajten.

## Definition of done

Prototypen är klar när alla dessa är sanna:

- [ ] Adminpanelen deployad på Vercel, senaste deploy grön
- [ ] Inloggning med två roller fungerar: admin ser alla sajter, kund ser endast sin
- [ ] Kund kan redigera sidtexter och bilder, skapa/redigera/publicera inlägg, hantera tjänster & priser, och sätta SEO-metadata per sida
- [ ] Bilduppladdning fungerar (Vercel Blob)
- [ ] Innehålls-API:t levererar allt innehåll per sajt via API-nyckel
- [ ] Jjbygg-branchen `cms-integration` hämtar allt sitt innehåll från CMS:et på en Vercel preview-URL, och en ändring i panelen syns där inom 60 sekunder
- [ ] Inga layoutbrott i panelen mellan 375px och 1440px
- [ ] Användare kan byta sitt eget lösenord i panelen
- [ ] "Logga in med Google" fungerar (Auth.js Google-provider; knappen visas när GOOGLE_CLIENT_ID/SECRET finns, kontot matchas på e-post mot befintlig användare — okända e-postadresser nekas)
- [ ] Admin kan skapa/redigera sajter och bjuda in kundanvändare via panelen (ingen manuell DB-hantering)
- [ ] Mediabibliotek per sajt: lista, ladda upp och radera bilder
- [ ] Publicerade inlägg exponeras via API:t och renderas på kundsajt när sajten har nyhetssektion (jjbygg: beslut i backlog)
- [ ] Grundläggande aktivitetslogg: vem ändrade vad och när (audit-tabell + vy för admin)
- [ ] E2E-BEVIS I PROD: varje funktion (login, blockredigering, bild, inlägg, tjänster, SEO, media, användare, sajt, aktivitet, lösenordsbyte) är verifierad i webbläsare mot produktionsmiljön — faktiskt utförd redigering + bekräftad effekt (på jjbyggboden.se där relevant). OBS: agenten får aldrig skriva lösenord i inloggningsfält — kräver att Oskar loggar in en gång i Chrome-fliken ELLER att Google OAuth-env finns (inloggning via aktiv Google-session).

## Autonomiläge

`autonomt` — välj rimligaste alternativet och anteckna antagandet i STATUS.json. Jjbygg: bygg och testa på branchen `cms-integration` (preview). Merge till main är tillåten först när preview-deployen är verifierad felfri i livetest — och verifiera därefter produktionen direkt.

## Deadline

Ingen hård. Sikta på fungerande pilot inom ~1 vecka.
