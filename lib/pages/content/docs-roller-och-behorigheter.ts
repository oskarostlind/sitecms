import { LIMITS } from "../../site-facts";
import { FIXED_ROLE_LABELS, OWNER_CAPABILITY_LABELS, PERMISSION_INFO, PERMISSION_KEYS } from "../../permissions";
import type { ContentPage } from "../types";

const ownerThings = Object.values(OWNER_CAPABILITY_LABELS)
  .map(([label]) => label.charAt(0).toLowerCase() + label.slice(1))
  .join(", ");

const page: ContentPage = {
  slug: "docs/roller-och-behorigheter",
  title: "Roller och behörigheter för utvecklare",
  h1: "Vilka behörigheter finns i sitecms, och vad betyder roller för utvecklaren?",
  description: `Ägare, redaktör och upp till ${LIMITS.roles} egna roller av ${LIMITS.permissions} behörigheter: vad varje behörighet ger, vad som alltid är ägarens och vad roller betyder för API-nyckeln.`,
  eyebrow: "Dokumentation",
  schema: "Article",
  answer: `Varje sajt har rollerna ${FIXED_ROLE_LABELS.owner[0]} och ${FIXED_ROLE_LABELS.editor[0]}, och ägaren kan skapa upp till ${LIMITS.roles} egna roller av ${LIMITS.permissions} behörigheter, till exempel en roll som bara får skriva inlägg och spara utkast. Roller gäller bara panelen. API-nyckeln påverkas inte och läser allt publicerat innehåll, så den hör hemma på servern.`,
  published: "2026-12-01",
  modified: "2026-12-01",
  sections: [
    {
      id: "fasta",
      heading: "Vilka roller finns från början?",
      blocks: [
        {
          type: "ul",
          items: [
            `**${FIXED_ROLE_LABELS.owner[0]}** har allt, även det som aldrig går att ge en egen roll: ${ownerThings}.`,
            `**${FIXED_ROLE_LABELS.editor[0]}** har alla ${LIMITS.permissions} behörigheter nedan. Befintliga redaktörer märker alltså ingen skillnad.`,
            `**Egna roller**: högst ${LIMITS.roles} per sajt. Ägaren skapar dem under Roller i panelen och väljer roll när en medlem bjuds in eller byter roll.`,
          ],
        },
      ],
    },
    {
      id: "behorigheter",
      heading: `Vilka är de ${LIMITS.permissions} behörigheterna?`,
      blocks: [
        {
          type: "table",
          head: ["Nyckel", "I panelen", "Ger rätt att"],
          rows: PERMISSION_KEYS.map((key) => [`\`${key}\``, PERMISSION_INFO[key].label[0], PERMISSION_INFO[key].description[0]]),
        },
        {
          type: "p",
          text: "`pages.edit` och `collections.edit` kan gälla alla sidor respektive samlingar eller bara valda. Valet sparas med sidans slug och samlingens nyckel från `sitecms.config`. Byter du en slug eller nyckel behöver ägaren välja den på nytt i rollen.",
        },
      ],
    },
    {
      id: "publicera",
      heading: "Vad gör en roll utan rätt att publicera?",
      blocks: [
        {
          type: "p",
          text: "Med utkastläge sparar den utkast och kan trycka Begär publicering. De som får publicera ser begäran i översikten och får ett mejl, högst ett per innehåll och timme och högst 10 per användare och timme. Utan utkastläge skulle varje sparning gå live, så då krävs publiceringsrätt även för att spara; rollformuläret varnar för det.",
        },
        {
          type: "p",
          text: "Att ta bort ett publicerat inlägg eller en publicerad post, avpublicera och ändra ordningen på poster syns direkt på sajten och kräver därför också publiceringsrätt. Se [utkast och förhandsgranskning](/docs/utkast-och-forhandsgranskning).",
        },
      ],
    },
    {
      id: "utvecklaren",
      heading: "Vad betyder roller för mig som utvecklare?",
      blocks: [
        {
          type: "ul",
          items: [
            "Ingenting i koden. API-nyckeln, webhooken och de publicerade svaren påverkas inte av vilka roller sajten har.",
            "Förhandsgranskningen följer rollen: den visar utkast bara för de sidor som den inloggades roll får redigera, och övriga sidor som de är publicerade.",
            "API-nyckeln läser allt publicerat innehåll och kan synka strukturen. Använd den bara på servern och lägg den aldrig i webbläsaren.",
            "Integration, API-nycklar och sidor och fält (struktur) är ägarens. Du som bygger sajten bör alltså vara ägare, eller få nyckeln av ägaren.",
            "Välj stabila slugs för sidor och nycklar för samlingar, eftersom roller som gäller valda sidor eller samlingar pekar på dem.",
          ],
        },
        {
          type: "table",
          head: ["Exempel på roll", "Behörigheter"],
          rows: [
            ["Skribent", "`posts.edit` (utan `content.publish`): skriver inlägg och begär publicering"],
            ["Säljare", "`quotes.view` och `quotes.manage`: läser och hanterar offertförfrågningar"],
            ["Ansvarig för personalsidan", "`pages.edit` för en sida och `collections.edit` för samlingen `medarbetare`, plus `content.publish`"],
          ],
        },
      ],
    },
  ],
  faq: [
    {
      q: "Hur många egna roller kan en sajt ha?",
      a: `Högst ${LIMITS.roles}, byggda av ${LIMITS.permissions} behörigheter. Gränsen är densamma i alla planer.`,
    },
    {
      q: "Kan en egen roll ändra inställningar eller bjuda in medlemmar?",
      a: `Nej. Det här är alltid ägarens: ${ownerThings}.`,
    },
    {
      q: "Påverkar roller API:t?",
      a: "Nej. Roller styr vad en person får göra i panelen. API-nyckeln läser allt publicerat innehåll oavsett roller.",
    },
    {
      q: "Kan en roll bara få redigera en viss sida?",
      a: "Ja. `pages.edit` kan begränsas till valda sidor och `collections.edit` till valda samlingar.",
    },
  ],
  related: [
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter" },
    { href: "/docs#roller", label: "Roller i den fullständiga dokumentationen" },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och förhandsgranskning" },
    { href: "/for-byraer", label: "För byråer" },
  ],
  cta: {
    title: "Ge varje person rätt behörighet",
    text: "30 dagar gratis och inget kort. Egna roller ingår i alla planer.",
    primary: { href: "/signup", label: "Prova 30 dagar gratis" },
    secondary: { href: "/docs", label: "Dokumentation" },
  },
};

export default page;
