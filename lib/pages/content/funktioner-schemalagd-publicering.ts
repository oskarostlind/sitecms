import { TRIAL_DAYS } from "../../billing/plans";
import { RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/schemalagd-publicering",
  title: "Schemalagd publicering i sitecms",
  h1: "Hur schemalägger jag en publicering i sitecms?",
  description:
    "Spara ändringen som utkast, klicka på Schemalägg och välj datum och tid. sitecms publicerar vid vald tid. Steg och gränser.",
  eyebrow: "Funktioner",
  schema: "Article",
  answer:
    "Spara ändringen som ett utkast, klicka på Schemalägg i sparraden och välj datum och klockslag i svensk tid. sitecms publicerar utkastet vid den tiden, inom någon minut, och sajten uppdateras som vid en vanlig publicering. Tiden måste ligga minst två minuter och högst ett år fram. Schemaläggning kräver att sajten har utkastläge.",
  published: RELEASE_DATE,
  modified: "2026-12-28",
  sections: [
    {
      id: "steg-for-steg",
      heading: "Hur schemalägger jag steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "Kontrollera att sajten har utkastläge (Inställningar → Utkastläge). Det har alla sajter som skapats från och med release 1.0. Läs mer om [utkast och publicering](/funktioner/utkast-och-publicering).",
            "Öppna sidan, inlägget, tjänsterna, SEO-raden eller posten och gör ändringen.",
            "Klicka på **Spara**. Sparraden visar **Utkast sparat**.",
            "Klicka på **Schemalägg**. En ruta med **Datum** och **Tid (svensk tid)** öppnas. Förslaget är i morgon klockan 08:00.",
            "Välj tid. Under fälten står till exempel \"Publiceras lördag 20 december 2026 kl. 08:00 (svensk tid). Fram till dess syns ändringen inte på sajten.\"",
            "Klicka på **Schemalägg** i rutan. Sparraden och listorna visar nu märket **Schemalagd 20 dec 08:00**.",
          ],
        },
        {
          type: "p",
          text: "Ett nytt inlägg eller en ny post som aldrig har publicerats kan schemaläggas direkt, utan att först ha ett utkast. Inlägget blir synligt på sajten och får publiceringsdatum när tiden inträffar.",
        },
      ],
    },
    {
      id: "andra",
      heading: "Hur ändrar eller avbryter jag en schemaläggning?",
      blocks: [
        {
          type: "table",
          caption: "Knapparna i sparraden när ett utkast är schemalagt",
          head: ["Knapp", "Vad den gör"],
          rows: [
            ["**Publicera nu**", "Publicerar utkastet direkt och tar bort schemaläggningen."],
            ["**Ändra tid**", "Öppnar rutan igen så att du kan välja ett nytt datum eller klockslag."],
            ["**Avbryt schemaläggning**", "Tar bort tiden. Utkastet ligger kvar opublicerat."],
            ["**Förkasta**", "Tar bort utkastet och schemaläggningen. Sajten påverkas inte."],
          ],
        },
        {
          type: "p",
          text: "Den som får publicera kan fortsätta ändra i ett schemalagt utkast och spara utan att tiden ändras. Det som publiceras är utkastet som det ser ut när tiden inträffar. Sparar någon utan publiceringsrätt i utkastet tas schemaläggningen bort, och någon som får publicera behöver schemalägga eller publicera igen. Återställer du en äldre version från [historiken](/funktioner/versionshistorik) ersätter den utkastet och schemaläggningen tas bort.",
        },
      ],
    },
    {
      id: "nar",
      heading: "När publiceras det exakt?",
      blocks: [
        {
          type: "p",
          text: "Vid vald tid, inom någon minut. En körning på servern startas vid den schemalagda tiden och publicerar utkast vars tid har passerat. Dessutom publiceras förfallna utkast när panelen öppnas för sajten och när sajten hämtar innehåll, inlägg eller poster från API:t, så en publicering blir inte liggande om den schemalagda körningen dröjer.",
        },
        {
          type: "p",
          text: "Behöver något synas på minuten, till exempel ett erbjudande som startar klockan 12:00 exakt, schemalägg det några minuter tidigare eller klicka på Publicera nu själv.",
        },
        {
          type: "table",
          caption: "Gränser för schemaläggning",
          head: ["Gräns", "Värde"],
          rows: [
            ["Tidigast", "Två minuter fram i tiden"],
            ["Senast", "Ett år fram i tiden"],
            ["Tidszon i panelen", "Svensk tid (sommartid och vintertid hanteras)"],
            ["Schemaläggningar per utkast", "En"],
            ["Fördröjning", "Inom någon minut efter vald tid"],
          ],
        },
      ],
    },
    {
      id: "vem",
      heading: "Vem får schemalägga?",
      blocks: [
        {
          type: "p",
          text: "Ägare och redaktörer. En medlem med en [egen roll](/funktioner/roller-och-behorigheter) behöver behörigheten **Publicera**. Utan den visas varken Publicera eller Schemalägg, bara **Begär publicering**.",
        },
        {
          type: "p",
          text: "En schemaläggning publiceras även om personen som gjorde den har loggat ut eller tagits bort från sajten. Undantaget är en låst sajt: har provperioden gått ut utan betalning, och kontot har fler sajter eller medlemmar än gratisnivån Hobby rymmer, ligger utkastet kvar med märket \"väntar – sajten är låst\" och publiceras när sajten låses upp.",
        },
        {
          type: "p",
          text: "Kan utkastet inte publiceras när tiden har kommit, till exempel för att ett obligatoriskt fält i en post är tomt, tas schemaläggningen bort och utkastet ligger kvar opublicerat. Rätta utkastet och schemalägg eller publicera igen.",
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad behöver utvecklaren göra?",
      blocks: [
        {
          type: "p",
          text: "Ingenting utöver den vanliga kopplingen. En schemalagd publicering är en vanlig publicering: sitecms skickar samma signal till sajtens revalidate-route, eller anropar deploy hooken om sajten är statiskt byggd. Hur signalen tas emot står i [revalidera innehåll utan deploy](/docs/revalidera-innehall-utan-deploy).",
        },
        {
          type: "p",
          text: "En statisk sajt som byggs om via deploy hook visar ändringen först när bygget är klart, så där kommer byggtiden ovanpå fördröjningen.",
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
            "**Ingen schemaläggning utan utkastläge.** I direktläge går varje sparning ut direkt, och knappen Schemalägg finns inte.",
            "**Ingen sekundexakt publicering.** Räkna med upp till någon minut efter vald tid.",
            "**Ingen schemalagd avpublicering.** Ett erbjudande som ska bort vid en viss tid tar du bort eller avpublicerar själv, eller så schemalägger du en ny version av sidan utan erbjudandet.",
            "**Ingen kalendervy.** Schemalagda utkast syns som märken i listorna och på översikten under Opublicerade ändringar.",
            "**Ingen schemaläggning av borttagningar, sortering eller nya sidor och fält.** De sker direkt.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag schemalägga ett inlägg i sitecms?",
      a: "Ja. Skriv inlägget, klicka på Spara och sedan på Schemalägg. Inlägget blir synligt och får sitt publiceringsdatum när tiden inträffar, inom någon minut.",
    },
    {
      q: "Vilken tidszon gäller?",
      a: "Panelen visar och tar emot tider i svensk tid, och sommartid och vintertid räknas om automatiskt. Det spelar ingen roll var den som schemalägger befinner sig.",
    },
    {
      q: "Publiceras det om ingen är inloggad?",
      a: "Ja. Publiceringen görs av servern, inte av din webbläsare. Du kan stänga datorn efter att du har schemalagt.",
    },
    {
      q: "Hur långt fram kan jag schemalägga?",
      a: "Högst ett år fram och tidigast två minuter fram. Vill du publicera nu klickar du på Publicera i stället.",
    },
    {
      q: "Kostar schemaläggning extra?",
      a: `Nej. Schemalagd publicering ingår i alla planer, liksom utkast och versionshistorik. ${TRIAL_PHRASE}.`,
    },
  ],
  related: [
    { href: "/guider/schemalagga-inlagg-pa-hemsidan", label: "Läs mer: schemalägga inlägg och kampanjer", note: "Guide med kampanjplanering, oavsett system." },
    { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering", note: "Grunden för schemaläggning." },
    { href: "/funktioner/versionshistorik", label: "Versionshistorik", note: "Se och återställ det som publicerades." },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter", note: "Vem som får publicera." },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och schemaläggning för utvecklaren", note: "När jobbet körs och vad API:t lämnar ut." },
    { href: "/docs/revalidera-innehall-utan-deploy", label: "Revalidera innehåll utan deploy", note: "För utvecklaren." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Planera nästa kampanj i förväg",
    text: `${TRIAL_PHRASE}. Schemaläggning ingår i alla planer.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/funktioner", label: "Alla funktioner" },
  },
};

export default page;
