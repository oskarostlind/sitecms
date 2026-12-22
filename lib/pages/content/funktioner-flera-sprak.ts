import { TRIAL_DAYS } from "../../billing/plans";
import { LIMITS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/flera-sprak",
  title: "Flera språk i sitecms",
  h1: "Kan en sajt ha flera språk i sitecms?",
  description:
    "En sajt i sitecms kan ha upp till tio språk. Kunden översätter fält för fält och API:t lämnar ut valt språk med ?locale= och en reserv på standardspråket.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Ja. Ägaren lägger till upp till ${LIMITS.locales} språk per sajt under Inställningar. Kunden översätter texterna fält för fält med standardspråkets text bredvid, och kundsajten hämtar ett språk med parametern ?locale=. Saknas en översättning används standardspråkets text. Språkväljare, adresser och hreflang på kundsajten bygger utvecklaren själv.`,
  published: RELEASE_DATE,
  modified: "2026-12-22",
  sections: [
    {
      id: "lagga-till",
      heading: "Hur lägger jag till ett språk?",
      blocks: [
        {
          type: "ol",
          items: [
            "Logga in som ägare och gå till **Inställningar**. Rulla till kortet **Språk**.",
            "Skriv språkkoden i fältet **Lägg till språk**, till exempel `en`, `de`, `fi` eller `en-GB`, och klicka på **Lägg till språk**. Fältet föreslår vanliga språk medan du skriver.",
            "Menyraden **Översättningar** dyker upp. Där ser du för varje sida, inlägg, tjänstelista, SEO-rad och post hur många fält som är översatta, till exempel \"8 av 12 fält översatta\".",
          ],
        },
        {
          type: "p",
          text: `Sajten kan ha högst ${LIMITS.locales} språk, standardspråket inräknat. Standardspråket är svenska om du inte väljer ett annat under **Standardspråk** i samma kort. Det går att byta standardspråk så länge inga översättningar finns. Tar du bort ett språk raderas dess översättningar efter att du har bekräftat, och panelen visar först hur många det gäller.`,
        },
      ],
    },
    {
      id: "oversatta",
      heading: "Hur översätter kunden en sida steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "Öppna sidan, inlägget, tjänsterna, SEO-raden eller posten som vanligt.",
            "Överst finns en språkväljare, till exempel **Svenska (standard)** och **Engelska**. Klicka på språket du vill översätta till.",
            "Varje fält som går att översätta visas med standardspråkets publicerade text som referens. Skriv översättningen i fältet bredvid.",
            "Fält som delas mellan språken, som bilder, nummer och datum, visas låsta under **Delas mellan språken** med en förklaring.",
            "Klicka på **Spara översättning (engelska)**. Med [utkastläge](/funktioner/utkast-och-publicering) heter knappen **Spara utkast (engelska)**, och översättningen publiceras med Publicera i sparraden som allt annat.",
          ],
        },
        {
          type: "p",
          text: "Översättningar har egna utkast, egen [schemaläggning](/funktioner/schemalagd-publicering) och egen [versionshistorik](/funktioner/versionshistorik) per språk. Sidor går att förhandsgranska på det valda språket.",
        },
      ],
    },
    {
      id: "vad-oversatts",
      heading: "Vad översätts och vad delas mellan språken?",
      blocks: [
        {
          type: "table",
          caption: "Översättningsbart och delat per sorts innehåll",
          head: ["Innehåll", "Översätts", "Delas mellan språken"],
          rows: [
            ["Sida", "Texter, formaterad text och bildernas alt-text", "Bilderna"],
            ["Inlägg", "Rubrik, utdrag, brödtext och omslagsbildens alt-text", "Adress (slug), omslagsbild och publiceringsdatum"],
            ["Tjänster & priser", "Titel, beskrivning och pris", "Ordning och synlighet"],
            ["SEO-rad", "Titel och beskrivning", "Delningsbild"],
            ["Post i en samling", "Fält av typen text och formaterad text", "Bild, nummer, datum, ja/nej, val, länk, adress, ordning"],
          ],
        },
        {
          type: "p",
          text: "Prisfältet för en tjänst är text, så det kan skrivas olika per språk, till exempel \"från 450 kr\" och \"from SEK 450\".",
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad behöver utvecklaren göra?",
      blocks: [
        {
          type: "p",
          text: "Hämta innehållet med språket som parameter. Utan parameter får sajten standardspråket exakt som tidigare, så en befintlig sajt påverkas inte av att kunden lägger till ett språk.",
        },
        {
          type: "code",
          lang: "ts",
          code: `import { getContent, getPosts } from "sitecms-next";

const content = await getContent({ locale: "en" }); // GET …/content?locale=en
const posts = await getPosts({ locale: "en" });`,
        },
        {
          type: "ul",
          items: [
            "**Reserv på standardspråket.** Saknas en översättning för ett fält lämnas standardspråkets text ut. Svaret markerar det med `fallback: true` per block och `fallbackFields` för inlägg, tjänster, SEO-rader och poster, så att sajten kan visa en markering om du vill.",
            "**Språklistan.** Med parametern får svaret även `locale`, `locales` och `defaultLocale`, som räcker för att bygga en språkväljare.",
            "**Okänt språk** ger HTTP 400 med koden `locale_unknown`.",
            "**Samma parameter** fungerar för innehåll, inlägg och samlingar i alla ramverkspaket och i REST-API:t.",
          ],
        },
        {
          type: "p",
          text: "Adresser som `/en/om-oss`, språkväljaren, `<html lang>` och hreflang-taggar bygger du i kundsajtens kod. Hela referensen står i [flera språk med ?locale=](/docs/flera-sprak-locale-api).",
        },
      ],
    },
    {
      id: "granser",
      heading: "Vilka gränser gäller?",
      blocks: [
        {
          type: "table",
          caption: "Gränser för flera språk",
          head: ["Gräns", "Värde"],
          rows: [
            ["Språk per sajt", `Högst ${LIMITS.locales}, standardspråket inräknat`],
            ["Språkkoder", "BCP-47, till exempel sv, en, en-GB, zh-Hant, es-419 och smj"],
            ["Vem lägger till och tar bort språk", "Ägaren"],
            ["Vem översätter", "Alla som får redigera innehållet, på alla språk"],
            ["Kostnad", "Ingår i alla planer"],
          ],
        },
      ],
    },
    {
      id: "gor-inte",
      heading: "Det här gör det inte",
      blocks: [
        {
          type: "ul",
          items: [
            "**Ingen automatisk översättning.** Någon skriver varje översättning. Det finns ingen inbyggd maskinöversättning.",
            "**Ingen routing på kundsajten.** sitecms lämnar ut innehållet per språk. Adresser per språk, språkväljaren och hreflang är utvecklarens ansvar.",
            "**Etiketterna i valfält översätts inte.** Ett fält av typen val (select) har samma värde på alla språk. Kundsajten kan översätta etiketten själv, eftersom värdet är stabilt.",
            "**Inga olika adresser per språk för inlägg och poster.** Adressen (slug) delas mellan språken.",
            "**Panelen finns bara på svenska och engelska.** Den som översätter till ett tredje språk arbetar i en panel på ett av de två.",
            "**Behörighet per språk finns inte.** Den som får redigera en sida får redigera den på alla språk.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur många språk kan en sajt ha i sitecms?",
      a: `Upp till ${LIMITS.locales} språk per sajt, standardspråket inräknat. Alla ingår i alla planer.`,
    },
    {
      q: "Vad visas om en text inte är översatt?",
      a: "Då lämnar API:t ut standardspråkets text för just det fältet och markerar det som lånat. Resten av sidan visas på det valda språket.",
    },
    {
      q: "Översätts bilder och siffror?",
      a: "Nej. Bilder, nummer, datum, val och ordning delas mellan språken. Det som översätts är texter, formaterad text och alt-texter, och priset för en tjänst eftersom det är text.",
    },
    {
      q: "Fixar sitecms hreflang och språkadresser?",
      a: "Nej. sitecms levererar innehållet per språk. Adresser som /en/, språkväljaren och hreflang-taggarna bygger utvecklaren i sajtens kod, oftast med ramverkets egen routing.",
    },
    {
      q: "Påverkas en befintlig sajt när vi lägger till ett språk?",
      a: "Nej. Utan parametern ?locale= svarar API:t exakt som tidigare. Det nya språket syns först när utvecklaren hämtar och visar det.",
    },
  ],
  related: [
    { href: "/guider/flersprakig-hemsida", label: "Läs mer: flerspråkig hemsida", note: "Guide om adresser, hreflang och översättning." },
    { href: "/docs/flera-sprak-locale-api", label: "Flera språk med ?locale=", note: "API-referensen för utvecklaren." },
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper", note: "Text i samlingar översätts också." },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering", note: "Gäller varje språk för sig." },
    { href: "/for/restaurang", label: "För restauranger och kaféer", note: "Meny på flera språk." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Lägg till engelska på kundens sajt",
    text: `${TRIAL_PHRASE}. Upp till ${LIMITS.locales} språk per sajt i alla planer.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs/flera-sprak-locale-api", label: "Läs API-referensen" },
  },
};

export default page;
