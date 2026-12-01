import { TRIAL_DAYS } from "../../billing/plans";
import { INIT_CMD, LIMITS, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "byta/sanity-till-sitecms",
  title: "Flytta från Sanity till sitecms",
  h1: "Flytta från Sanity till sitecms: steg, begränsningar och när du bör stanna",
  description:
    "Så flyttar du en liten Next.js-sajt från Sanity till sitecms: kartlägg schemat, exportera data, byt GROQ mot getContent, ta bort Studio. Och när du bör stanna.",
  eyebrow: "Byta CMS",
  schema: "Article",
  answer: `Du kan flytta en liten Next.js-sajt från Sanity till sitecms om innehållet är sidor med fält, inlägg, tjänster och listor utan referenser. Det finns ingen automatisk import: du exporterar datasetet, deklarerar fälten och samlingarna i \`sitecms.config.ts\`, byter GROQ-frågorna mot \`getContent()\` och \`getEntries()\` och flyttar innehållet för hand. Har du referenser mellan dokumenttyper bör du stanna.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "ska-du-flytta",
      heading: "Ska du flytta från Sanity alls?",
      blocks: [
        {
          type: "p",
          text: `sitecms har sidor med fält, inlägg, tjänster och [egna innehållstyper](/funktioner/egna-innehallstyper) (samlingar, upp till ${LIMITS.collections} per sajt med ${LIMITS.fields} fält var). Det har också [utkast](/funktioner/utkast-och-publicering), [versionshistorik](/funktioner/versionshistorik), [upp till ${LIMITS.locales} språk](/funktioner/flera-sprak) och [egna roller](/funktioner/roller-och-behorigheter). Passar ditt innehåll in är bytet rimligt, särskilt om kunden tycker Studion är för stor eller om du vill ha ett fast pris per sajt. Stanna kvar om något av detta stämmer:`,
        },
        {
          type: "ul",
          items: [
            "Dina dokumenttyper har referenser till varandra. sitecms har inga relationer mellan innehållstyper.",
            "Du behöver olika adresser per språk för samma dokument, eller översatta valalternativ. I sitecms delas adressen (slug) mellan språken och etiketterna i valfält översätts inte.",
            "Du har nästlade objekt eller listor inuti ett dokument. Ett fält i sitecms har ett värde.",
            "Redaktörerna använder Sanitys visuella redigering och arbetsflöden mycket.",
            "Samma innehåll används på flera ställen än den här sajten.",
          ],
        },
        {
          type: "p",
          text: "Se [sitecms eller Sanity](/jamfor/sanity) för en jämförelse punkt för punkt.",
        },
      ],
    },
    {
      id: "kartlagg",
      heading: "Hur översätter du Sanity-schemat till sitecms-fält?",
      blocks: [
        {
          type: "table",
          caption: "Översättningen är manuell. Den visar vad som brukar passa och vad som inte gör det.",
          head: ["I Sanity", "I sitecms"],
          rows: [
            ["Dokument för en sida (singleton)", "En sida i `sitecms.config.ts` med `blocks`"],
            ["Fält av typen `string` eller `text`", "Block av typen `text`"],
            ["Brödtext (Portable Text)", "Block av typen `richtext`, som är Markdown. Texten måste konverteras till Markdown för hand"],
            ["Bild med alt-text", "Block av typen `image` (bild-URL och alt-text)"],
            ["Dokumenttyp för inlägg", "Inlägg i panelen"],
            ["Tjänst eller prislista", "Tjänster med priser i panelen"],
            ["Egen dokumenttyp utan referenser, till exempel medarbetare", "En samling under `collections` i `sitecms.config.ts`"],
            ["Fält av typen `number`, `boolean`, `date`, `url`, eller `string` med `options`", "Samlingsfält av typen `number`, `boolean`, `date`, `url` respektive `select`"],
            ["Översatta fält (fältnivå)", `Översättningar per språk i panelen, upp till ${LIMITS.locales} språk, hämtade med \`locale\``],
            ["Referenser, nästlade objekt och arrayer av objekt", "Finns inte. Stanna kvar i Sanity eller förenkla modellen"],
          ],
        },
      ],
    },
    {
      id: "steg",
      heading: "Hur flyttar du steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Exportera datasetet som säkerhetskopia.** Sanitys CLI exporterar med `npx sanity@latest datasets export production production.tar.gz`. Enligt Sanitys dokumentation innehåller arkivet `data.ndjson`, `assets.json` samt mapparna `images/` och `files/`. Behåll det tills bytet är klart.",
            "**Läs igenom `data.ndjson`** och lista varje dokument och fält som sajten visar. Det är underlaget för din config.",
            `**Koppla sitecms.** Skapa en sajt i panelen och kör \`${INIT_CMD}\` i projektet.`,
            "**Deklarera sidor, fält och samlingar** i `sitecms.config.ts` med nuvarande text som `default`.",
            "**Byt hämtningen.** Ersätt GROQ-frågorna med `getContent()` och hjälparna `text()`, `image()` och `block()` från `sitecms-next`, `getPosts()` och `getPost()` för inlägg och `getEntries()` och `getEntry()` för samlingar. Har sajten flera språk skickar du med `locale`.",
            "**Flytta bilder, inlägg och poster.** Ladda upp bilder till mediabiblioteket och lägg in inlägg och poster i panelen, och översättningarna per språk. Det finns ingen import från Sanity.",
            "**Byt förhandsvisningen.** Ta bort Sanitys Presentation-koppling, lägg `<SitecmsPreview />` i layouten och märk elementen med `editable()`. Se [live-förhandsgranskning i Next.js](/docs/live-forhandsgranskning-nextjs).",
            "**Ta bort Sanity** först när sajten körs mot sitecms och kunden har testat att redigera. Då kan Studio-routen, `next-sanity`-paketet och miljövariablerna bort.",
          ],
        },
        {
          type: "code",
          lang: "tsx",
          filename: "app/page.tsx",
          code: `// Före: next-sanity
// const page = await client.fetch(groq\`*[_type == "home"][0]{ title, intro }\`);

// Efter: sitecms-next
import { getContent, text } from "sitecms-next";

export default async function Home() {
  const content = await getContent();
  return <h1>{text(content, "home", "hero.title", "Välkommen")}</h1>;
}`,
        },
        {
          type: "warning",
          title: "Bilder",
          text: "Exporten innehåller bildfilerna. Ladda upp dem i sitecms mediabibliotek i stället för att peka kvar på Sanitys CDN, så att sajten inte beror på Sanity när du har tagit bort det.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Finns det en import från Sanity till sitecms?",
      a: "Nej. Du exporterar datasetet som säkerhetskopia och underlag, men innehållet flyttas för hand: texter via `default` i `sitecms.config.ts`, bilder, inlägg och poster via panelen.",
    },
    {
      q: "Vad händer med Portable Text?",
      a: "sitecms richtext-block är Markdown. Brödtext i Portable Text måste konverteras till Markdown, för hand eller med ett eget skript. sitecms har ingen konvertering inbyggd.",
    },
    {
      q: "Har sitecms utkast och flera språk som Sanity?",
      a: `Ja, i enklare form. Med utkastläge sparas ändringar som utkast och publiceras eller schemaläggs, och varje publicering kan återställas från historiken. En sajt kan ha upp till ${LIMITS.locales} språk med översättning fält för fält. Det som saknas är referenser mellan dokumenttyper, GROQ och Sanitys visuella redigering.`,
    },
    {
      q: "Kan jag köra Sanity och sitecms parallellt under bytet?",
      a: "Ja, så länge sajten läser från ett av dem i taget. Det tryggaste är att bygga sajten mot sitecms på en separat gren, testa och byta först när allt stämmer.",
    },
    {
      q: "Vad kostar sitecms jämfört med Sanity?",
      a: "Modellerna skiljer sig: sitecms har ett fast pris per konto efter antal sajter, Sanity räknar bland annat per användarplats och användning. Se [priser](/priser) och Sanitys prissida och räkna på er användning.",
    },
  ],
  sources: [
    { title: "Sanity – Exporting data", url: "https://www.sanity.io/docs/content-lake/exporting-data" },
    { title: "Sanity – Importing data", url: "https://www.sanity.io/docs/content-lake/importing-data" },
  ],
  related: [
    { href: "/jamfor/sanity", label: "sitecms eller Sanity", note: "Ärlig jämförelse." },
    { href: "/byta/hardkodad-nextjs-till-redigerbar", label: "Från hårdkodad Next.js-sajt till redigerbar" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
    { href: "/docs/live-forhandsgranskning-nextjs", label: "Live-förhandsgranskning i Next.js" },
    { href: "/docs/hamta-egna-innehallstyper-api", label: "Hämta egna innehållstyper från API:t" },
  ],
  cta: {
    title: "Prova med en kopia av sajten",
    text: `${TRIAL_PHRASE}. Bygg sajten mot sitecms på en gren och jämför innan du byter.`,
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
