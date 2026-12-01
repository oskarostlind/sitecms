/**
 * Ordlista (DefinedTerm). En kort, citerbar definition per term som står på
 * egna ben. Används av /ordlista och /vad-ar-ett-cms. `core` = visas även på
 * hörnstenssidan.
 */
import { FRAMEWORKS, LIMITS } from "./site-facts";

export type GlossaryTerm = {
  id: string;
  term: string;
  definition: string;
  core?: boolean;
  /** Valfri länk för den som vill läsa mer. */
  more?: { href: string; label: string };
  /** Valfri guide som visar hur det går till i praktiken, oavsett system. */
  guide?: { href: string; label: string };
};

export const GLOSSARY: GlossaryTerm[] = [
  {
    id: "cms",
    term: "CMS",
    core: true,
    definition:
      "Ett CMS (content management system) är ett verktyg där du ändrar innehållet på en hemsida, som texter, bilder och nyheter, utan att röra sajtens kod.",
    more: { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
  },
  {
    id: "headless-cms",
    term: "Headless CMS",
    core: true,
    definition:
      "Ett headless CMS lagrar innehållet men visar inte själva sajten. Sajten hämtar innehållet via ett API och visar det i sin egen design.",
    more: { href: "/guider/vad-ar-ett-headless-cms", label: "Headless CMS förklarat utan teknikord" },
  },
  {
    id: "api",
    term: "API",
    core: true,
    definition:
      "Ett API är en öppen dörr som låter ett program be ett annat om information. När en sajt hämtar sina texter från ett CMS sker det via ett API.",
  },
  {
    id: "deploy",
    term: "Deploy",
    core: true,
    definition:
      "Att deploya är att publicera en ny version av en sajt på webbservern. Med ett CMS behövs ingen ny deploy för att ändra texter och bilder.",
  },
  {
    id: "redaktor",
    term: "Redaktör",
    core: true,
    definition:
      "En redaktör är en person som får ändra innehållet i ett CMS, men inte sajtens uppbyggnad. Det är oftast företagaren eller någon på företaget. I sitecms får en redaktör redigera och publicera allt innehåll; vill du begränsa vad någon får göra skapar ägaren i stället en egen roll.",
    more: { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter i sitecms" },
    guide: { href: "/guider/lata-flera-redigera-hemsidan", label: "Guide: låta flera anställda redigera hemsidan" },
  },
  {
    id: "block",
    term: "Block",
    core: true,
    definition:
      "Ett block är ett redigerbart stycke innehåll på en sida, till exempel en rubrik, en brödtext eller en bild. I sitecms kallas varje sådant fält ett block.",
  },
  {
    id: "publicera",
    term: "Publicera",
    core: true,
    definition:
      "Att publicera är att göra innehåll synligt för besökarna. Att avpublicera är att ta bort det från sajten utan att radera det. I sitecms väljs per sajt om ändringar sparas som utkast och publiceras i ett separat steg, eller om de publiceras direkt när någon sparar.",
    more: { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering i sitecms" },
  },
  {
    id: "seo",
    term: "SEO",
    core: true,
    definition:
      "SEO (sökmotoroptimering) är arbetet med att göra en sajt lätt att hitta i Google och andra sökmotorer, till exempel med bra sidtitlar, beskrivningar och innehåll.",
  },
  {
    id: "hemsidebyggare",
    term: "Hemsidebyggare",
    definition:
      "En hemsidebyggare är en tjänst där du bygger, redigerar och driftar hela sajten på ett och samma ställe, till exempel Squarespace eller Wix.",
  },
  {
    id: "revalidering",
    term: "Revalidering",
    definition:
      "Revalidering betyder att en sajt som sparar färdiga sidor i minnet får veta att innehållet har ändrats och hämtar det på nytt, så att besökaren ser den senaste versionen.",
  },
  {
    id: "alt-text",
    term: "Alt-text",
    definition:
      "Alt-text är en kort beskrivning av en bild som läses upp för synskadade och visas om bilden inte laddas. Den hjälper också sökmotorer förstå bilden.",
  },
  {
    id: "webhook",
    term: "Webhook",
    definition:
      "En webhook är ett automatiskt meddelande ett system skickar till ett annat när något händer. När ändringar sparas eller publiceras i sitecms skickas en webhook till sajten så att den uppdateras.",
  },
  {
    id: "nextjs",
    term: "Next.js",
    definition:
      "Next.js är ett ramverk för att bygga hemsidor och webbapplikationer med React. Många webbyråer och utvecklare bygger företagssajter i det.",
  },
  {
    id: "sitecms-next",
    term: "sitecms-next",
    definition:
      "sitecms-next är npm-paketet som kopplar en Next.js-sajt till sitecms. Det installeras med ett kommando och en miljövariabel.",
  },
  {
    id: "utkast",
    term: "Utkast",
    definition:
      "Ett utkast är en ändring som är sparad men ännu inte synlig för besökarna. I sitecms väljer ägaren per sajt om utkastläge ska vara på: nya sajter har det på, befintliga av. Ett utkast syns på sajten först när någon publicerar det.",
    more: { href: "/funktioner/utkast-och-publicering", label: "Utkast och publicering" },
  },
  {
    id: "schemalagd-publicering",
    term: "Schemalagd publicering",
    definition:
      "Schemalagd publicering betyder att ett utkast publiceras av sig självt vid en vald tid. I sitecms sker det inom någon minut efter vald tid, och tiden kan sättas upp till ett år fram.",
    more: { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering" },
    guide: { href: "/guider/schemalagga-inlagg-pa-hemsidan", label: "Guide: schemalägga inlägg och kampanjer" },
  },
  {
    id: "versionshistorik",
    term: "Versionshistorik",
    definition: `Versionshistorik är en lista över tidigare versioner av ett innehåll som går att jämföra och återställa. I sitecms sparas de ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna per innehåll.`,
    more: { href: "/funktioner/versionshistorik", label: "Versionshistorik" },
    guide: { href: "/guider/angra-andring-pa-hemsidan", label: "Guide: ångra en ändring på hemsidan" },
  },
  {
    id: "sprakversion",
    term: "Språkversion (lokalisering)",
    definition: `En språkversion är en översättning av en sajts innehåll, och att göra sajten flerspråkig kallas lokalisering. I sitecms översätts texterna fält för fält, upp till ${LIMITS.locales} språk per sajt, och ett saknat fält faller tillbaka på standardspråket. Hur sajten väljer språk i adressen avgör utvecklaren.`,
    more: { href: "/funktioner/flera-sprak", label: "Flera språk" },
    guide: { href: "/guider/flersprakig-hemsida", label: "Guide: flerspråkig hemsida" },
  },
  {
    id: "hreflang",
    term: "hreflang",
    definition:
      "hreflang är en uppmärkning som berättar för sökmotorer vilka sidor som är översättningar av varandra. Enligt Google ska varje språkversion lista sig själv och alla andra versioner, annars ignoreras taggarna.",
    guide: { href: "/guider/flersprakig-hemsida", label: "Guide: flerspråkig hemsida" },
  },
  {
    id: "samling",
    term: "Samling (innehållstyp)",
    definition: `En samling, eller innehållstyp, är en egen sorts innehåll med egna fält, till exempel medarbetare eller referenser. Utvecklaren deklarerar samlingen i koden; i sitecms får en sajt högst ${LIMITS.collections} samlingar med upp till ${LIMITS.fields} fält var och ${LIMITS.entries} poster per samling.`,
    more: { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" },
    guide: { href: "/guider/egna-innehallstyper-utan-databas", label: "Guide: egna innehållstyper utan egen databas" },
  },
  {
    id: "roll-behorighet",
    term: "Roll och behörighet",
    definition: `En roll är en uppsättning behörigheter som bestämmer vad en person får göra i panelen. I sitecms finns ägare och redaktör, och ägaren kan skapa upp till ${LIMITS.roles} egna roller per sajt av ${LIMITS.permissions} behörigheter, till exempel en roll som bara får skriva inlägg och spara utkast.`,
    more: { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter" },
    guide: { href: "/guider/lata-flera-redigera-hemsidan", label: "Guide: låta flera anställda redigera hemsidan" },
  },
  {
    id: "sitecms-js",
    term: "sitecms-js",
    definition: `sitecms-js är kärnpaketet som de andra sitecms-paketen bygger på. Det fungerar utan ramverk, med Node ${FRAMEWORKS.find((f) => f.key === "js")?.node} eller senare, och kopplas med \`npx sitecms-js init\`. Det finns också egna paket för ${FRAMEWORKS.filter((f) => f.key !== "js").map((f) => f.name).join(", ").replace(/, ([^,]*)$/, " och $1")}.`,
    more: { href: "/funktioner/ramverk", label: "Ramverk och paket" },
  },
];

export const CORE_TERMS = GLOSSARY.filter((t) => t.core);
