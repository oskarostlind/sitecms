import { TRIAL_DAYS } from "../../billing/plans";
import { LIMITS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/utkast-och-publicering",
  title: "Utkast och publicering i sitecms",
  h1: "Hur fungerar utkast och publicering i sitecms?",
  description:
    "Med utkastläge sparas ändringar som utkast och syns på sajten först när någon klickar på Publicera. Så fungerar det i panelen, för utvecklaren och gränserna.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer:
    "När sajten har utkastläge sparas varje ändring som ett utkast som bara syns i panelen och i förhandsgranskningen. Sajten ändras först när någon klickar på Publicera eller när en schemalagd tid inträffar. Utkastläget slås på per sajt under Inställningar: nya sajter har det på, sajter skapade före release 1.0 har det av.",
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "tva-lagen",
      heading: "Vad är skillnaden mellan utkastläge och direktläge?",
      blocks: [
        {
          type: "p",
          text: "En sajt i sitecms är alltid i ett av två lägen. Läget gäller hela sajten och alla som redigerar den, och bara ägaren kan byta.",
        },
        {
          type: "table",
          caption: "De två lägena jämförda",
          head: ["", "Utkastläge på", "Utkastläge av (direktläge)"],
          rows: [
            ["Vad Spara gör", "Sparar ett utkast. Sajten ändras inte.", "Skriver ändringen till sajten direkt."],
            ["När besökarna ser ändringen", "När någon klickar på Publicera, eller vid en schemalagd tid", "Inom sekunder efter att du sparat"],
            ["Schemalagd publicering", "Ja", "Nej"],
            ["Begär publicering (roller utan publiceringsrätt)", "Ja", "Nej. En sådan roll kan inte spara alls."],
            ["Versionshistorik", "En version per publicering", "En version per sparning"],
            ["Standard för", "Sajter skapade från och med release 1.0", "Sajter skapade före release 1.0"],
          ],
        },
        {
          type: "p",
          text: "Utkastläget passar när flera personer redigerar, när en text ska granskas innan den syns eller när en ändring ska gå ut vid en viss tid. Direktläget passar en ensam företagare som rättar ett telefonnummer och vill att det syns direkt.",
        },
      ],
    },
    {
      id: "sla-pa",
      heading: "Hur slår jag på utkastläget?",
      blocks: [
        {
          type: "ol",
          items: [
            "Logga in som ägare och öppna sajten.",
            "Gå till **Inställningar** i menyn och rulla till kortet **Utkastläge**.",
            "Kryssa i **Spara som utkast och publicera separat**.",
            "Klicka på **Spara utkastläge**. Panelen bekräftar med \"Utkastläget är på. Spara skriver nu utkast.\"",
          ],
        },
        {
          type: "p",
          text: "Slår du av utkastläget medan det finns opublicerade utkast frågar panelen vad som ska hända med dem: **Publicera alla och slå av** eller **Förkasta alla och slå av**. Schemalagda publiceringar tas också bort. Går någon publicering inte igenom förblir utkastläget på, så att inget försvinner.",
        },
      ],
    },
    {
      id: "steg-for-steg",
      heading: "Hur publicerar jag en ändring steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "Öppna det du vill ändra, till exempel en sida under **Sidor**, ett inlägg under **Inlägg** eller en post i en samling.",
            "Ändra fälten och klicka på **Spara**. Panelen visar \"Utkast sparat\" och sparraden får märket **Utkast sparat** med tiden.",
            "Vill du se resultatet först: klicka på **Förhandsgranska** i sidredigeraren. Den riktiga sajten visas bredvid fälten med utkastet ovanpå det publicerade innehållet.",
            "Klicka på **Publicera** i sparraden. Ändringen skrivs till sajten, sparas som en version i historiken och sajten får en signal om att hämta det nya innehållet.",
            "Ångrar du dig innan du publicerar: klicka på **Förkasta**. Utkastet försvinner och det som syns på sajten påverkas inte.",
          ],
        },
        {
          type: "p",
          text: "Sparraden har också **Schemalägg** för att publicera vid en vald tid, se [schemalagd publicering](/funktioner/schemalagd-publicering), och **Historik** för tidigare versioner, se [versionshistorik](/funktioner/versionshistorik). Har du osparade ändringar i formuläret står det \"Spara först för att kunna publicera\".",
        },
        {
          type: "h3",
          text: "Var ser jag vad som inte är publicerat?",
        },
        {
          type: "p",
          text: "Sidlistan, inläggslistan och samlingarnas listor visar märket **Utkast** eller **Schemalagd** med datum och tid vid allt som har opublicerade ändringar. Översikten för sajten har kortet **Opublicerade ändringar** med allt på ett ställe, och kortet **Väntar på publicering** när någon har bett om att få ett utkast publicerat.",
        },
      ],
    },
    {
      id: "vad-galler",
      heading: "Vad kan sparas som utkast?",
      blocks: [
        {
          type: "table",
          caption: "Så fungerar utkast för varje sorts innehåll",
          head: ["Innehåll", "Ett utkast gäller", "Kan förhandsgranskas på sajten"],
          rows: [
            ["Sida", "Alla fält på sidan tillsammans", "Ja"],
            ["Inlägg", "Inlägget (rubrik, utdrag, brödtext, omslagsbild)", "Nej"],
            ["Tjänster och priser", "Hela listan med tjänster", "Ja, på sidor som visar dem"],
            ["SEO-rad", "Titel, beskrivning och delningsbild för en sida", "Ja, i sidans metadata"],
            ["Post i en samling", "Posten", "Nej"],
            ["Översättning", "Samma enhet på det valda språket", "Sidor ja, övrigt nej"],
          ],
        },
        {
          type: "p",
          text: "Det finns ett utkast per sida, inlägg, SEO-rad, post och språk. Sparar du igen uppdateras samma utkast. Sparar du så att utkastet blir identiskt med det publicerade tas utkastet bort, i stället för att ett tomt utkast ligger kvar.",
        },
      ],
    },
    {
      id: "flera-redigerar",
      heading: "Vad händer om två personer publicerar samtidigt?",
      blocks: [
        {
          type: "p",
          text: "Varje utkast minns vilken version det utgick från. Har någon annan publicerat en ny version sedan dess visar panelen dialogen **Någon annan har publicerat ändringar** med två val: **Visa skillnad**, som listar fält för fält vad som skiljer det publicerade från ditt utkast, och **Publicera ändå**, som ersätter den andras version med ditt utkast. Ingenting skrivs över utan att du har sett varningen.",
        },
        {
          type: "p",
          text: `En medlem med en [egen roll](/funktioner/roller-och-behorigheter) som saknar behörigheten Publicera ser inte knappen Publicera. Hen ser **Begär publicering** i stället, och de som får publicera ser utkastet under Väntar på publicering och får ett mejl. Sajten kan ha upp till ${LIMITS.roles} egna roller.`,
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad behöver utvecklaren göra?",
      blocks: [
        {
          type: "p",
          text: "Ingenting för att utkasten ska fungera. API:t lämnar bara ut det publicerade innehållet, så kundsajten visar aldrig ett utkast av misstag. Signalen som får sajten att hämta nytt innehåll (revalidate-webhooken, eller deploy hooken på en statisk sajt) skickas när något publiceras, inte när ett utkast sparas.",
        },
        {
          type: "p",
          text: "För att kunden ska kunna förhandsgranska utkast på den riktiga sajten behöver sajten förhandsgranskningens route, som `init`-kommandot i varje ramverkspaket skapar. Hur det fungerar och vad som gäller för statiska byggen står i [utkast och förhandsgranskning](/docs/utkast-och-forhandsgranskning) och [live-förhandsgranskning i Next.js](/docs/live-forhandsgranskning-nextjs).",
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
            "**Inga parallella utkast.** Det finns ett utkast per sida, inlägg, post och språk, inte flera versioner som olika personer arbetar på samtidigt.",
            "**Inget granskningsflöde med kommentarer.** Begär publicering skickar en signal och ett mejl, men det finns ingen kommentarstråd eller godkännandesteg i flera led.",
            "**Inlägg och poster i samlingar kan inte förhandsgranskas på kundsajten.** Sidor kan, och förhandsgranskningen öppnas från sidredigeraren.",
            "**Allt går inte som utkast.** Att ta bort ett inlägg, en sida, en SEO-rad eller en post, att avpublicera, att sortera poster och att ladda upp bilder till mediabiblioteket sker direkt.",
            "**Strukturen versioneras inte.** Nya sidor och fält kommer från utvecklarens konfiguration och syns direkt i panelen.",
            "**En låst sajt publicerar inget.** En sajt låses när provperioden är slut utan betalning och kontot har fler sajter eller medlemmar än gratisnivån Hobby rymmer. Då kan utkast varken publiceras eller schemaläggas förrän sajten låses upp.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Syns ett sparat utkast på hemsidan?",
      a: "Nej. Ett utkast syns bara i panelen och i förhandsgranskningen för den som redigerar. Besökarna ser det publicerade innehållet tills någon klickar på Publicera eller en schemalagd tid inträffar.",
    },
    {
      q: "Är utkastläget på för min sajt?",
      a: "Sajter som skapats från och med release 1.0 har det på, äldre sajter har det av. Ägaren ser och ändrar läget under Inställningar → Utkastläge. Ser du knappen Publicera i sparraden när du redigerar är det på.",
    },
    {
      q: "Kan jag ångra en publicering?",
      a: "Ja. Varje publicering sparas som en version. Öppna Historik, välj versionen före och klicka på Återställ den här versionen. I utkastläge blir den återställda versionen ett utkast som du publicerar.",
    },
    {
      q: "Kostar utkastläget extra?",
      a: `Nej. Utkast, publicering, schemaläggning och historik ingår i alla planer. Planerna skiljer sig bara i hur många sajter kontot får ha, och de första ${TRIAL_DAYS} dagarna är gratis.`,
    },
    {
      q: "Kan en kollega skriva utan att kunna publicera?",
      a: "Ja. Ägaren skapar en egen roll utan behörigheten Publicera. Kollegan sparar utkast och klickar på Begär publicering, och de som får publicera får ett mejl och ser utkastet på översikten.",
    },
  ],
  related: [
    { href: "/guider/lata-flera-redigera-hemsidan", label: "Läs mer: låta flera anställda redigera hemsidan", note: "Guide om roller och godkännande, oavsett system." },
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering", note: "Publicera ett utkast vid vald tid." },
    { href: "/funktioner/versionshistorik", label: "Versionshistorik", note: "Jämför och återställ tidigare versioner." },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter", note: "Låt någon skriva utan att publicera." },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast i API:t och förhandsgranskningen", note: "För utvecklaren." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Prova utkastläget",
    text: `${TRIAL_PHRASE}. Nya sajter har utkastläget på från början.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/funktioner", label: "Alla funktioner" },
  },
};

export default page;
