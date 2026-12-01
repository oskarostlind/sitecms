import type { Guide } from "../types";
import { COLLECTION_FIELD_TYPE_KEYS, LIMITS } from "../../site-facts";

const guide: Guide = {
  slug: "egna-innehallstyper-utan-databas",
  audience: "utvecklare",
  title: "Egna innehållstyper utan egen databas",
  h1: "Hur låter jag kunden redigera medarbetare, referensprojekt och meny utan att bygga en databas?",
  description:
    "Så låter du kunden redigera listor som medarbetare, referensprojekt och meny utan egen databas: JSON i repot, Git-baserat CMS eller headless CMS, med exempel.",
  primaryQuery: "egna innehållstyper cms utan databas",
  published: "2026-12-01",
  modified: "2026-12-01",
  intro: [
    "Deklarera en innehållstyp per sorts lista, till exempel medarbetare, referensprojekt eller meny, med fasta fält i ett headless CMS, och hämta posterna i sajtens kod. Kunden får ett formulär per post, och du slipper bygga databas, inloggning och adminpanel. Alternativen är JSON-filer i repot, ett Git-baserat CMS eller ett eget backend.",
    "Guiden jämför vägarna, visar hur du modellerar fälten och ger ett konkret exempel med kod, plus vad du ska kontrollera innan du väljer.",
  ],
  summary: [
    "**JSON i repot** räcker om du själv ändrar listan några gånger om året.",
    "**Git-baserat CMS** ger kunden ett formulär men lägger innehållet som filer i repot.",
    "**Headless CMS med innehållstyper** ger kunden en panel och dig ett API, utan drift.",
    "**Eget backend** lönar sig sällan för en småföretagssajt: databas, inloggning, behörigheter och backup blir ditt ansvar.",
    "Kontrollera om du behöver **relationer**, nästlade fält och hur många poster som ryms.",
  ],
  sections: [
    {
      id: "vagar",
      heading: "Vilka vägar finns?",
      blocks: [
        {
          type: "table",
          caption: "Fyra sätt att göra en lista redigerbar. Uppgifterna om Decap, Keystatic och Payload kommer från deras dokumentation, kontrollerad 1 december 2026.",
          head: ["Väg", "Exempel", "Kunden redigerar själv", "Du ansvarar för"],
          rows: [
            ["JSON eller Markdown i repot", "`team.json` som sajten läser vid bygget", "Nej", "Varje ändring"],
            ["Git-baserat CMS", "[Decap CMS](/jamfor/decap-cms), Keystatic, [TinaCMS](/jamfor/tinacms)", "Ja, i ett formulär som gör commits i repot", "Inloggning mot Git-leverantören och bygget"],
            ["Headless CMS med innehållstyper", "[Sanity](/jamfor/sanity), [Strapi](/jamfor/strapi), [Payload](/jamfor/payload), sitecms", "Ja, i en panel", "Kopplingen, och driften om CMS:et körs hos dig"],
            ["Eget backend", "Databas, API och adminsidor du skriver själv", "Ja, i det du bygger", "Allt: säkerhet, backup, uppdateringar"],
          ],
        },
        {
          type: "p",
          text: "Decap lagrar innehållet i ditt Git-repo bredvid koden. Keystatic kan spara som lokala filer eller i GitHub, och kräver serverkod på en deployad Astro-sajt. Payload installeras i en Next.js-app och körs med din egen databas, så du slipper bygga panelen men inte driften. En tjänst som Sanity eller sitecms tar bort driften helt.",
        },
      ],
    },
    {
      id: "modellera",
      heading: "Hur modellerar jag innehållstypen?",
      blocks: [
        {
          type: "p",
          text: "Börja med vad sajten ska visa, inte med vad som vore bra att ha. Varje fält kunden inte behöver är ett fält som kan fyllas i fel.",
        },
        {
          type: "table",
          caption: "Förslag på fält för tre vanliga listor",
          head: ["Innehållstyp", "Fält", "Tips"],
          rows: [
            ["Medarbetare", "Namn (obligatoriskt), titel, porträtt med alt-text, kort presentation, e-post", "Låt kunden sortera listan själv, ordningen spelar roll."],
            ["Referensprojekt", "Projektnamn, ort, år (heltal), bild, beskrivning", "Ge varje projekt en adress (slug) om det ska ha en egen sida."],
            ["Meny", "Rätt, beskrivning, pris, kategori (val), vegetarisk (ja/nej)", "Kategori som valfält gör att kunden inte stavar \"Varmrätter\" på tre sätt."],
          ],
        },
        {
          type: "ul",
          items: [
            "**Ett titelfält** som visas i listan i panelen, så att kunden hittar rätt post.",
            "**Obligatoriska fält** för det sajten inte klarar sig utan.",
            "**Valfält** i stället för fritext när värdet styr layout eller filtrering.",
            "**Maxlängd** på texter som ska få plats i ett kort.",
          ],
        },
      ],
    },
    {
      id: "exempel",
      heading: "Hur ser det ut i praktiken?",
      blocks: [
        {
          type: "p",
          text: "Som exempel används sitecms, där en egen innehållstyp kallas samling och deklareras i `sitecms.config.ts`. `sync`, som körs före varje bygge, skapar samlingen i panelen. Kunden ser den som en egen rad i menyn.",
        },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts",
          code: `import { defineConfig } from "sitecms-astro"; // eller sitecms-next, -nuxt, -sveltekit, -js

export default defineConfig({
  pages: [/* sidornas fält */],
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true },
        { key: "titel", type: "text", label: "Titel" },
        { key: "bild", type: "image", label: "Porträtt" },
        { key: "bio", type: "richtext", label: "Om mig" },
      ],
    },
  ],
});`,
        },
        {
          type: "code",
          lang: "ts",
          code: `import { getEntries } from "sitecms-astro";

const team = await getEntries("medarbetare"); // publicerade poster, i kundens ordning`,
        },
        {
          type: "p",
          text: `Fälttyperna är ${COLLECTION_FIELD_TYPE_KEYS.map((t) => `\`${t}\``).join(", ")}. En sajt kan ha ${LIMITS.collections} samlingar med upp till ${LIMITS.fields} fält och ${LIMITS.entries} poster var. Hela referensen står i [hämta egna innehållstyper från API:t](/docs/hamta-egna-innehallstyper-api), och kundens sida av det på [egna innehållstyper](/funktioner/egna-innehallstyper).`,
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "innehållstyperna behöver relationer eller nästlade listor, när kunden ska kunna förhandsgranska poster på sajten, när du vill ha GraphQL eller när CMS:et måste köras på din egen server.",
        },
      ],
    },
    {
      id: "kontrollera",
      heading: "Vad ska jag kontrollera innan jag väljer?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Relationer.** Ska ett referensprojekt peka på medarbetarna som jobbade med det? Då behöver du referensfält. sitecms har inga relationer mellan innehållstyper. Sanity, Strapi och Payload har det.",
            "**Nästlade fält.** Ska en meny ha en lista med tillval inuti varje rätt? I sitecms har varje fält ett värde, och listor inuti en post går inte att deklarera.",
            "**Antal poster.** En meny har kanske 40 rätter, ett nyhetsarkiv kan växa i åratal. Kontrollera taket.",
            "**Språk.** Ska posterna översättas? Kontrollera om text i innehållstyper kan översättas och vad som delas mellan språken.",
            "**Förhandsgranskning.** I sitecms kan sidor förhandsgranskas på kundsajten, men inte poster i samlingar.",
            "**Behörighet per lista.** Ska köket bara kunna ändra menyn? Då behövs roller som kan begränsas till en innehållstyp.",
          ],
        },
      ],
    },
    {
      id: "relationer",
      heading: "Hur löser jag relationer utan relationsfält?",
      blocks: [
        {
          type: "p",
          text: "Behöver du bara en enkel koppling räcker ofta ett gemensamt valfält. Ge både medarbetare och projekt ett fält \"Avdelning\" med samma alternativ, och matcha dem i sajtens kod. Det håller för en småföretagssajt. Blir kopplingarna många, eller ska redaktören välja enskilda poster, är ett CMS med riktiga referensfält rätt verktyg.",
        },
        {
          type: "p",
          text: "Läs också [låt kunden redigera en Next.js-sajt](/guider/lat-kunden-redigera-nextjs) för hela kopplingen från fält till sajt, och [jämförelserna](/jamfor) om du väger flera CMS mot varandra.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Behöver jag en databas för att kunden ska kunna lägga till medarbetare?",
      a: "Nej. Ett headless CMS eller ett Git-baserat CMS lagrar posterna åt dig, och sajten hämtar dem via API eller läser filerna vid bygget. Du deklarerar bara fälten.",
    },
    {
      q: "Vad är en innehållstyp?",
      a: "En innehållstyp är en sorts innehåll med egna fält, till exempel medarbetare med namn, titel och bild. Varje medarbetare blir en post som kunden fyller i. I sitecms kallas det en samling.",
    },
    {
      q: "Kan kunden skapa nya fält själv?",
      a: "Det beror på CMS:et. I vissa skapar en administratör fälten i ett gränssnitt, i andra deklareras de i kod. I sitecms deklareras samlingar och fält i koden, så att sajten alltid vet hur varje fält ska visas, och kunden fyller i poster.",
    },
    {
      q: "Är JSON i repot ett dåligt alternativ?",
      a: "Nej, inte om du själv gör ändringarna och de är sällsynta. Det blir dyrt först när kunden mejlar varje ändring till dig. Då är ett formulär för kunden billigare i längden.",
    },
    {
      q: "Hur många poster kan en samling ha i sitecms?",
      a: `Upp till ${LIMITS.entries} poster per samling och ${LIMITS.collections} samlingar per sajt. API:t lämnar ut högst 200 poster per anrop, och resten hämtas med offset.`,
    },
  ],
  sources: [
    { title: "Decap CMS – Overview", url: "https://decapcms.org/docs/intro/" },
    { title: "Keystatic – Installing Keystatic with Astro", url: "https://keystatic.com/docs/installation-astro" },
    { title: "Payload – Installation", url: "https://payloadcms.com/docs/getting-started/installation" },
  ],
  related: ["lat-kunden-redigera-nextjs", "valja-cms-at-kund-astro-nuxt-sveltekit", "overlamna-hemsida-till-kund"],
  seeAlso: [
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper i sitecms" },
    { href: "/for/redovisningsbyra", label: "Exempel: medarbetare på en redovisningsbyrås sajt" },
    { href: "/jamfor", label: "sitecms jämfört med andra CMS" },
  ],
  cta: "utvecklare",
};

export default guide;
