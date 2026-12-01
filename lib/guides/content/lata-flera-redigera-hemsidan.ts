import type { Guide } from "../types";
import { LIMITS } from "../../site-facts";

const guide: Guide = {
  slug: "lata-flera-redigera-hemsidan",
  audience: "smaforetag",
  title: "Låta flera anställda redigera hemsidan",
  h1: "Hur låter jag flera anställda redigera hemsidan utan att något går fel?",
  description:
    "Så låter du flera anställda redigera hemsidan tryggt: egna konton, roller med rätt behörighet, godkännande före publicering och historik över alla ändringar.",
  primaryQuery: "flera redigera hemsida",
  published: "2026-12-01",
  modified: "2026-12-01",
  intro: [
    "Ge varje person ett eget konto med en roll som bara tillåter det hen behöver, låt ändringar sparas som utkast som någon granskar innan de syns, och se till att det finns en historik som visar vem som ändrat vad och går att återställa. Dela aldrig ett gemensamt lösenord, hur praktiskt det än verkar.",
    "Guiden visar vilka roller som brukar behövas, hur ett godkännande före publicering sätts upp och hur det ser ut i WordPress, Wix och sitecms.",
  ],
  summary: [
    "**Ett konto per person.** Då ser du vem som gjorde vad, och kan ta bort en person utan att byta lösenord för alla.",
    "**Minsta möjliga behörighet.** Den som skriver nyheter behöver inte kunna ändra inställningar.",
    "**Godkännande före publicering** för den som är ny eller skriver sällan.",
    "**Historik och återställning**, så att ett misstag kan ångras på en minut.",
    "**En ansvarig ägare** som bjuder in, tar bort och betalar.",
  ],
  sections: [
    {
      id: "varfor-inte-dela",
      heading: "Varför inte bara dela ett lösenord?",
      blocks: [
        {
          type: "p",
          text: "Ett delat konto ger alla samma rättigheter, oftast full behörighet. Du ser inte vem som ändrade priset eller tog bort sidan. När någon slutar måste lösenordet bytas och spridas igen, och tvåstegsverifiering blir krångligt när flera delar samma telefon eller app.",
        },
        {
          type: "p",
          text: "Egna konton löser allt det. WordPress, Wix och sitecms har alla stöd för flera användare. Kontrollera om ditt system tar betalt per användare: i Wix beror antalet gratis platser för medarbetare på vilken sorts sajt du har.",
        },
      ],
    },
    {
      id: "roller",
      heading: "Vilka roller behövs?",
      blocks: [
        {
          type: "table",
          caption: "Typiska roller på ett litet företag. Namnen skiljer sig mellan system.",
          head: ["Roll", "Får", "Får inte", "Exempel"],
          rows: [
            ["Ägare", "Allt, inklusive användare och betalning", "Inget", "Den som äger företaget eller sajten"],
            ["Redaktör", "Ändra och publicera allt innehåll", "Inställningar, användare, betalning", "Kontorschefen"],
            ["Skribent", "Skriva och spara utkast", "Publicera", "En medarbetare som skriver nyheter"],
            ["Specialist", "Ändra en avgränsad del, till exempel menyn eller prislistan", "Allt annat", "Köket på en restaurang"],
          ],
        },
        {
          type: "p",
          text: "Börja med färre roller än du tror. Det är lättare att ge mer behörighet senare än att reda ut vem som har gjort vad.",
        },
      ],
    },
    {
      id: "olika-system",
      heading: "Hur fungerar roller i WordPress, Wix och sitecms?",
      blocks: [
        {
          type: "ul",
          items: [
            "**WordPress** har färdiga roller. Enligt dokumentationen kan en redaktör (Editor) publicera och hantera allas inlägg, en författare (Author) publicera sina egna, och en medarbetare (Contributor) skriva och hantera sina egna inlägg men inte publicera dem. Administratören har tillgång till allt.",
            "**Wix** låter dig bjuda in medarbetare och ge dem en roll, till exempel Admin, Website Manager eller Blog Writer, och skapa egna roller. I Wix Blog kan en bloggskribent publicera sina egna inlägg, medan en gästskribents inlägg behöver godkännas.",
            `**sitecms** har ägare och redaktör, och ägaren kan skapa upp till ${LIMITS.roles} egna roller per sajt av ${LIMITS.permissions} behörigheter, till exempel bara inlägg utan publiceringsrätt eller bara en viss samling. Inställningar, medlemmar och abonnemang är alltid ägarens. Se [roller och behörigheter](/funktioner/roller-och-behorigheter).`,
          ],
        },
      ],
    },
    {
      id: "godkannande",
      heading: "Hur sätter jag upp godkännande före publicering?",
      blocks: [
        {
          type: "p",
          text: "Principen är densamma i alla system: skribenten kan spara men inte publicera, och någon annan granskar. Så här går det till i sitecms:",
        },
        {
          type: "ol",
          items: [
            "Slå på **utkastläge** under Inställningar, så att ändringar sparas som utkast. Nya sajter har det på från början. Läs mer om [utkast och publicering](/funktioner/utkast-och-publicering).",
            "Skapa en roll under **Roller**, till exempel \"Skribent\", med Redigera inlägg men utan Publicera.",
            "Bjud in medarbetaren under **Medlemmar** och välj rollen.",
            "Medarbetaren skriver, sparar och klickar på **Begär publicering**.",
            "Du som får publicera får ett mejl och ser utkastet under **Väntar på publicering** på översikten. Granska och klicka på Publicera eller Förkasta.",
          ],
        },
        {
          type: "p",
          text: "Godkännandet är i ett led: en av dem som får publicera räcker, och det finns ingen kommentarstråd i panelen. Behöver ni diskutera en text gör ni det i mejl eller chatt.",
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "ni behöver godkännande i flera led, behörighet per fält eller per språk, eller inloggning via SAML eller Active Directory. Ägarsaker som medlemmar och inställningar går inte att dela ut till en egen roll.",
        },
      ],
    },
    {
      id: "samtidigt",
      heading: "Vad händer om två personer ändrar samtidigt?",
      blocks: [
        {
          type: "p",
          text: "Finns det ingen spärr kan den som sparar sist skriva över den andras ändring. Bestäm därför vem som äger vilken sida, och undvik att två personer arbetar i samma text samtidigt.",
        },
        {
          type: "p",
          text: "I sitecms minns varje utkast vilken version det utgick från. Har någon annan publicerat under tiden visar panelen **Någon annan har publicerat ändringar**, och du kan se skillnaden fält för fält innan du väljer att publicera ändå. Gick något fel finns [versionshistoriken](/funktioner/versionshistorik), och guiden [ångra en ändring på hemsidan](/guider/angra-andring-pa-hemsidan) visar hur du återställer.",
        },
      ],
    },
    {
      id: "nar-nagon-slutar",
      heading: "Vad gör jag när någon slutar?",
      blocks: [
        {
          type: "ol",
          items: [
            "Ta bort personens konto, eller ta bort hen från sajten, samma dag.",
            "Kontrollera att hen inte var ensam ägare. Den som äger kontot ska vara företaget, inte en anställd eller en tidigare byrå.",
            "Byt eventuella delade lösenord, till exempel till webbhotellet eller domänen.",
            "Gå igenom aktivitetsloggen för de senaste veckorna om något känns oklart.",
          ],
        },
        {
          type: "p",
          text: "Har en webbyrå byggt sajten, be om att företaget står som ägare redan vid överlämningen. Det beskrivs i [överlämna hemsida till kund](/guider/overlamna-hemsida-till-kund).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kostar det mer att ha flera som redigerar hemsidan?",
      a: "Det beror på systemet. Vissa tar betalt per användarplats, andra inte. I sitecms kostar redaktörer och medlemmar med egna roller inget extra, och antalet är obegränsat.",
    },
    {
      q: "Kan en anställd skriva nyheter utan att kunna publicera?",
      a: "Ja, i de flesta CMS. I WordPress heter rollen Contributor. I sitecms skapar du en egen roll utan behörigheten Publicera, och medarbetaren klickar på Begär publicering när texten är klar.",
    },
    {
      q: "Kan jag begränsa någon till en enda sida?",
      a: "I sitecms ja: behörigheten Redigera sidor kan gälla alla sidor eller bara valda, och samma sak gäller samlingar som en meny. Behörighet per fält eller per språk finns inte.",
    },
    {
      q: "Hur ser jag vem som ändrade något?",
      a: "Använd systemets historik eller aktivitetslogg. Det kräver att alla har egna konton. I sitecms visar både versionshistoriken och aktivitetsloggen vem som sparade eller publicerade och när.",
    },
    {
      q: "Vem ska vara ägare av hemsidan?",
      a: "Företaget, genom en person som stannar kvar. Utvecklaren eller byrån kan vara redaktör eller ha en egen roll. Det gör att företaget aldrig blir utelåst från sin egen sajt.",
    },
  ],
  sources: [
    { title: "WordPress.org – Roles and Capabilities", url: "https://wordpress.org/documentation/article/roles-and-capabilities/" },
    { title: "Wix Help Center – Roles & Permissions: Overview", url: "https://support.wix.com/en/article/roles-permissions-overview" },
    { title: "Wix Help Center – Wix Blog: Adding Writers and Editors", url: "https://support.wix.com/en/article/wix-blog-adding-writers-and-editors-in-wix-blog" },
  ],
  related: ["overlamna-hemsida-till-kund", "angra-andring-pa-hemsidan", "lagga-upp-nyheter-pa-hemsidan"],
  seeAlso: [
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter i sitecms" },
    { href: "/docs/roller-och-behorigheter", label: "Roller i dokumentationen" },
    { href: "/for", label: "sitecms för olika branscher" },
  ],
  cta: "kund",
};

export default guide;
