import { TRIAL_DAYS } from "../../billing/plans";
import { LIMITS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/roller-och-behorigheter",
  title: "Roller och behörigheter i sitecms",
  h1: "Hur fungerar roller och behörigheter i sitecms?",
  description: `sitecms har rollerna ägare och redaktör, och ägaren kan skapa upp till ${LIMITS.roles} egna roller av ${LIMITS.permissions} behörigheter, till exempel en skribent som inte får publicera.`,
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Varje medlem på en sajt är ägare, redaktör eller har en egen roll. Ägaren har allt, redaktören allt innehåll men inga inställningar. Under Roller kan ägaren skapa upp till ${LIMITS.roles} egna roller per sajt genom att kryssa i bland ${LIMITS.permissions} behörigheter, till exempel en skribent som bara får skriva inlägg och spara utkast men inte publicera.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "fasta-roller",
      heading: "Vilka roller finns från början?",
      blocks: [
        {
          type: "table",
          caption: "De två fasta rollerna",
          head: ["Roll", "Får göra"],
          rows: [
            ["**Ägare**", "Allt: innehåll, publicering, medlemmar, roller, inställningar, integration och API-nycklar, sidor och fält, abonnemang"],
            ["**Redaktör**", `Allt innehåll och alla ${LIMITS.permissions} behörigheter, alltså även publicering, förfrågningar och trafik, men inga ägarsaker`],
          ],
        },
        {
          type: "p",
          text: "Redaktörer och medlemmar med egna roller kostar inget extra, och antalet är obegränsat. En typisk uppdelning är att utvecklaren eller byrån är ägare och kunden redaktör, men kunden kan lika gärna vara ägare och bjuda in utvecklaren.",
        },
      ],
    },
    {
      id: "behorigheter",
      heading: "Vilka behörigheter kan en egen roll få?",
      blocks: [
        {
          type: "table",
          caption: `De ${LIMITS.permissions} behörigheterna, med panelens namn`,
          head: ["Behörighet", "Betyder"],
          rows: [
            ["Redigera sidor", "Ändra texter och bilder på alla sidor eller bara valda sidor"],
            ["Redigera inlägg", "Skriva, ändra och ta bort inlägg"],
            ["Redigera tjänster & priser", "Lägga till, ändra, sortera och ta bort tjänster"],
            ["Redigera SEO", "Titel, beskrivning och delningsbild per sida"],
            ["Hantera mediabiblioteket", "Se hela biblioteket och ta bort filer (bilder kan alltid laddas upp i de fält rollen får redigera)"],
            ["Redigera samlingar", "Poster i alla samlingar eller bara valda, till exempel bara Medarbetare"],
            ["Publicera", "Göra ändringar synliga på sajten och schemalägga"],
            ["Återställa versioner", "Återställa en tidigare version från historiken"],
            ["Läsa förfrågningar", "Se offertförfrågningar från sajtens formulär"],
            ["Hantera förfrågningar", "Markera och radera förfrågningar (kräver Läsa förfrågningar)"],
            ["Se trafik", "Se besöksstatistiken"],
          ],
        },
        {
          type: "p",
          text: "Inställningar, medlemmar och inbjudningar, roller, integration och API-nycklar, sidornas och fältens struktur och abonnemanget går aldrig att dela ut via en egen roll. De är alltid ägarens.",
        },
      ],
    },
    {
      id: "skapa",
      heading: "Hur skapar jag en egen roll steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "Logga in som ägare och klicka på **Roller** i menyn.",
            "Klicka på **Ny roll**.",
            "Skriv **Rollens namn**, till exempel \"Skribent\" eller \"Säljare\", och en valfri **Beskrivning**. Namnet syns i medlemslistan och i inbjudningsmejlet.",
            "Kryssa i behörigheterna under **Behörigheter**. För sidor och samlingar väljer du alla eller bara vissa.",
            "Klicka på **Skapa rollen**.",
            "Gå till **Medlemmar**, skriv e-postadressen under **Bjud in**, välj rollen i listan och klicka på **Skicka inbjudan**. En befintlig medlems roll byter du i medlemslistan.",
          ],
        },
        {
          type: "p",
          text: "Allt som inte är ikryssat är stängt, både i menyn och om någon försöker gå direkt till en adress i panelen. En roll som används av någon medlem eller inbjudan går inte att ta bort förrän medlemmarna har fått en annan roll.",
        },
      ],
    },
    {
      id: "begar-publicering",
      heading: "Hur fungerar Begär publicering?",
      blocks: [
        {
          type: "p",
          text: "En roll som får redigera men inte publicera sparar sina ändringar som utkast. I sparraden finns då **Begär publicering** i stället för Publicera och Schemalägg.",
        },
        {
          type: "ol",
          items: [
            "Skribenten sparar utkastet och klickar på **Begär publicering**. Sparraden visar **Publicering begärd av** och namnet.",
            "Ägare och redaktörer som får publicera ser utkastet i kortet **Väntar på publicering** på sajtens översikt och får ett mejl. Det går högst ett mejl per utkast och timme, och en användare kan skicka högst 10 begäranden i timmen.",
            "Någon med publiceringsrätt granskar och klickar på **Publicera** eller **Förkasta**. Begäran försvinner då av sig själv.",
            "Har inget hänt kan skribenten klicka på **Påminn om publicering**.",
          ],
        },
        {
          type: "warning",
          title: "Kräver utkastläge",
          text: "Utan [utkastläge](/funktioner/utkast-och-publicering) går varje sparning direkt ut på sajten. En roll utan behörigheten Publicera kan då inte spara något alls, och rollformuläret varnar för det.",
        },
      ],
    },
    {
      id: "exempel",
      heading: "Vilka roller brukar sajter skapa?",
      blocks: [
        {
          type: "table",
          caption: "Exempel på egna roller",
          head: ["Roll", "Behörigheter", "Passar för"],
          rows: [
            ["Skribent", "Redigera inlägg (utan Publicera)", "En medarbetare som skriver nyheter som chefen godkänner"],
            ["Säljare", "Läsa och hantera förfrågningar", "Den som svarar på offertförfrågningar men inte rör sajten"],
            ["Menyansvarig", "Redigera samlingar: bara Meny, och Publicera", "Köket på en restaurang"],
            ["Marknad", "Redigera SEO, Se trafik, Redigera inlägg, Publicera", "En marknadsförare som jobbar med synlighet"],
            ["Praktikant", "Redigera sidor: bara Om oss (utan Publicera)", "Någon som ska kunna föreslå ändringar på en sida"],
          ],
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad behöver utvecklaren göra?",
      blocks: [
        {
          type: "p",
          text: "Ingenting i sajtens kod. Roller och behörigheter finns bara i panelen och påverkar inte vad API:t lämnar ut. Det enda som följer rollen på kundsajten är förhandsgranskningen, som visar utkast bara för de sidor rollen får redigera. Sidornas och samlingarnas nycklar, som ägaren väljer bland i rollformuläret, kommer från `sitecms.config`. Hur rollerna samverkar med utkast och inbjudningar står i [roller och behörigheter i dokumentationen](/docs/roller-och-behorigheter).",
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
            `**Högst ${LIMITS.roles} egna roller per sajt.** Rollerna gäller en sajt i taget, så en byrå med flera kundsajter skapar rollerna på varje sajt.`,
            "**Ingen behörighet per fält eller per språk.** Den som får redigera en sida får redigera alla dess fält på alla språk.",
            "**Ingen behörighet per enskilt inlägg.** Redigera inlägg gäller alla inlägg.",
            "**Inget godkännande i flera led.** Begär publicering går till alla som får publicera, och en av dem räcker.",
            "**Ägarsakerna går inte att dela ut.** Den som ska hantera medlemmar eller inställningar måste vara ägare.",
            "**Ingen företagsinloggning via SAML eller Active Directory.** Varje medlem har ett eget konto i sitecms.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag låta någon skriva inlägg utan att kunna publicera?",
      a: "Ja. Skapa en egen roll med Redigera inlägg men utan Publicera, och se till att sajten har utkastläge. Personen sparar utkast och klickar på Begär publicering, och du får ett mejl.",
    },
    {
      q: "Hur många användare kan en sajt ha?",
      a: `Obegränsat antal medlemmar, och redaktörer kostar inget extra. Det som är begränsat är antalet egna roller: ${LIMITS.roles} per sajt.`,
    },
    {
      q: "Vad är skillnaden mellan ägare och redaktör?",
      a: "Redaktören får allt som har med innehåll att göra, även publicering och förfrågningar. Ägaren får dessutom inställningar, medlemmar, roller, integration, sidornas struktur och abonnemanget.",
    },
    {
      q: "Kan en roll bara få redigera vissa sidor?",
      a: "Ja. Behörigheterna Redigera sidor och Redigera samlingar gäller antingen alla eller de sidor och samlingar ägaren väljer. Menyn och sidlistan visar bara det rollen får redigera.",
    },
    {
      q: "Kostar egna roller extra?",
      a: `Nej. Roller och behörigheter ingår i alla planer, och medlemmar kostar inget extra. ${TRIAL_PHRASE}.`,
    },
  ],
  related: [
    { href: "/guider/lata-flera-redigera-hemsidan", label: "Läs mer: låta flera anställda redigera hemsidan", note: "Guide om roller och godkännande, oavsett system." },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering", note: "Grunden för Begär publicering." },
    { href: "/for-byraer", label: "sitecms för byråer", note: "Roller för kund och byrå." },
    { href: "/docs/roller-och-behorigheter", label: "Roller och behörigheter i dokumentationen" },
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper", note: "Ge åtkomst till en samling." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Bjud in hela teamet",
    text: `${TRIAL_PHRASE}. Obegränsat antal medlemmar och upp till ${LIMITS.roles} egna roller per sajt.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/funktioner", label: "Alla funktioner" },
  },
};

export default page;
