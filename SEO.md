# SEO.md – SiteCMS

Regler och mål för SEO/GEO-agenten på den här sajten. Oskar äger filen. Agenten läser den varje körning och
ändrar den bara via en godkänd uppgift. Siffror och ändringslogg finns i portalen (`/seo/sitecms`), inte här.

## Sajten
- **Domän:** sitecms.se
- **Vad den är och för vem:** Svenskt CMS för småföretag där kunden själv ändrar texter, bilder och priser; paket för Next.js, Astro, Nuxt, SvelteKit och JavaScript.
- **Språk och marknad:** Svenska (huvud) och engelska under /en
- **Produktionsbranch (PR:er går hit):** main

## Mål
- **Vad ett bra besök leder till (`goal`):** Startar provperiod
- **Hur det mäts (`goalMetric`):** ingen (provperioder följs inte i portalen)
- **Crawlpolicy (`crawlPolicy`):** oppen
- **Sidor som ska ge människor (`moneyPages`):** /, /funktioner, /jamfor/*, /en/*-cms, priser/signup
- **Viktigaste sökfrågorna:** cms för småföretag, headless cms next.js, sanity alternativ, cms verktyg
- **Viktigaste sidorna:** /, /funktioner, /jamfor/sanity, /en/sveltekit-cms, /vad-ar-ett-cms

## Agenten får
- Föreslå titlar, beskrivningar, H1, schema, interna länkar och llms.txt.
- Lågrisk-teknik enligt playbooken.

## Agenten får inte
- Ändra priser, design, funktioner eller juridiska texter.
- Ta bort sidor eller ändra URL:er utan godkänd uppgift.

## Tonläge och fakta
- **Ton:** Utan teknikord för företagsägare; tekniskt på /en och utvecklarsidor.
- **Fakta som alltid ska stämma:** 30 dagar gratis provperiod enligt sajten.

## Testfrågor för AI-sök
Frågor där sajten borde nämnas. Agenten ställer dem varje vecka och noterar om den gör det.
1. Vilket CMS passar en småföretagssajt byggd i Next.js?
2. Svenskt headless CMS där kunden kan redigera själv?
3. Alternativ till Sanity för små kundsajter?

## Kontroller före merge
Kommandon som måste gå igenom innan agenten får merga något:
`npm run typecheck && npm run test:seo && DATABASE_URL=postgres://ci:ci@localhost:5432/ci npm run build:local`

`DATABASE_URL` är en påhittad adress: bygget kräver att variabeln finns men ansluter inte.

Inte `npm run build` – den migrerar databasen.
