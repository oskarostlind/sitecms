import { TRIAL_DAYS } from "../../billing/plans";
import { COLLECTION_FIELD_TYPE_KEYS, LIMITS, RELEASE_DATE, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "funktioner/egna-innehallstyper",
  title: "Egna innehållstyper i sitecms",
  h1: "Kan jag skapa egna innehållstyper i sitecms?",
  description: `Ja. Utvecklaren deklarerar samlingar som medarbetare, referenser eller meny i sitecms.config och kunden fyller i poster. Upp till ${LIMITS.collections} samlingar à ${LIMITS.fields} fält.`,
  eyebrow: "Funktioner",
  schema: "Article",
  answer: `Ja. Utvecklaren deklarerar egna innehållstyper, så kallade samlingar, i sajtens sitecms.config, till exempel medarbetare, referensprojekt eller en meny. När sajten byggs dyker varje samling upp som en egen rad i kundens meny, där kunden skapar, sorterar och publicerar poster. En sajt kan ha ${LIMITS.collections} samlingar med upp till ${LIMITS.fields} fält och ${LIMITS.entries} poster var.`,
  published: RELEASE_DATE,
  modified: RELEASE_DATE,
  sections: [
    {
      id: "nar",
      heading: "När behövs en egen innehållstyp?",
      blocks: [
        {
          type: "p",
          text: "Sidor i sitecms har fasta fält: en startsida har en rubrik, en ingress och en bild. Det räcker inte när kunden ska kunna lägga till ett okänt antal saker av samma sort. Då behövs en samling: en lista med poster som alla har samma fält.",
        },
        {
          type: "table",
          caption: "Exempel på samlingar per bransch",
          head: ["Verksamhet", "Samling", "Typiska fält"],
          rows: [
            ["Redovisningsbyrå", "Medarbetare", "Namn, titel, porträtt, presentation, e-post"],
            ["Byggföretag", "Referensprojekt", "Projektnamn, ort, år, bild, beskrivning"],
            ["Restaurang", "Meny", "Rätt, beskrivning, pris, kategori (val), vegetarisk (ja/nej)"],
            ["Frisör", "Behandlingar", "Namn, tid i minuter, pris, beskrivning"],
            ["Konsult", "Kundcase", "Kund, bransch (val), utmaning, resultat, länk"],
          ],
        },
        {
          type: "p",
          text: "Inlägg och tjänster med priser finns redan inbyggda och behöver ingen egen samling.",
        },
      ],
    },
    {
      id: "deklarera",
      heading: "Hur skapar utvecklaren en samling?",
      blocks: [
        {
          type: "p",
          text: "Samlingen deklareras under `collections` i `sitecms.config`, i samma fil som sidornas fält:",
        },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts",
          code: `import { defineConfig } from "sitecms-next";

export default defineConfig({
  pages: [/* … sidorna som förut … */],
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      slug: true,
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true },
        { key: "titel", type: "text", label: "Titel" },
        { key: "bild", type: "image", label: "Porträtt" },
        { key: "bio", type: "richtext", label: "Om mig" },
        { key: "avdelning", type: "select", label: "Avdelning", options: ["Redovisning", "Lön"] },
      ],
    },
  ],
});`,
        },
        {
          type: "p",
          text: "`sync`-kommandot, som `init` lägger in före varje bygge, skapar eller uppdaterar samlingen i sitecms. `slug: true` ger varje post en adress, `sortable: true` låter kunden sortera listan själv och `titleField` avgör vilket fält som visas i listan. Varje ramverkspaket har `defineConfig` med samma format.",
        },
        {
          type: "p",
          text: `Fälttyperna är ${COLLECTION_FIELD_TYPE_KEYS.map((t) => `\`${t}\``).join(", ")}. Text kan ha en högsta längd, nummer kan ha min, max och heltal, och select har en lista med alternativ. Ett obligatoriskt fält måste vara ifyllt innan posten kan publiceras.`,
        },
      ],
    },
    {
      id: "hamta",
      heading: "Hur hämtar sajten posterna?",
      blocks: [
        {
          type: "code",
          lang: "ts",
          code: `import { getEntries, getEntry } from "sitecms-next";

const team = await getEntries("medarbetare");          // publicerade poster
const anna = await getEntry("medarbetare", "anna");    // slug eller id, eller null`,
        },
        {
          type: "p",
          text: "Varje post har `id`, `slug`, `title`, `sortOrder`, `publishedAt`, `updatedAt` och `data` med fälten. Formaterad text kommer med färdig HTML och bilder med alt-text. Sorterbara samlingar kommer i kundens ordning, andra med senast publicerade först. Bara publicerade poster lämnas ut. REST-API:t har motsvarande routes under `/collections`, och allt finns i [hämta egna innehållstyper från API:t](/docs/hamta-egna-innehallstyper-api).",
        },
      ],
    },
    {
      id: "kunden",
      heading: "Hur fyller kunden i en samling steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "Klicka på samlingens namn i menyn, till exempel **Medarbetare**. Varje samling har en egen rad direkt under Inlägg.",
            "Listan visar alla poster med en sökruta och filtren **Alla**, **Publicerade** och **Utkast**.",
            "Klicka på **Ny medarbetare** (knappen använder samlingens namn i singular). Fyll i fälten. Bilder laddas upp i fältet, med alt-text.",
            "Klicka på **Spara**. En ny post skapas opublicerad, och du publicerar den med **Publicera** under Publicering. Utan utkastläge finns också **Spara och publicera** i ett steg.",
            "Är samlingen sorterbar flyttar kunden poster med pilarna eller genom att dra dem i listan.",
            "**Avpublicera** tar bort posten från sajten utan att radera den. **Ta bort** raderar den efter en bekräftelse.",
          ],
        },
        {
          type: "p",
          text: "Med [utkastläge](/funktioner/utkast-och-publicering) gäller utkast, [schemaläggning](/funktioner/schemalagd-publicering) och [versionshistorik](/funktioner/versionshistorik) för poster precis som för sidor. Text i poster kan översättas om sajten har [flera språk](/funktioner/flera-sprak).",
        },
      ],
    },
    {
      id: "granser",
      heading: "Vilka gränser gäller?",
      blocks: [
        {
          type: "table",
          caption: "Gränser för egna innehållstyper",
          head: ["Gräns", "Värde"],
          rows: [
            ["Samlingar per sajt", `${LIMITS.collections}`],
            ["Fält per samling", `${LIMITS.fields}`],
            ["Poster per samling", `${LIMITS.entries}`],
            ["Poster per API-anrop", "Högst 200, med limit och offset för att bläddra"],
            ["Textfält", "Högst 2 000 tecken (utvecklaren kan sänka gränsen)"],
            ["Kostnad", "Ingår i alla planer"],
          ],
        },
        {
          type: "p",
          text: "Tar utvecklaren bort ett fält ur konfigurationen döljs det i panelen och API:t, men kundens data ligger kvar tills utvecklaren uttryckligen rensar med `sync --prune`. Kundens poster skrivs aldrig över av en sync. En egen roll kan få redigera alla samlingar eller bara vissa, se [roller och behörigheter](/funktioner/roller-och-behorigheter).",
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
            "**Inga relationer mellan innehållstyper.** En post kan inte peka på en post i en annan samling, till exempel ett projekt som länkar till medarbetarna som jobbade med det. Lös det i kundsajtens kod, till exempel med ett valfält vars värden matchar.",
            "**Kunden kan inte skapa samlingar.** Samlingar och fält deklareras i koden av utvecklaren. Kunden fyller i poster.",
            "**Inga nästlade eller upprepade fält i en post.** Varje fält har ett värde. Listor inuti en post går inte att deklarera.",
            "**Ingen förhandsgranskning av poster på kundsajten.** Sidor kan förhandsgranskas, poster inte.",
            "**Ingen sidbyggare.** Samlingar är strukturerat innehåll som sajtens kod visar. Kunden bestämmer inte layouten.",
            "**Inget GraphQL.** Posterna hämtas med paketen eller REST-API:t.",
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Vad är en samling i sitecms?",
      a: "En samling är en egen innehållstyp, till exempel medarbetare eller referensprojekt: en lista med poster som alla har samma fält. Utvecklaren deklarerar fälten och kunden fyller i posterna.",
    },
    {
      q: "Kan kunden lägga till egna fält?",
      a: "Nej. Fälten deklareras i sajtens kod, så att sajten alltid vet hur varje fält ska visas. Kunden fyller i, sorterar och publicerar poster.",
    },
    {
      q: "Hur många poster får en samling ha?",
      a: `Upp till ${LIMITS.entries} poster per samling och ${LIMITS.collections} samlingar per sajt. API:t lämnar ut högst 200 poster per anrop, och resten hämtas med offset.`,
    },
    {
      q: "Kan poster i olika samlingar kopplas ihop?",
      a: "Nej, sitecms har inga relationer mellan innehållstyper. Behöver sajten det kan utvecklaren matcha poster i koden, till exempel via ett gemensamt valfält, eller välja ett CMS med referensfält.",
    },
    {
      q: "Fungerar samlingar i Astro, Nuxt och SvelteKit?",
      a: "Ja. Alla ramverkspaket och kärnpaketet sitecms-js deklarerar samlingar i sitecms.config och hämtar poster med samma funktioner, och REST-API:t fungerar från vilken server som helst.",
    },
  ],
  related: [
    { href: "/guider/egna-innehallstyper-utan-databas", label: "Läs mer: egna innehållstyper utan egen databas", note: "Guide som jämför vägarna." },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper från API:t", note: "Referens för utvecklaren." },
    { href: "/funktioner/flera-sprak", label: "Flera språk", note: "Text i poster kan översättas." },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter", note: "Ge åtkomst till vissa samlingar." },
    { href: "/for/redovisningsbyra", label: "sitecms för redovisningsbyråer", note: "Exempel med medarbetare som samling." },
    { href: "/funktioner", label: "Alla funktioner" },
  ],
  cta: {
    title: "Deklarera din första samling",
    text: `${TRIAL_PHRASE}. Upp till ${LIMITS.collections} samlingar per sajt i alla planer.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/docs/hamta-egna-innehallstyper-api", label: "Läs API-referensen" },
  },
};

export default page;
