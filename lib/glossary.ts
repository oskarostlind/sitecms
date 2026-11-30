/**
 * Ordlista (DefinedTerm). En kort, citerbar definition per term som står på
 * egna ben. Används av /ordlista och /vad-ar-ett-cms. `core` = visas även på
 * hörnstenssidan.
 */
export type GlossaryTerm = {
  id: string;
  term: string;
  definition: string;
  core?: boolean;
  /** Valfri länk för den som vill läsa mer. */
  more?: { href: string; label: string };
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
      "En redaktör är en person som får ändra innehållet i ett CMS, men inte sajtens uppbyggnad. Det är oftast företagaren eller någon på företaget.",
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
      "Att publicera är att göra innehåll synligt för besökarna. Att avpublicera är att ta bort det från sajten utan att radera det.",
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
      "En webhook är ett automatiskt meddelande ett system skickar till ett annat när något händer. När du sparar i sitecms skickas en webhook till sajten så att den uppdateras.",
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
];

export const CORE_TERMS = GLOSSARY.filter((t) => t.core);
