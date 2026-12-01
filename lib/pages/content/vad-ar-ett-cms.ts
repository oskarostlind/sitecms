import { formatKr, PLANS, TRIAL_DAYS } from "../../billing/plans";
import { frameworkList, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "vad-ar-ett-cms",
  title: "Vad är ett CMS? Förklarat enkelt",
  h1: "Vad är ett CMS? Förklarat för dig som äger ett företag",
  description:
    "Vad är ett CMS och behöver du ett? Enkel förklaring med liknelse, skillnaden mot hemsidebyggare, WordPress och headless, vad det kostar och en ordlista.",
  eyebrow: "Grunderna",
  answer:
    "Ett CMS (content management system) är ett verktyg där du ändrar innehållet på en hemsida, som texter, bilder och nyheter, utan att röra sajtens kod. Du loggar in, ändrar och sparar, och sajten uppdateras. Du behöver ett CMS om du själv vill kunna ändra din hemsida efter att den är byggd.",
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "vardagsliknelse",
      heading: "Vad är ett CMS i vardagliga ord?",
      blocks: [
        {
          type: "p",
          text: "Tänk dig ett skyltfönster. Fönstret, hyllorna och belysningen är hemsidans design. Varorna i fönstret är dess innehåll: texterna, bilderna, priserna och öppettiderna. Ett CMS är nyckeln till fönstret. Med den byter du varorna när du vill, utan att behöva bygga om själva fönstret.",
        },
        {
          type: "p",
          text: "Utan ett CMS ligger texterna inbakade i sajtens kod. Då måste en utvecklare gå in och ändra varje gång du vill byta ett pris eller lägga till en nyhet. Med ett CMS flyttas innehållet till en vanlig inloggning där du fyller i fält och trycker spara.",
        },
      ],
    },
    {
      id: "vad-kan-jag-andra",
      heading: "Vad kan jag ändra själv med ett CMS?",
      blocks: [
        {
          type: "p",
          text: "Det beror på hur sajten är uppsatt, men det vanliga är:",
        },
        {
          type: "ul",
          items: [
            "**Texter:** rubriker, beskrivningar och presentationer.",
            "**Bilder:** byta foton och skriva en alt-text som beskriver bilden.",
            "**Priser och tjänster:** lägga till, ändra och ta bort.",
            "**Öppettider och kontaktuppgifter.**",
            "**Nyheter och inlägg:** skriva, publicera och ta bort.",
            "**Sökmotorinställningar:** sidtitel och beskrivning som visas i Google.",
          ],
        },
        {
          type: "p",
          text: "Många CMS har också utkast, så att en ändring kan granskas innan den syns, och en versionshistorik där en tidigare version går att återställa. I sitecms heter det [utkast och publicering](/funktioner/utkast-och-publicering) och [versionshistorik](/funktioner/versionshistorik).",
        },
        {
          type: "p",
          text: "Fyra guider visar hur det går till i praktiken, oavsett system: [ångra en ändring på hemsidan](/guider/angra-andring-pa-hemsidan), [schemalägga inlägg och kampanjer](/guider/schemalagga-inlagg-pa-hemsidan), [låta flera anställda redigera hemsidan](/guider/lata-flera-redigera-hemsidan) och [göra hemsidan flerspråkig](/guider/flersprakig-hemsida).",
        },
        {
          type: "p",
          text: "Det du oftast inte ändrar i ett CMS är sajtens uppbyggnad, till exempel hur sidorna ser ut eller vilka funktioner som finns. Det är medvetet. Det gör att du inte kan ha sönder något när du uppdaterar en text. Hur man gör steg för steg beskrivs i guiden [ändra text på hemsidan](/guider/andra-text-pa-hemsidan).",
        },
      ],
    },
    {
      id: "cms-eller-byggare-eller-wordpress",
      heading: "Vad är skillnaden mellan CMS, hemsidebyggare, WordPress och headless?",
      blocks: [
        {
          type: "p",
          text: "Orden används om varandra, vilket skapar förvirring. Så här skiljer de sig åt.",
        },
        {
          type: "table",
          caption: "Fyra sätt att kunna ändra en hemsida själv",
          head: ["Typ", "Hur det fungerar", "Exempel", "Passar när"],
          rows: [
            [
              "Hemsidebyggare",
              "Du bygger och ändrar hela sajten på ett och samma ställe. Hosting, mallar och redigerare ingår.",
              "Squarespace, Wix",
              "Du vill göra sajten själv utan utvecklare och nöjer dig med mallarnas möjligheter.",
            ],
            [
              "CMS med eget system (som WordPress)",
              "Ett komplett system som både håller innehållet och visar sajten. Körs ofta på ett eget webbhotell, med teman och tillägg.",
              "WordPress",
              "Du vill ha en färdig sajtplattform med många tillägg och är beredd på underhåll.",
            ],
            [
              "Headless CMS",
              "CMS:et håller bara innehållet. Sajten är byggd separat av en utvecklare och hämtar innehållet via ett API.",
              "Sanity, Storyblok, Strapi, Payload, Contentful, sitecms",
              "Sajten är skräddarsydd eller byggd i ett modernt ramverk och ska ändå kunna redigeras av dig.",
            ],
            [
              "Ingen av dem",
              "Texterna ligger i koden och utvecklaren ändrar.",
              "",
              "Sajten ändras nästan aldrig.",
            ],
          ],
        },
        {
          type: "p",
          text: "Squarespace uppger på sin prissida att hosting, mallar och en dra-och-släpp-redigerare ingår i alla planer, vilket är det som gör en hemsidebyggare enkel att komma igång med. WordPress är fri programvara under licensen GPL, och körs på ett webbhotell du själv väljer. Läs mer om skillnaden i guiden [CMS eller hemsidebyggare](/guider/cms-eller-hemsidebyggare).",
        },
        {
          type: "p",
          text: "Ett headless CMS är samma sak som ett vanligt CMS för dig som redaktör, men sajten är byggd på ett annat sätt. Det förklaras utan teknikord i [vad är ett headless CMS](/guider/vad-ar-ett-headless-cms).",
        },
      ],
    },
    {
      id: "behover-jag-ett-cms",
      heading: "Behöver jag ett CMS?",
      blocks: [
        { type: "p", text: "Svara ja eller nej på de här frågorna:" },
        {
          type: "ol",
          items: [
            "Ändrar du något på sajten oftare än några gånger om året, till exempel priser, öppettider eller nyheter?",
            "Skulle du vilja kunna göra ändringen själv, samma dag, utan att mejla någon?",
            "Är det fler än du som ska kunna uppdatera sajten?",
            "Betalar du i dag för små ändringar som borde ta fem minuter?",
          ],
        },
        {
          type: "p",
          text: "Svarar du ja på två eller fler behöver du troligen ett CMS. Svarar du ja på den fjärde, läs [vad en textändring brukar kosta](/guider/vad-kostar-en-textandring).",
        },
      ],
    },
    {
      id: "nar-behover-jag-inte",
      heading: "När behöver jag inte ett CMS?",
      blocks: [
        {
          type: "ul",
          items: [
            "Sajten är en enda sida som i princip aldrig ändras, till exempel en kontaktsida för ett företag med fasta uppgifter.",
            "Du är själv utvecklare och är van vid att ändra i koden.",
            "Du använder redan en hemsidebyggare där du redigerar direkt. Då har du i praktiken ett CMS inbyggt.",
            "Du är i ett tidigt skede och sajten kommer att byggas om om några månader.",
          ],
        },
        {
          type: "p",
          text: "Att slippa ett CMS är inte fel. Det sparar pengar när behovet är litet. Problemet kommer först när ändringarna blir fler än du vill betala för.",
        },
      ],
    },
    {
      id: "vad-kostar-ett-cms",
      heading: "Vad kostar ett CMS?",
      blocks: [
        {
          type: "p",
          text: "Det finns fyra vanliga prismodeller, och de går att kombinera:",
        },
        {
          type: "ul",
          items: [
            "**Gratis programvara, du betalar drift.** Du hyr ett webbhotell och lägger tid på uppdateringar. Så fungerar bland annat WordPress.",
            "**Abonnemang per användare.** Du betalar per person som får logga in. Vanligt för flera headless-tjänster.",
            "**Abonnemang per sajt eller projekt.** Ett pris för att ha en sajt uppkopplad, oavsett hur många som redigerar.",
            "**Användningsbaserat.** Priset beror på trafik, antal anrop eller lagrad data.",
          ],
        },
        {
          type: "p",
          text: `Hos sitecms är priset per konto och räknas efter antal sajter: ${planSummary()}. Ingen moms tillkommer, och ${TRIAL_PHRASE} under provperioden. Alla funktioner ingår i alla planer. Mer finns på [prissidan](/priser), och i guiden [vad kostar ett CMS för en företagssajt](/guider/vad-kostar-ett-cms-for-en-foretagssajt).`,
        },
      ],
    },
    {
      id: "sa-hanger-det-ihop",
      heading: "Hur hänger utvecklaren, CMS:et och sajten ihop?",
      blocks: [
        {
          type: "p",
          text: `Om din sajt är byggd av en utvecklare i ett modernt ramverk som Next.js, Astro, Nuxt eller SvelteKit, är arbetsfördelningen ofta den här: utvecklaren bygger sajten och kopplar den till ett CMS en gång. Efter det sköter du innehållet själv. sitecms har ett paket för ${frameworkList()}, och kopplingen görs med ett kommando och tar ungefär tio minuter.`,
        },
        {
          type: "p",
          text: "Du ändrar i panelen och sparar, eller publicerar om sajten använder utkast. Panelen berättar för sajten att något har ändrats, och sajten hämtar det nya innehållet inom några sekunder. Ingen ny version av sajten behöver byggas, utom på helt statiska sajter som byggs om automatiskt.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad står CMS för?",
      a: "CMS står för content management system, på svenska innehållshanteringssystem. Det är ett verktyg för att ändra innehållet på en hemsida utan att kunna programmera.",
    },
    {
      q: "Är en hemsida och ett CMS samma sak?",
      a: "Nej. Hemsidan är det besökarna ser. CMS:et är verktyget du loggar in i för att ändra det de ser. Vissa system, som WordPress, gör båda delarna, medan andra, så kallade headless CMS, bara hanterar innehållet.",
    },
    {
      q: "Måste jag kunna koda för att använda ett CMS?",
      a: "Nej. Att redigera innehåll i ett CMS är som att fylla i ett formulär. Det är utvecklaren som sätter upp kopplingen en gång. Mer i guiden [måste jag kunna koda för att ändra min hemsida](/guider/maste-jag-kunna-koda-for-att-andra-min-hemsida).",
    },
    {
      q: "Är WordPress ett CMS?",
      a: "Ja, och det är det mest kända. Det är ett komplett system som både hanterar innehållet och visar sajten. Programvaran är gratis, men du betalar för webbhotell och sköter uppdateringar.",
    },
    {
      q: "Kan jag byta CMS senare?",
      a: "Ja, men det är sällan helt enkelt. Texter och bilder går att flytta, men sajtens koppling till det gamla systemet måste byggas om. Fråga därför din utvecklare vad ett byte skulle innebära innan du väljer.",
    },
    {
      q: "Vad är ett headless CMS?",
      a: "Ett headless CMS lagrar innehållet men visar inte själva sajten. Sajten hämtar innehållet via ett API och visar det i sin egen design. För dig som redaktör ser det ut som vilket CMS som helst.",
    },
    {
      q: "Vad är det billigaste sättet att kunna ändra hemsidan själv?",
      a: "Det beror på hur sajten är byggd. En hemsidebyggare har ofta lägst instegströskel, medan en skräddarsydd sajt behöver ett CMS som utvecklaren kopplar in. Jämför totalkostnaden, inklusive utvecklarens tid, och inte bara månadsavgiften.",
    },
  ],
  sources: [
    { title: "Squarespace – Pricing", url: "https://www.squarespace.com/pricing" },
    { title: "WordPress – License", url: "https://wordpress.org/about/license/" },
    { title: "WordPress – Requirements", url: "https://wordpress.org/about/requirements/" },
  ],
  related: [
    { href: "/ordlista", label: "Ordlista", note: "Korta definitioner av CMS-orden." },
    { href: "/for-foretag", label: "sitecms för företag", note: "Hur du ändrar din hemsida själv med sitecms." },
    { href: "/for-utvecklare", label: "sitecms för utvecklare", note: "Koppla en sajt på ungefär tio minuter." },
    { href: "/funktioner", label: "Funktioner i sitecms", note: "Utkast, historik, språk och roller." },
    { href: "/basta-cms-for-smaforetag", label: "Bästa CMS för småföretag", note: "Ärlig översikt över vägarna." },
    { href: "/for", label: "sitecms för olika branscher", note: "Bygg, hantverk, redovisning, frisör och restaurang." },
  ],
  cta: {
    title: "Har en utvecklare byggt din sajt?",
    text: `Då kan sitecms ge dig en enkel panel för texter, bilder, nyheter och priser. ${TRIAL_PHRASE}, och priserna börjar på ${formatKr(PLANS[0].monthly)} i månaden.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
