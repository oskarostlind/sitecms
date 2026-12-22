import type { CompareEntry } from "../types";
import { LIMITS } from "../../site-facts";
import { US } from "../us";

const entry: CompareEntry = {
  slug: "contentful",
  name: "Contentful",
  title: "sitecms eller Contentful",
  h1: "sitecms eller Contentful: vilket CMS passar en liten sajt?",
  description:
    "Contentful eller sitecms? Prismodell med användning och tillägg mot fast pris per sajt, flera språk, förhandsvisning och när Contentful passar bättre.",
  published: "2026-11-30",
  modified: "2026-12-22",
  reviewed: "2026-11-30",
  answer:
    "Välj Contentful om du bygger för en större organisation med många redaktörer, innehåll i flera kanaler och krav på arbetsflöden och support. Välj sitecms om du har en liten sajt och vill ha en enkel panel med utkast, versionshistorik, flera språk och egna roller till ett fast pris per sajt. Contentful är en företagsplattform, sitecms är ett verktyg för småföretagssajter.",
  summary:
    "Headless CMS som tjänst, med en gratisplan, en betald mellanplan och Enterprise, och med användningsbaserade gränser på anrop och bandbredd.",
  pricingModel:
    "Plattformsplaner med tak på användare, språk och användning, där betalplanerna tillåter överskridande mot avgift. Tillägg som extra utrymmen och AI-funktioner prissätts separat.",
  bestFor: "Större organisationer med flera team, innehåll i många kanaler och krav på arbetsflöden och support.",
  officialUrl: "https://www.contentful.com/",
  pricingUrl: "https://www.contentful.com/pricing/",
  rows: [
    {
      aspect: "Vad det är",
      them: "Headless CMS som tjänst, byggt för innehåll som ska användas i många kanaler.",
      us: US.type,
    },
    {
      aspect: "Prismodell",
      them: "Plattformsplaner med tak på användare, språk och API-användning. Gratisplanen har hårda tak, betalplanerna kan överskridas mot avgift. Se deras prissida för belopp.",
      us: US.pricing,
    },
    {
      aspect: "Hur redaktören arbetar",
      them: "Innehåll modelleras som innehållstyper och poster. Redaktören arbetar i Contentfuls webbapp.",
      us: US.edit,
    },
    {
      aspect: "Förhandsvisning",
      them: "Live preview och live updates, dokumenterat även för Next.js App Router, men det har kända begränsningar i hur data hämtas.",
      us: US.preview,
    },
    {
      aspect: "Next.js",
      them: "Dokumenterad integration, men du bygger själv hämtning, cache och förhandsvisning.",
      us: US.nextjs,
    },
    {
      aspect: "Flera språk",
      them: "Inbyggt: lokalisering på fältnivå, flera språkversioner av samma post. Antalet språk begränsas av plan.",
      us: US.i18n,
    },
    {
      aspect: "Flexibilitet",
      them: "Hög. Egna innehållstyper och relationer.",
      us: US.model,
    },
  ],
  chooseThem: [
    "Innehållet ska modelleras med relationer mellan innehållstyper.",
    "Många redaktörer och flera team ska samarbeta, med arbetsflöden och roller.",
    "Innehållet ska användas på flera ställen, inte bara på en sajt.",
    "Organisationen kräver support och tjänstenivåavtal.",
    "Redaktörerna behöver ett gränssnitt på något annat språk än svenska eller engelska.",
  ],
  chooseUs: [
    "Det är en liten företagssajt byggd i Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.",
    "Du vill ha flera språk utan att antalet språk styrs av planen.",
    "Du vill ha en färdig panel i stället för att modellera innehåll från noll.",
    "Du vill ha ett fast, lågt pris per sajt och obegränsat antal redaktörer.",
  ],
  sections: [],
  faq: [
    {
      q: "Är Contentful gratis?",
      a: "Det finns en gratisplan med hårda tak på användare, språk och API-anrop, enligt deras prissida. Betalplanerna har andra tak och kan överskridas mot avgift. Kontrollera aktuella siffror hos Contentful.",
    },
    {
      q: "Är Contentful för stort för en liten sajt?",
      a: "Det kan fungera tekniskt, men det är byggt för större behov. För en liten sajt med få sidor får du ofta mer flexibilitet och mer att sätta upp än du behöver.",
    },
    {
      q: "Har sitecms stöd för flera språk som Contentful?",
      a: `Ja, [upp till ${LIMITS.locales} språk per sajt](/funktioner/flera-sprak) i alla planer, med översättning fält för fält och standardspråket som reserv. Contentful har också lokalisering på fältnivå, där antalet språk begränsas av planen. Behöver du fler än ${LIMITS.locales} språk passar sitecms inte.`,
    },
    {
      q: "Vad kostar sitecms jämfört med Contentful?",
      a: "Priserna bygger på olika modeller. sitecms har ett fast pris per konto efter antal sajter, och Contentful har plattformsplaner med användningsgränser. Jämför mot er faktiska användning på Contentfuls prissida.",
    },
  ],
  sources: [
    { title: "Contentful – Pricing", url: "https://www.contentful.com/pricing/" },
    { title: "Contentful – Live updates", url: "https://www.contentful.com/developers/docs/tutorials/preview/live-updates" },
    { title: "Contentful – Locales", url: "https://www.contentful.com/developers/docs/concepts/locales/" },
  ],
};

export default entry;
