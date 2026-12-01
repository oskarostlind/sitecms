import { npmPostsSnippet, npmSeoSnippet } from "../../integration-snippets";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "docs/seo-falt-fran-cms-generatemetadata",
  title: "SEO-fält från CMS i generateMetadata",
  h1: "Hur använder jag SEO-fält från ett CMS i generateMetadata?",
  description:
    "Hämta SEO-titel, beskrivning och delningsbild per sida från sitecms och använd dem i Next.js generateMetadata, så att kunden kan ändra dem själv utan ny deploy.",
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Hämta innehållet med \`getContent()\`, läs sidans SEO-fält med \`seo(content, "sida")\` och returnera dem från \`generateMetadata\`. Du får \`title\`, \`description\` och \`ogImage\`, eller \`null\` om kunden inte fyllt i något. Kunden ändrar dem i panelen under SEO, och ändringen syns utan ny deploy när hen sparar, eller publicerar om sajten har utkastläge.`,
  published: "2026-11-30",
  modified: "2026-12-01",
  sections: [
    {
      id: "enkelt",
      heading: "Hur ser det ut i en sida?",
      blocks: [
        { type: "code", lang: "tsx", filename: "app/page.tsx", code: npmSeoSnippet() },
        {
          type: "p",
          text: "`seo(content, \"home\")` returnerar `{ title, description, ogImage }` eller `null`. Använd `?? undefined` så att Next.js faller tillbaka på värden från en överordnad layout när fältet är tomt.",
        },
        {
          type: "p",
          text: "Enligt Next.js dokumentation memoiseras `fetch`-anrop i `generateMetadata` över sidan, så att hämta innehållet både där och i själva sidan ger inte två anrop till sitecms för samma data.",
        },
      ],
    },
    {
      id: "inlagg",
      heading: "Hur gör jag det för inlägg?",
      blocks: [
        {
          type: "p",
          text: "Inlägg har egen titel och ingress. Använd `getPost(slug)` i `generateMetadata` och i sidan, och returnera `title` och `excerpt` från inlägget. `getPost` returnerar `null` när inlägget saknas eller inte är publicerat, så anropa `notFound()` i det fallet.",
        },
        {
          type: "code",
          lang: "tsx",
          filename: "app/nyheter/[slug]/page.tsx",
          code: `import type { Metadata } from "next";
import { getPost } from "sitecms-next";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  return { title: post.title, description: post.excerpt ?? undefined };
}`,
        },
        { type: "p", text: "Själva sidan för inlägget ser ut så här:" },
        { type: "code", lang: "tsx", filename: "app/nyheter/[slug]/page.tsx", code: npmPostsSnippet() },
      ],
    },
    {
      id: "vad-kunden-ser",
      heading: "Vad kan kunden ändra?",
      blocks: [
        {
          type: "p",
          text: "Per sida kan kunden ändra SEO-titel och beskrivning i panelen, och sidan får en SEO-poäng som visar vad som saknas. Du bestämmer vilka sidor som finns och läser fälten i koden. Ger du `seo()` en sida som saknas får du `null`.",
        },
        {
          type: "p",
          text: "Har sajten [flera språk](/docs/flera-sprak-locale-api) översätts SEO-titel och beskrivning per språk: hämta med `getContent({ locale })`, så ger `seo()` språkets värden med fallback till standardspråket. Delningsbilden delas mellan språken. Samma `seo()` finns i paketen för Astro, Nuxt, SvelteKit och ren JavaScript.",
        },
        {
          type: "tip",
          title: "Sätt en rimlig fallback",
          text: "Ge sidan en egen titel i koden som fallback för fallet att kunden inte fyllt i något, så att `<title>` aldrig blir tom.",
        },
      ],
    },
    {
      id: "canonical",
      heading: "Vad ansvarar jag fortfarande för?",
      blocks: [
        {
          type: "ul",
          items: [
            "Canonical, hreflang och strukturerad data (JSON-LD) sätter du i koden. De kommer inte från sitecms.",
            "Sitemap och robots hanteras av dig, till exempel med `app/sitemap.ts` och `app/robots.ts`.",
            "Delningsbilden (`ogImage`) kommer från panelen, men du avgör hur den används i `openGraph`.",
          ],
        },
        {
          type: "p",
          text: "Läs mer om SEO för kundsajter i [guiden om att låta kunden redigera en Next.js-sajt](/guider/lat-kunden-redigera-nextjs).",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur använder jag SEO-fält från ett CMS i Next.js?",
      a: "Hämta innehållet med `getContent()`, läs `seo(content, \"sida\")` och returnera `title`, `description` och `ogImage` från `generateMetadata`.",
    },
    {
      q: "Vad händer om kunden inte har fyllt i något?",
      a: "Då returnerar `seo()` `null` eller tomma fält. Använd `?? undefined` och ha en fallback i koden så att sidan inte blir utan titel.",
    },
    {
      q: "Dubbleras anropen till sitecms?",
      a: "Nej. Enligt Next.js dokumentation memoiseras `fetch` mellan `generateMetadata` och sidan, så samma data hämtas inte två gånger.",
    },
    {
      q: "Kan kunden ändra canonical eller strukturerad data?",
      a: "Nej, de sätter du i koden. Kunden ändrar SEO-titel och beskrivning per sida.",
    },
  ],
  sources: [
    { title: "Next.js – generateMetadata", url: "https://nextjs.org/docs/app/api-reference/functions/generate-metadata" },
  ],
  related: [
    { href: "/docs", label: "Fullständig dokumentation" },
    { href: "/docs/lagga-till-cms-i-nextjs", label: "Lägga till ett CMS i en befintlig Next.js-sajt" },
    { href: "/docs/revalidera-innehall-utan-deploy", label: "Revalidera innehåll utan ny deploy" },
    { href: "/guider/lat-kunden-redigera-nextjs", label: "Låt kunden redigera en Next.js-sajt" },
  ],
  cta: {
    title: "Låt kunden äga sina SEO-fält",
    text: "30 dagar gratis och inget kort. SEO per sida ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/priser", label: "Se priser" },
  },
};

export default page;
