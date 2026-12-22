import { PLANS, TRIAL_DAYS, TRIAL_MAX_SITES, formatKr } from "../../billing/plans";
import { FRAMEWORKS, frameworkList, INIT_CMD, LIMITS, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

/**
 * /for-byraer. Skriven mot docs/BILLING.md: kontot betalar, redaktörer är gratis,
 * låst konto = panelen stängd men sajten och API:t lever. Priser kommer från PLANS.
 * Ingen överlåtelse av sajter mellan konton finns, så sidan lovar ingen.
 */
const page: ContentPage = {
  slug: "for-byraer",
  title: "CMS för byråer och frilansare med flera kundsajter",
  h1: "CMS för byråer: en plan för flera kundsajter",
  description:
    "Så använder en byrå sitecms för flera kundsajter: ett konto och en plan, kunden som gratis redaktör, egna roller, vidarefakturering och om du slutar betala.",
  eyebrow: "För byråer",
  schema: "Article",
  answer: `Som byrå eller frilansare betalar du för ett konto med en plan efter antal sajter, och bjuder in varje kund som redaktör eller med en egen roll utan extra kostnad. Du kopplar varje kundsajt med ramverkets paket, till exempel \`${INIT_CMD}\`. Slutar kontot betala låses panelen, men kundernas sajter och formulär fortsätter fungera. Allt ingår i alla planer.`,
  published: "2026-11-30",
  modified: "2026-12-22",
  sections: [
    {
      id: "en-plan",
      heading: "Hur fungerar en plan för flera kundsajter?",
      blocks: [
        {
          type: "p",
          text: "Det är kontot, alltså du, som betalar. Planen sätter bara hur många sajter kontot får äga. Alla funktioner ingår i alla planer, och antalet redaktörer är obegränsat.",
        },
        {
          type: "table",
          head: ["Plan", "Sajter", "Pris per månad", "Pris per år"],
          rows: PLANS.map((p) => [p.name, String(p.maxSites), formatKr(p.monthly), formatKr(p.yearly)]),
        },
        {
          type: "p",
          text: `Under de första ${TRIAL_DAYS} dagarna är allt gratis utan kort, med upp till ${TRIAL_MAX_SITES} sajter. Har du fler än ${TRIAL_MAX_SITES} sajter, mejla oss så hittar vi en lösning. Aktuella villkor finns alltid på [prissidan](/priser).`,
        },
      ],
    },
    {
      id: "bjuda-in-kunden",
      heading: "Hur bjuder jag in kunden som redaktör?",
      blocks: [
        {
          type: "ol",
          items: [
            `Skapa sajten i panelen och koppla den med ramverkets kommando i kundens projekt: ${FRAMEWORKS.map((f) => `\`${f.init}\``).join(", ")}. Se [ramverken](/funktioner/ramverk) och [koppla Next.js till ett CMS](/docs/lagga-till-cms-i-nextjs).`,
            "Deklarera fälten och eventuella [samlingar](/funktioner/egna-innehallstyper) i `sitecms.config.ts`. `init` lägger in `sync` före varje bygge, så syns de i panelen.",
            "Bjud in kundens e-postadress under **Medlemmar**, som redaktör eller med en egen roll. Kunden får ett mejl och sätter ett lösenord.",
            "Visa kunden panelen en gång. Redaktören ändrar texter, bilder, inlägg och tjänster, men inte layouten.",
          ],
        },
        {
          type: "p",
          text: "Redaktörer kostar inget. Aktivitetsloggen visar vem som ändrade vad och när, och varje publicering sparas i [versionshistoriken](/funktioner/versionshistorik) så att den går att återställa. Se [för företag](/for-foretag) för hur panelen ser ut ur kundens synvinkel.",
        },
      ],
    },
    {
      id: "roller",
      heading: "Hur delar jag upp ansvaret mellan byrån och kunden?",
      blocks: [
        {
          type: "p",
          text: `Den som äger sajten, oftast byrån, styr inställningar, medlemmar, integration och struktur. Kunden kan vara redaktör med tillgång till allt innehåll, eller få en [egen roll](/funktioner/roller-och-behorigheter). Varje sajt kan ha upp till ${LIMITS.roles} egna roller byggda av ${LIMITS.permissions} behörigheter.`,
        },
        {
          type: "table",
          caption: "Exempel på uppdelning på en kundsajt",
          head: ["Vem", "Roll", "Får göra"],
          rows: [
            ["Byrån", "Ägare", "Allt, inklusive medlemmar, roller, integration och abonnemang"],
            ["Kundens kontaktperson", "Redaktör", "Allt innehåll och publicering"],
            ["Kundens medarbetare", "Egen roll: Skribent", "Skriva inlägg och spara utkast, men inte publicera"],
            ["Kundens säljare", "Egen roll: Säljare", "Läsa och hantera offertförfrågningar"],
          ],
        },
        {
          type: "p",
          text: "Med [utkastläge](/funktioner/utkast-och-publicering), som nya sajter har på, klickar en skribent utan publiceringsrätt på **Begär publicering**. Ägare och redaktörer som får publicera ser utkastet på översikten och får ett mejl. Ändringar kan också [schemaläggas](/funktioner/schemalagd-publicering) inför en kampanj.",
        },
      ],
    },
    {
      id: "vidarefakturera",
      heading: "Hur vidarefakturerar jag sitecms till kunden?",
      blocks: [
        {
          type: "p",
          text: "sitecms fakturerar kontot som äger sajterna, inte kunden. Hur du tar betalt av kunden bestämmer du själv: du kan lägga kostnaden i ett löpande avtal, fakturera den separat eller ta den inom ett serviceavtal. sitecms har ingen funktion för att fakturera kunden åt dig, och vi lägger oss inte i ditt pris.",
        },
        {
          type: "p",
          text: "Vill kunden hellre ha ett eget konto kan kunden skapa det, och då är det kunden som betalar för sin plan. Det går inte att flytta en befintlig sajt mellan konton i dag, så bestäm vem som ska äga kontot innan sajten skapas. Provperioden följer sajten och kan inte förlängas genom att flytta den.",
        },
      ],
    },
    {
      id: "slutar-betala",
      heading: "Vad händer med kundsajterna om byrån slutar betala?",
      blocks: [
        {
          type: "p",
          text: "Ingen kundsajt går sönder för att en faktura är obetald. Har kontot flera sajter eller en kund som medlem låses panelen efter provperioden, eller om prenumerationen avslutas, och ingen kan redigera tills kontot betalar igen.",
        },
        {
          type: "table",
          head: ["Ligger kvar och fungerar", "Stängs medan kontot är låst"],
          rows: [
            [
              "Kundsajten visar senast sparade innehåll",
              "Att ändra innehåll, bilder, struktur och inställningar",
            ],
            [
              "Offertförfrågningar och besöksstatistik tas fortfarande emot",
              "Att bjuda in medlemmar, byta roll och skapa API-nycklar",
            ],
            [
              "Du och kunden kan läsa allt i panelen, även förfrågningar",
              "Live-förhandsgranskning, publicering och schemalagda publiceringar (de väntar tills kontot betalar)",
            ],
            [
              "Medlemmar och API-nycklar kan fortfarande tas bort",
              "Att köra schema-sync skriver inget. Kommandot svarar ok, så kundens deploy stoppas inte.",
            ],
          ],
        },
        {
          type: "p",
          text: "Redaktörerna ser ett meddelande om att de ska höra av sig till den som byggt sajten. Betalar du igen öppnas panelen direkt.",
        },
        {
          type: "warning",
          title: "Fler sajter än planen rymmer",
          text: "Om du byter till en plan med färre sajter än du äger låses kontot tills du uppgraderar eller tar bort sajter. Att ta bort en sajt är alltid öppet.",
        },
      ],
    },
    {
      id: "begransningar",
      heading: "Vad ska en byrå känna till innan hen väljer sitecms?",
      blocks: [
        {
          type: "ul",
          items: [
            `Sajterna ska vara byggda i ${frameworkList()}, med ett npm-paket per ramverk. Det finns ingen WordPress- eller Wix-koppling.`,
            "Det finns inga relationer mellan innehållstyper och inget GraphQL-API.",
            "Tjänsten går inte att köra på egen server.",
            "Supporten är på svenska, och det finns ingen sidbyggare. Du äger layouten och koden.",
            "Det finns ingen automatisk import från andra system. Se [från WordPress till Next.js](/byta/wordpress-till-nextjs) och [från Sanity till sitecms](/byta/sanity-till-sitecms).",
            "Kundens egna konto och överlåtelse av sajter mellan konton finns inte än.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kostar det extra att bjuda in kunden som redaktör?",
      a: "Nej. Antalet redaktörer är obegränsat i alla planer och räknas inte som sajter eller platser.",
    },
    {
      q: "Vad händer om jag har fler sajter än min plan rymmer?",
      a: "Kontot låses tills du uppgraderar eller tar bort sajter. Kundsajterna visar fortfarande senast sparade innehåll.",
    },
    {
      q: "Kan jag sälja sitecms vidare till mina kunder?",
      a: "Du kan ta betalt av kunden på det sätt du vill, till exempel i ett serviceavtal. sitecms fakturerar bara kontot som äger sajterna.",
    },
    {
      q: "Kan en kund ta över sin sajt om vi slutar samarbeta?",
      a: "Inte genom att flytta sajten mellan konton i dag. Kunden kan skapa ett eget konto och koppla sajten på nytt, men innehållet måste då läggas in igen. Du kan läsa allt i panelen så länge kontot finns.",
    },
    {
      q: "Går panelen att använda på engelska?",
      a: `Ja. Panelen, inloggningen och kontomejlen finns på svenska och engelska, men supporten är på svenska. Sajten du bygger kan ha upp till ${LIMITS.locales} språk, och kunden översätter fält för fält i panelen. Läs om [flera språk](/funktioner/flera-sprak).`,
    },
  ],
  related: [
    { href: "/priser", label: "Priser", note: "Planer och vad som ingår." },
    { href: "/for-utvecklare", label: "För utvecklare", note: "Hur du kopplar en sajt." },
    { href: "/for-foretag", label: "För företag", note: "Hur panelen fungerar för kunden." },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter", note: "Egna roller och Begär publicering." },
    { href: "/funktioner/ramverk", label: "Ramverk", note: "Next.js, Astro, Nuxt, SvelteKit och ren JavaScript." },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till CMS i en Next.js-sajt" },
  ],
  cta: {
    title: "Testa med flera kundsajter",
    text: `${TRIAL_PHRASE}, med upp till ${TRIAL_MAX_SITES} sajter under provperioden.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
