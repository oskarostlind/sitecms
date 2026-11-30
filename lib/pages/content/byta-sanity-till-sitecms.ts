import { INIT_CMD } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "byta/sanity-till-sitecms",
  title: "Flytta från Sanity till sitecms",
  h1: "Flytta från Sanity till sitecms: steg, begränsningar och när du bör stanna",
  description:
    "Så flyttar du en liten Next.js-sajt från Sanity till sitecms: kartlägg schemat, exportera data, byt GROQ mot getContent, ta bort Studio. Och när du bör stanna.",
  eyebrow: "Byta CMS",
  schema: "Article",
  answer: `Du kan flytta en liten Next.js-sajt från Sanity till sitecms om innehållet är sidor med fält, inlägg och tjänster. Det finns ingen automatisk import: du exporterar datasetet, deklarerar fälten i \`sitecms.config.ts\`, byter GROQ-frågorna mot \`getContent()\` och flyttar texter och bilder för hand. Har du egna innehållstyper eller flera språk bör du stanna.`,
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "ska-du-flytta",
      heading: "Ska du flytta från Sanity alls?",
      blocks: [
        {
          type: "p",
          text: "sitecms har fasta byggstenar: sidor med fält, inlägg och tjänster. Passar ditt innehåll in är bytet rimligt, särskilt om kunden tycker Studion är för stor eller om du vill ha ett fast pris per sajt. Stanna kvar om något av detta stämmer:",
        },
        {
          type: "ul",
          items: [
            "Du har egna innehållstyper med relationer mellan dem.",
            "Sajten finns på flera språk. sitecms stöder inte flera språkversioner.",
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
            ["Egna dokumenttyper, referenser, flera språk", "Finns inte. Stanna kvar i Sanity"],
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
            "**Deklarera sidor och fält** i `sitecms.config.ts` med nuvarande text som `default`.",
            "**Byt hämtningen.** Ersätt GROQ-frågorna med `getContent()` och hjälparna `text()`, `image()` och `block()` från `sitecms-next`, och `getPosts()` och `getPost()` för inlägg.",
            "**Flytta bilder och inlägg.** Ladda upp bilder till mediabiblioteket och lägg in inläggen i panelen. Det finns ingen import från Sanity.",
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
      a: "Nej. Du exporterar datasetet som säkerhetskopia och underlag, men innehållet flyttas för hand: texter via `default` i `sitecms.config.ts`, bilder och inlägg via panelen.",
    },
    {
      q: "Vad händer med Portable Text?",
      a: "sitecms richtext-block är Markdown. Brödtext i Portable Text måste konverteras till Markdown, för hand eller med ett eget skript. sitecms har ingen konvertering inbyggd.",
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
  ],
  cta: {
    title: "Prova med en kopia av sajten",
    text: "30 dagar gratis och inget kort. Bygg sajten mot sitecms på en gren och jämför innan du byter.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
