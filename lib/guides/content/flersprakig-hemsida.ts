import type { Guide } from "../types";
import { LIMITS } from "../../site-facts";

const guide: Guide = {
  slug: "flersprakig-hemsida",
  audience: "smaforetag",
  title: "Flerspråkig hemsida: så gör du",
  h1: "Hur gör jag hemsidan flerspråkig, till exempel på svenska och engelska?",
  description:
    "Så gör du en flerspråkig hemsida: egna adresser per språk, hreflang, översatt SEO och språkväljare, och vad ditt CMS måste klara för svenska och engelska.",
  primaryQuery: "flerspråkig hemsida",
  published: "2026-12-01",
  modified: "2026-12-22",
  intro: [
    "Ge varje språk egna adresser, till exempel /en/ för engelska, översätt texterna och SEO-titlarna, lägg till en språkväljare och märk upp sidorna med hreflang så att Google kan visa rätt språkversion. Ditt CMS ska kunna lagra varje text per språk, och någon behöver bygga adresserna, språkväljaren och taggarna.",
    "Guiden går igenom vad en flerspråkig sajt behöver, hur hreflang fungerar enligt Google och hur det görs i WordPress, Wix och i en sajt byggd med ett headless CMS.",
  ],
  summary: [
    "En **egen adress per språk**, till exempel `/en/om-oss`. Google avråder från att skilja språk med URL-parametrar.",
    "**En sida, ett språk.** Blanda inte svenska och engelska på samma sida, och skicka inte besökaren till ett annat språk automatiskt.",
    "**hreflang** berättar för Google vilka sidor som är översättningar av varandra. Varje version ska lista sig själv och alla andra.",
    "Översätt **SEO-titel och beskrivning**, inte bara brödtexten.",
    "Fråga hur många språk som ingår i ditt CMS och vem som bygger adresserna och språkväljaren.",
  ],
  sections: [
    {
      id: "vad-behovs",
      heading: "Vad behöver en flerspråkig hemsida?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Egna adresser per språk.** Google beskriver landsdomäner, underdomäner och undermappar som möjliga, och skriver att URL-parametrar som `?lang=en` inte rekommenderas. För ett litet företag är en undermapp som `/en/` oftast enklast.",
            "**Ett språk per sida.** Google rekommenderar ett språk för innehåll och navigering på varje sida och att undvika översättningar sida vid sida.",
            "**Ingen automatisk omdirigering.** Google avråder från att skicka besökare till ett annat språk utifrån webbläsarens inställning, eftersom det kan hindra både besökare och sökmotorer från att se alla versioner.",
            "**En språkväljare** som syns på varje sida och leder till samma sida på det andra språket, inte till startsidan.",
            "**hreflang-taggar** som kopplar ihop översättningarna.",
            "**Översatt SEO**: titel, beskrivning och gärna delningsbildens text per språk.",
          ],
        },
        {
          type: "p",
          text: "Det låter som mycket, men det mesta görs en gång. Det som återkommer är själva översättningen när du ändrar en text.",
        },
      ],
    },
    {
      id: "hreflang",
      heading: "Hur fungerar hreflang?",
      blocks: [
        {
          type: "p",
          text: "hreflang är en uppmärkning som säger \"den här sidan finns också på engelska, här\". Enligt Google finns tre likvärdiga sätt att ange den: taggar i HTML-koden, HTTP-huvuden eller sitemapen. Varje språkversion måste lista sig själv och alla andra versioner. Pekar två sidor inte på varandra ignoreras taggarna.",
        },
        {
          type: "code",
          lang: "html",
          filename: "i <head> på både /om-oss och /en/om-oss",
          code: `<link rel="alternate" hreflang="sv" href="https://exempel.se/om-oss" />
<link rel="alternate" hreflang="en" href="https://exempel.se/en/om-oss" />
<link rel="alternate" hreflang="x-default" href="https://exempel.se/om-oss" />`,
        },
        {
          type: "ul",
          items: [
            "**Språkkoder** enligt ISO 639-1 (`sv`, `en`, `fi`), eventuellt med region enligt ISO 3166-1 alpha-2 (`en-GB`).",
            "**x-default** anger vilken sida som visas när inget språk matchar besökarens webbläsare.",
            "**Google läser inte språket ur hreflang.** Google skriver att varken hreflang eller HTML-attributet `lang` används för att avgöra vilket språk en sida har; det avgörs av den synliga texten. Taggarna talar bara om vilka sidor som hör ihop.",
          ],
        },
      ],
    },
    {
      id: "olika-system",
      heading: "Hur gör jag i WordPress, Wix eller en egenbyggd sajt?",
      blocks: [
        {
          type: "table",
          caption: "Uppgifterna om WordPress-tillägget Polylang och Wix kommer från deras egna sidor, kontrollerade 1 december 2026.",
          head: ["System", "Hur flera språk läggs till", "Att tänka på"],
          rows: [
            [
              "WordPress",
              "Med ett tillägg, till exempel Polylang, som översätter inlägg, sidor, media, kategorier och egna innehållstyper",
              "Språket väljs via en språkkod i adressen, en egen underdomän eller en egen domän. Maskinöversättning finns i betalversionen.",
            ],
            [
              "Wix",
              "Appen Wix Multilingual, som läggs till när sajten är byggd på huvudspråket",
              "Översättning för hand eller automatiskt, SEO-inställningar per språk och adresser som undermappar, underdomäner eller parametrar.",
            ],
            [
              "Egenbyggd sajt med headless CMS",
              "CMS:et lagrar texterna per språk och sajten hämtar rätt språk",
              "Utvecklaren bygger adresser, språkväljare och hreflang i sajtens kod.",
            ],
          ],
        },
        {
          type: "p",
          text: "Har du en sajt byggd i kod, till exempel i Next.js eller Astro, avgör CMS:et hur översättningen går till för den som skriver, och utvecklaren avgör hur sajten visar språken. Vad det betyder förklaras i [vad är ett headless CMS](/guider/vad-ar-ett-headless-cms).",
        },
      ],
    },
    {
      id: "cms-krav",
      heading: "Vad måste CMS:et klara?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Översättning fält för fält**, med originaltexten bredvid så att den som översätter ser vad som ska stå.",
            "**Reserv på huvudspråket.** Är en text inte översatt än ska sidan inte gå sönder, utan visa originaltexten tills översättningen finns.",
            "**Översatta SEO-fält** per sida och språk.",
            "**Delade fält.** Bilder, priser i siffror och datum ska oftast vara gemensamma, så att du inte måste byta samma bild två gånger.",
            "**Utkast per språk**, så att den engelska versionen kan granskas innan den syns.",
            "**Antal språk i planen.** Flera CMS tar mer betalt för fler språk. Kontrollera innan du lovar en tredje språkversion.",
          ],
        },
        {
          type: "p",
          text: `Ett exempel är sitecms, där en sajt kan ha upp till ${LIMITS.locales} språk i alla planer. Texterna översätts fält för fält med standardspråkets text bredvid, bilder delas mellan språken och saknade översättningar faller tillbaka på standardspråket. Etiketter i valfält översätts inte, och adresser, språkväljare och hreflang bygger utvecklaren. Hur det fungerar i panelen står på [flera språk](/funktioner/flera-sprak), och utvecklarens del i [flera språk med ?locale=](/docs/flera-sprak-locale-api).`,
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "du vill att CMS:et ska sköta adresser, språkväljare och hreflang åt dig, när du behöver inbyggd maskinöversättning eller olika adresser (slug) per språk för inlägg, eller när den som översätter behöver en panel på något annat språk än svenska eller engelska.",
        },
      ],
    },
    {
      id: "misstag",
      heading: "Vilka misstag är vanligast?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Bara startsidan översatt.** Besökaren klickar vidare och hamnar på svenska. Översätt hellre färre sidor helt än alla till hälften.",
            "**Maskinöversättning utan granskning.** Låt någon som kan språket läsa igenom, särskilt priser, villkor och kontaktuppgifter.",
            "**hreflang åt ett håll.** Den svenska sidan pekar på den engelska men inte tvärtom, och Google ignorerar taggarna.",
            "**Flaggor som språkval.** En flagga visar ett land, inte ett språk. Skriv hellre \"English\" och \"Svenska\".",
            "**Glömda texter i koden**, till exempel knappar och felmeddelanden som utvecklaren skrev direkt i sajten.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Behöver jag en egen domän för engelska?",
      a: "Nej. En undermapp som exempel.se/en/ fungerar bra och är oftast enklast för ett litet företag. Google beskriver både landsdomäner, underdomäner och undermappar som möjliga, men avråder från URL-parametrar.",
    },
    {
      q: "Räcker det att använda Google Translate på sajten?",
      a: "Google rekommenderar egna adresser per språkversion. En översättning som bara görs i besökarens webbläsare ger inga sådana adresser, så det finns ingen engelsk sida som kan visas i sökresultaten. Vill du synas på engelska behöver texterna finnas på riktiga sidor.",
    },
    {
      q: "Vad är hreflang?",
      a: "hreflang är en uppmärkning i koden, HTTP-huvudet eller sitemapen som berättar för Google vilka sidor som är översättningar av varandra. Varje version ska lista sig själv och alla andra språkversioner.",
    },
    {
      q: "Ska jag skicka engelskspråkiga besökare till den engelska sidan automatiskt?",
      a: "Nej. Google avråder från automatisk omdirigering efter språk, eftersom besökare och sökmotorer då kan missa versioner. Låt besökaren välja med en tydlig språkväljare.",
    },
    {
      q: "Hur många språk kan ett CMS hantera?",
      a: `Det varierar och styrs ofta av planen. I sitecms ingår upp till ${LIMITS.locales} språk per sajt i alla planer. Fråga alltid vad en extra språkversion kostar innan du bestämmer dig.`,
    },
  ],
  sources: [
    { title: "Google Search Central – Tell Google about localized versions of your page", url: "https://developers.google.com/search/docs/specialty/international/localized-versions" },
    { title: "Google Search Central – Managing multi-regional and multilingual sites", url: "https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites" },
    { title: "WordPress.org – Polylang", url: "https://wordpress.org/plugins/polylang/" },
    { title: "Wix Help Center – Wix Multilingual: An Overview", url: "https://support.wix.com/en/article/wix-multilingual-an-overview" },
  ],
  related: ["andra-text-pa-hemsidan", "headless-cms-for-smaforetag", "vad-ar-ett-headless-cms"],
  seeAlso: [
    { href: "/funktioner/flera-sprak", label: "Flera språk i sitecms" },
    { href: "/for/restaurang", label: "Meny på flera språk för restauranger" },
    { href: "/ordlista", label: "Ordlista" },
  ],
  cta: "kund",
};

export default guide;
