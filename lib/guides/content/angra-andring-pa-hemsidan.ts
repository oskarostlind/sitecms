import type { Guide } from "../types";
import { LIMITS } from "../../site-facts";

const guide: Guide = {
  slug: "angra-andring-pa-hemsidan",
  audience: "smaforetag",
  title: "Ångra en ändring på hemsidan",
  h1: "Hur ångrar jag en ändring på hemsidan och får tillbaka en tidigare version?",
  description:
    "Så ångrar du en ändring på hemsidan: hitta versionshistoriken, jämför och återställ i WordPress, Wix eller sitecms, och se vad som inte går att ångra.",
  primaryQuery: "ångra ändring hemsida",
  published: "2026-12-01",
  modified: "2026-12-01",
  intro: [
    "Öppna versionshistoriken för sidan eller inlägget, jämför den gamla versionen med den som syns nu och välj återställ. WordPress, Wix och sitecms sparar tidigare versioner, men de skiljer sig i vad som sparas, hur länge och om du återställer en enskild sida eller hela sajten. Kontrollera det innan du klickar.",
    "Guiden visar var historiken finns, hur du återställer utan att förlora något annat och vad som inte går att få tillbaka.",
  ],
  summary: [
    "Leta efter **Historik**, **Revisioner** eller **Site History** i ditt system.",
    "**Jämför** innan du återställer, så att du inte tar bort något du ville behålla.",
    "Se upp med system som återställer **hela sajten**. Då försvinner också andra ändringar som gjorts efteråt.",
    "Borttagna bilder och borttaget innehåll finns ofta **inte** i historiken.",
    "Hittar du ingen historik: kontakta den som byggde sajten. En kodad sajt kan ofta återställas via versionshanteringen i koden.",
  ],
  sections: [
    {
      id: "var-finns-historiken",
      heading: "Var hittar jag tidigare versioner?",
      blocks: [
        {
          type: "table",
          caption: "Uppgifterna om WordPress och Wix kommer från deras egna hjälpsidor, kontrollerade 1 december 2026.",
          head: ["System", "Vad som sparas", "Vad en återställning gör"],
          rows: [
            [
              "WordPress",
              "Revisioner: varje sparat utkast och publicerad uppdatering av inlägg och sidor. Som standard sparas alla, om inte gränsen har sänkts i inställningarna.",
              "Återställer det inlägget eller den sidan till den valda revisionen.",
            ],
            [
              "Wix",
              "Site History: varje gång du eller någon annan sparar eller publicerar i editorn.",
              "Återställer sajten till den versionen, och ändringar som gjorts efter den raderas. Enligt Wix påverkas vissa delar inte.",
            ],
            [
              "sitecms",
              `En version per publicering av varje sida, inlägg, tjänstelista, SEO-rad och post. De ${LIMITS.revisionCount} senaste och alla från de senaste ${LIMITS.revisionDays} dagarna sparas.`,
              "Återställer bara det innehållet. Med utkastläge blir den gamla versionen ett utkast som du publicerar.",
            ],
            [
              "Kodad sajt utan CMS",
              "Kodens historik i versionshanteringen, om utvecklaren använder det.",
              "Utvecklaren återställer och deployar.",
            ],
          ],
        },
      ],
    },
    {
      id: "steg-for-steg",
      heading: "Hur återställer jag utan att förlora något?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Ta reda på när det blev fel.** Ungefärlig tid räcker, och vilken sida det gäller.",
            "**Öppna historiken för just den sidan.** I sitecms klickar du på **Historik** i redigeraren. I WordPress öppnar du skärmen Revisioner från inlägget eller sidan.",
            "**Jämför.** Välj versionen före felet och läs vad som skiljer. I sitecms visas varje fält med **Publicerat nu** och **Den här versionen** bredvid varandra.",
            "**Kopiera det du vill behålla.** Har någon gjort en bra ändring efter felet, kopiera texten innan du återställer.",
            "**Återställ** och kontrollera sajten på mobilen.",
            "**Skriv in det du kopierade** igen, om något behövde sparas.",
          ],
        },
        {
          type: "tip",
          title: "Återställ en sida, inte en hel sajt",
          text: "Om ditt system bara kan återställa hela sajten, som Wix Site History, försvinner alla ändringar som gjorts efter den versionen. Ibland är det enklare att skriva tillbaka den gamla texten för hand.",
        },
      ],
    },
    {
      id: "gar-inte",
      heading: "Vad går inte att ångra?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Borttagna bilder** i mediabiblioteket. I sitecms finns bildfältets värde i versionerna, men en fil som tagits bort ur biblioteket kommer inte tillbaka därifrån.",
            "**Borttaget innehåll.** I sitecms kan ett borttaget inlägg återställas med Ångra i aktivitetsloggen, men en borttagen post i en egen innehållstyp kan inte återställas.",
            "**Ändringar i sajtens uppbyggnad**, till exempel nya fält eller sidor som utvecklaren har lagt till. De ligger i koden.",
            "**Det Google redan har sparat.** En felaktig text kan synas i sökresultaten tills Google besöker sidan igen.",
            "**Mejl och inlägg i sociala medier** som redan har gått ut.",
          ],
        },
      ],
    },
    {
      id: "aktivitetslogg",
      heading: "Vad är skillnaden mellan versionshistorik och aktivitetslogg?",
      blocks: [
        {
          type: "p",
          text: "Versionshistoriken visar tidigare versioner av ett visst innehåll, till exempel startsidan. En aktivitetslogg visar allt som har hänt på sajten: vem som sparade, publicerade eller bjöd in vem, och när. Loggen är bra när du inte vet var felet sitter, historiken när du vet vilken sida det gäller.",
        },
        {
          type: "p",
          text: "I sitecms finns båda. Under **Aktivitet** finns en logg över hela sajten, och vid många rader en **Ångra**-knapp som återställer innehållet till hur det såg ut före just den ändringen. Hur länge versionerna sparas och vem som får återställa står på [versionshistorik](/funktioner/versionshistorik).",
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "du behöver obegränsad historik, historik för mediabiblioteket eller jämförelse mellan två valfria äldre versioner. En version jämförs alltid med det som är publicerat nu.",
        },
      ],
    },
    {
      id: "forebygg",
      heading: "Hur slipper jag behöva ångra?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Använd utkast.** Spara som utkast, förhandsgranska och publicera när det ser rätt ut. Se [utkast och publicering](/funktioner/utkast-och-publicering).",
            "**En ändring i taget.** Det blir lättare att se vad som gick fel. Fler tips finns i [ändra text på hemsidan](/guider/andra-text-pa-hemsidan).",
            "**Egna konton för alla**, så att historiken visar vem som gjorde vad. Se [låta flera anställda redigera hemsidan](/guider/lata-flera-redigera-hemsidan).",
            "**Godkännande före publicering** för den som är ny.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur länge sparas gamla versioner av hemsidan?",
      a: `Det beror på systemet. WordPress sparar som standard alla revisioner om ingen gräns är satt. I sitecms sparas de ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna för varje sida, inlägg och post.`,
    },
    {
      q: "Kan jag ångra en ändring som någon annan gjorde?",
      a: "Ja, om du har behörighet. Historiken visar alla versioner oavsett vem som gjorde dem. I sitecms krävs behörigheten Återställa versioner, som ägare och redaktörer har.",
    },
    {
      q: "Försvinner andra ändringar när jag återställer?",
      a: "I system som återställer en enskild sida påverkas bara den sidan. Wix Site History återställer hela sajten, och ändringar som gjorts efter den versionen försvinner.",
    },
    {
      q: "Kan jag ångra en återställning?",
      a: "I sitecms ja: återställningen sparas som en ny version, så du kan gå tillbaka igen. Kontrollera hur ditt system gör innan du återställer något stort.",
    },
    {
      q: "Min sajt har ingen historik. Vad gör jag?",
      a: "Kontakta den som byggde sajten. En kodad sajt finns ofta i versionshantering och kan återställas därifrån. Fråga samtidigt om ni kan få ett CMS med historik, så att du kan göra det själv nästa gång.",
    },
  ],
  sources: [
    { title: "WordPress.org – Revisions", url: "https://wordpress.org/documentation/article/revisions/" },
    { title: "Wix Help Center – Viewing and Managing Your Site History", url: "https://support.wix.com/en/article/viewing-and-managing-your-site-history" },
  ],
  related: ["andra-text-pa-hemsidan", "lata-flera-redigera-hemsidan", "maste-jag-kunna-koda-for-att-andra-min-hemsida"],
  seeAlso: [
    { href: "/funktioner/versionshistorik", label: "Versionshistorik i sitecms" },
    { href: "/ordlista", label: "Ordlista" },
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
  ],
  cta: "kund",
};

export default guide;
