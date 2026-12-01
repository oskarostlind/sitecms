import { TRIAL_DAYS } from "../../billing/plans";
import { LIMITS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/versionshistorik",
  title: "Versionshistorik i sitecms",
  h1: "Hur fungerar versionshistoriken i sitecms?",
  description: `sitecms sparar varje publicering som en version. Jämför fält för fält och återställ med ett klick. De ${LIMITS.revisionCount} senaste och allt från ${LIMITS.revisionDays} dagar sparas.`,
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Varje gång en sida, ett inlägg, tjänstelistan, en SEO-rad eller en post publiceras sparar sitecms en version. Under Historik ser du vem som ändrade och när, jämför versionen fält för fält med det som är publicerat nu och klickar på Återställ den här versionen. De ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna sparas.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "steg-for-steg",
      heading: "Hur återställer jag en tidigare version?",
      blocks: [
        {
          type: "ol",
          items: [
            "Öppna sidan, inlägget, posten, SEO-raden eller **Tjänster & priser**.",
            "Klicka på **Historik** i sidhuvudet. Du får en lista med alla sparade versioner, nyast först. Den översta är märkt **Nu** och är den som syns på sajten.",
            "Klicka på en version. Till höger visas varje fält som skiljer sig, med **Publicerat nu** och **Den här versionen** bredvid varandra.",
            "Klicka på **Återställ den här versionen** och bekräfta.",
          ],
        },
        {
          type: "p",
          text: "Vad som händer sedan beror på sajtens läge. Med [utkastläge](/funktioner/utkast-och-publicering) blir den återställda versionen ett utkast som du granskar och publicerar, och ett befintligt utkast ersätts. Utan utkastläge publiceras versionen direkt och syns på sajten inom några sekunder. I båda fallen sparas återställningen som en ny version, så att den också går att ångra.",
        },
      ],
    },
    {
      id: "vad-sparas",
      heading: "Vad sparas i historiken?",
      blocks: [
        {
          type: "table",
          caption: "Historik per sorts innehåll",
          head: ["Innehåll", "En version innehåller"],
          rows: [
            ["Sida", "Alla fält på sidan: texter, formaterad text, bilder och alt-texter"],
            ["Inlägg", "Rubrik, adress (slug), utdrag, brödtext, omslagsbild och om det är publicerat"],
            ["Tjänster & priser", "Hela listan: varje tjänst med titel, beskrivning, pris, ordning och synlighet"],
            ["SEO-rad", "Titel, beskrivning och delningsbild för en sida"],
            ["Post i en samling", "Alla fält i posten och dess adress (slug)"],
            ["Översättning", "Samma innehåll på det språket, med en egen historik per språk"],
          ],
        },
        {
          type: "p",
          text: "Varje version har en typ som visas i listan: **Publicerad**, **Sparad direkt** (en sparning utan utkastläge), **Schemalagd publicering**, **Återställd** och **Ursprunglig version**. Den ursprungliga versionen är innehållet som det såg ut innan någon ändrade det första gången efter release 1.0, så att läget före den första ändringen alltid går att få tillbaka.",
        },
      ],
    },
    {
      id: "hur-lange",
      heading: "Hur länge sparas versionerna?",
      blocks: [
        {
          type: "p",
          text: `För varje sida, inlägg, tjänstelista, SEO-rad, post och språk sparas de ${LIMITS.revisionCount} senaste versionerna och dessutom alla versioner som är yngre än ${LIMITS.revisionDays} dagar. Äldre versioner utöver det rensas en gång per dygn. En sida som ändras sällan har alltså sina ${LIMITS.revisionCount} senaste versioner kvar hur gamla de än är, och en sida som ändras ofta har allt från de senaste ${LIMITS.revisionDays} dagarna.`,
        },
        {
          type: "table",
          caption: "Gränser",
          head: ["Gräns", "Värde"],
          rows: [
            ["Versioner som alltid sparas", `De ${LIMITS.revisionCount} senaste per innehåll och språk`],
            ["Dessutom sparas", `Alla versioner från de senaste ${LIMITS.revisionDays} dagarna`],
            ["Sparade utkast", "Blir ingen version förrän de publiceras"],
            ["Kostnad", "Ingår i alla planer"],
          ],
        },
      ],
    },
    {
      id: "aktivitet",
      heading: "Vad är skillnaden mot aktivitetsloggen och Ångra?",
      blocks: [
        {
          type: "p",
          text: "Historiken visar versioner av ett visst innehåll. **Aktivitet** i menyn är en logg över hela sajten: vem som sparade, publicerade, schemalade, laddade upp eller bjöd in vem, och när. Vid många rader i loggen finns knappen **Ångra**, som återställer innehållet till hur det såg ut före just den ändringen. Ångra skriver alltid direkt till sajten, även med utkastläge.",
        },
        {
          type: "p",
          text: "Medlemmar med en [egen roll](/funktioner/roller-och-behorigheter) ser bara loggrader för det de själva får redigera.",
        },
      ],
    },
    {
      id: "vem",
      heading: "Vem får se och återställa versioner?",
      blocks: [
        {
          type: "p",
          text: "Alla som får redigera ett innehåll kan öppna dess historik och jämföra versioner. För att återställa krävs behörigheten **Återställa versioner**. Ägare och redaktörer har den. En egen roll utan den ser historiken men inte knappen. På en sajt utan utkastläge krävs även behörigheten Publicera, eftersom återställningen då går ut på sajten direkt.",
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad behöver utvecklaren göra?",
      blocks: [
        {
          type: "p",
          text: "Ingenting. Historiken finns i panelen och kräver ingen kod på kundsajten. En återställning som publiceras skickar samma signal till sajten som en vanlig publicering, så sajten hämtar det nya innehållet utan ny deploy. Se [revalidera innehåll utan deploy](/docs/revalidera-innehall-utan-deploy).",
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
            `**Ingen obegränsad historik.** Versioner som är både äldre än ${LIMITS.revisionDays} dagar och utanför de ${LIMITS.revisionCount} senaste rensas bort.`,
            "**Ingen historik för mediabiblioteket.** En bild som tas bort från biblioteket går inte att återställa därifrån. Bildfältets värde i en sida eller post finns däremot i versionerna.",
            "**Borttaget innehåll återställs inte från historiken.** Ett borttaget inlägg kan återställas med Ångra i aktivitetsloggen. En borttagen post i en samling kan inte återställas.",
            "**Strukturen versioneras inte.** Sidor och fält som utvecklaren lägger till eller tar bort i konfigurationen ingår inte i historiken.",
            "**Ingen jämförelse mellan två valfria versioner.** En version jämförs alltid med det som är publicerat nu.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag ångra en ändring på hemsidan i sitecms?",
      a: "Ja. Öppna Historik för sidan, inlägget eller posten, välj versionen före ändringen och klicka på Återställ den här versionen. Med utkastläge blir den ett utkast som du publicerar, annars går den ut direkt.",
    },
    {
      q: "Hur många versioner sparas?",
      a: `De ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna, för varje sida, inlägg, tjänstelista, SEO-rad, post och språk.`,
    },
    {
      q: "Ser jag vem som gjorde en ändring?",
      a: "Ja. Varje version visar när den skapades och e-postadressen till den som sparade eller publicerade. En schemalagd publicering visas med den som schemalade den.",
    },
    {
      q: "Blir ett sparat utkast en version?",
      a: "Nej. En version sparas när något publiceras, schemaläggs och publiceras, återställs eller sparas utan utkastläge. Ett utkast som aldrig publiceras syns inte i historiken.",
    },
    {
      q: "Kostar versionshistoriken extra?",
      a: `Nej. Historiken ingår i alla planer. ${TRIAL_PHRASE}.`,
    },
  ],
  related: [
    { href: "/guider/angra-andring-pa-hemsidan", label: "Läs mer: ångra en ändring på hemsidan", note: "Guide för WordPress, Wix och sitecms." },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering", note: "Granska innan det syns." },
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering", note: "Publicera vid vald tid." },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter", note: "Vem som får återställa." },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och versionshistorik för utvecklaren", note: "Vad en återställning betyder för kundsajten." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Ändra utan att vara rädd för att göra fel",
    text: `${TRIAL_PHRASE}. Varje publicering går att återställa.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/funktioner", label: "Alla funktioner" },
  },
};

export default page;
