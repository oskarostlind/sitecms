import { TRIAL_DAYS } from "../../billing/plans";
import { frameworkList, INIT_CMD, LIMITS, TRIAL_PHRASE } from "../../site-facts";
import type { GuideBlock, GuideFaq, GuideSection } from "../../guides/types";
import type { ContentPage, RelatedLink } from "../types";

/**
 * Branschsidor: /for/<slug>. Samma struktur på alla: vad man typiskt vill ändra,
 * exempel på fält, branschens särskilda behov, vad sitecms inte gör och FAQ.
 * Inga påhittade kunder, omdömen eller siffror. Det enda kundcaset som får
 * nämnas är JJ Bygg & Entreprenad, med formuleringen från startsidan.
 */

type Field = { key: string; label: string; type: "text" | "richtext" | "image"; example: string };

function configExample(pages: { slug: string; title: string; fields: Field[] }[]): string {
  const block = (f: Field) =>
    `        { key: "${f.key}", ${f.type === "text" ? "" : `type: "${f.type}", `}label: "${f.label}" },`;
  return `import { defineConfig } from "sitecms-next";

export default defineConfig({
  pages: [
${pages
  .map(
    (p) => `    {
      slug: "${p.slug}",
      title: "${p.title}",
      blocks: [
${p.fields.map(block).join("\n")}
      ],
    },`,
  )
  .join("\n")}
  ],
});`;
}

function industry(o: {
  slug: string;
  title: string;
  h1: string;
  description: string;
  who: string;
  answer: string;
  change: string[];
  pages: { slug: string; title: string; fields: Field[] }[];
  special: { id: string; heading: string; blocks: GuideBlock[] };
  /** Extra avsnitt efter `special`, t.ex. samlingar, språk eller roller för branschen. */
  extra?: GuideSection[];
  caseBlock?: GuideBlock[];
  notDo: string[];
  faq: GuideFaq[];
  related: RelatedLink[];
}): ContentPage {
  const allFields = o.pages.flatMap((p) => p.fields.map((f) => ({ ...f, page: p.slug })));
  return {
    slug: `for/${o.slug}`,
    title: o.title,
    h1: o.h1,
    description: o.description,
    eyebrow: "Branscher",
    schema: "Article",
    answer: o.answer,
    published: "2026-11-30",
    modified: "2026-12-01",
    sections: [
      {
        id: "andra-sjalv",
        heading: `Vad vill ${o.who} ändra själva på hemsidan?`,
        blocks: [
          { type: "ul", items: o.change },
          {
            type: "p",
            text: "Det är sådant som ändras ofta och som annars blir ett mejl till den som byggde sajten. Med sitecms fyller kunden i fält i en panel, och ändringen syns på sajten inom sekunder när kunden sparar, eller publicerar om sajten har [utkastläge](/funktioner/utkast-och-publicering). Layouten kan kunden inte ändra, och varje publicerad version går att [återställa](/funktioner/versionshistorik).",
          },
        ],
      },
      {
        id: "falt",
        heading: "Vilka fält brukar man deklarera?",
        blocks: [
          {
            type: "table",
            caption: "Förslag på fält. Utvecklaren väljer själv sidor, nycklar och etiketter i `sitecms.config.ts`.",
            head: ["Sida", "Fält (nyckel)", "Typ", "Exempel på innehåll"],
            rows: allFields.map((f) => [f.page, `${f.label} (\`${f.key}\`)`, `\`${f.type}\``, f.example]),
          },
          { type: "code", lang: "ts", filename: "sitecms.config.ts", code: configExample(o.pages) },
          {
            type: "p",
            text: `Sidornas fälttyper är \`text\`, \`richtext\` (Markdown) och \`image\` (bild med alt-text). Texterna du skriver som \`default\` är det som står på sajten tills kunden ändrar något. Exemplet är för Next.js. Paketen för Astro, Nuxt, SvelteKit och ren JavaScript har samma \`defineConfig\`. Koppla sajten med \`${INIT_CMD}\` eller ramverkets motsvarighet, se [ramverk](/funktioner/ramverk) och [dokumentationen](/docs).`,
          },
        ],
      },
      { id: o.special.id, heading: o.special.heading, blocks: o.special.blocks },
      ...(o.extra ?? []),
      ...(o.caseBlock ? [{ id: "kundcase", heading: "Finns det något kundcase i branschen?", blocks: o.caseBlock }] : []),
      {
        id: "begransningar",
        heading: `Vad gör sitecms inte för ${o.who}?`,
        blocks: [{ type: "ul", items: o.notDo }],
      },
    ],
    faq: o.faq,
    related: o.related,
    cta: {
      title: "Prova på en riktig sajt",
      text: `${TRIAL_PHRASE}. Koppla sajten med ett kommando och bjud in kunden som redaktör.`,
      primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
      secondary: { href: "/priser", label: "Se priser" },
    },
  };
}

const common: RelatedLink[] = [
  { href: "/for-foretag", label: "För företag", note: "Hur det fungerar för dig som äger sajten." },
  { href: "/for-utvecklare", label: "För utvecklare", note: "Hur du kopplar en sajt." },
  { href: "/funktioner", label: "Alla funktioner", note: "Utkast, historik, språk, samlingar och roller." },
  { href: "/priser", label: "Priser" },
];

/** "Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript" */
const FW = frameworkList();

export const JJ_CASE =
  "JJ Bygg & Entreprenad (Boden och Luleå) hämtar sidtexter, bilder, tjänster och SEO från sitecms. Enligt startsidan uppdaterar de rubriker, tjänstebeskrivningar och bilder själva i panelen, och ändringen syns på [jjbyggboden.se](https://www.jjbyggboden.se) inom en minut.";

export const BYGGFORETAG = industry({
  slug: "byggforetag",
  title: "CMS för byggföretag med egen sajt",
  h1: "CMS för byggföretag: ändra tjänster, bilder och offertformulär själv",
  description:
    "Så låter du ett byggföretag ändra tjänster, referensprojekt och bilder på sin egen sajt och ta emot offertförfrågningar med bilder i panelen. Fält och FAQ.",
  who: "byggföretag",
  answer: `Ett byggföretag vill oftast ändra tjänstebeskrivningar, referensprojekt, projektbilder och kontaktuppgifter utan att ringa utvecklaren. Med sitecms fyller de i fält och lägger upp projekt i en panel, och sajten uppdateras när de sparar eller publicerar. Offertförfrågningar med bilder tas emot i samma panel. Sajten ska vara byggd i ${FW}.`,
  change: [
    "Tjänstebeskrivningar: vilka jobb ni tar, och hur ni beskriver dem.",
    "Referensprojekt med bilder och alt-texter när ett nytt jobb är klart.",
    "Kontaktuppgifter, telefontider och verksamhetsområde.",
    "Nyheter och inlägg, till exempel om nya tjänster eller en ledig tid.",
    "SEO-titel och beskrivning för sidorna om tjänsterna.",
  ],
  pages: [
    {
      slug: "home",
      title: "Startsida",
      fields: [
        { key: "hero.title", label: "Rubrik", type: "text", example: "Vi bygger om, bygger till och renoverar" },
        { key: "hero.image", label: "Hero-bild", type: "image", example: "Ett färdigt projekt, med alt-text" },
        { key: "intro.body", label: "Ingress", type: "richtext", example: "Några meningar om företaget" },
      ],
    },
    {
      slug: "kontakt",
      title: "Kontakt",
      fields: [
        { key: "phone", label: "Telefon", type: "text", example: "Telefonnummer och telefontid" },
        { key: "area", label: "Verksamhetsområde", type: "text", example: "Orter ni arbetar i" },
      ],
    },
  ],
  special: {
    id: "offertforfragningar",
    heading: "Hur tar ni emot offertförfrågningar med bilder?",
    blocks: [
      {
        type: "p",
        text: "Formuläret på sajten kan skicka förfrågningar till panelen med `submitQuoteRequest()`. Fälten är byggda för offerter: jobbtyp, beskrivning, önskad start, privat eller företag, postnummer, om ROT-avdrag är aktuellt och bilagor (jpg, png, webp, heic eller pdf). Förfrågan kan mejlas till företagets adress. Så sätter du upp det: [offertförfrågningar och kontaktformulär](/docs/offertforfragningar-kontaktformular-nextjs).",
      },
    ],
  },
  extra: [
    {
      id: "referensprojekt",
      heading: "Hur lägger byggföretaget upp referensprojekt?",
      blocks: [
        {
          type: "p",
          text: "Ett okänt antal projekt passar bäst som en [egen innehållstyp](/funktioner/egna-innehallstyper), en samling. Utvecklaren deklarerar den i `sitecms.config.ts`, och företaget får menyraden Referensprojekt där de lägger till ett projekt i taget, sorterar listan och publicerar.",
        },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts (utdrag)",
          code: `collections: [
  {
    key: "projekt",
    label: "Referensprojekt",
    singular: "Projekt",
    titleField: "namn",
    slug: true,
    sortable: true,
    fields: [
      { key: "namn", type: "text", label: "Projekt", required: true },
      { key: "ort", type: "text", label: "Ort" },
      { key: "ar", type: "number", label: "År", integer: true },
      { key: "bild", type: "image", label: "Bild" },
      { key: "beskrivning", type: "richtext", label: "Beskrivning" },
    ],
  },
],`,
        },
        {
          type: "p",
          text: `Sajten hämtar projekten med \`getEntries("projekt")\`. En samling kan ha upp till ${LIMITS.fields} fält och ${LIMITS.entries} poster. Se [hämta egna innehållstyper](/docs/hamta-egna-innehallstyper-api).`,
        },
      ],
    },
  ],
  caseBlock: [
    { type: "p", text: JJ_CASE },
    {
      type: "p",
      text: "Det är det enda kundcaset i branschen vi redovisar, och vi har inga siffror att lägga till utöver det som står på startsidan.",
    },
  ],
  notDo: [
    "Ingen kalkylator eller offertgenerator. Förfrågningarna tas emot, men priset sätter ni själva.",
    "Inget projekt- eller kundregister. Förfrågningarna ligger i panelen i tolv månader och raderas därefter.",
    "Ingen sidbyggare. Utvecklaren äger layouten.",
    "Inga relationer mellan innehållstyper, till exempel mellan ett projekt och en tjänst. Det kopplar utvecklaren ihop i sajtens kod.",
  ],
  faq: [
    {
      q: "Kan ett byggföretag ändra bilderna på sin hemsida själv?",
      a: "Ja. Bilder är ett fältslag med alt-text, och byggföretaget byter dem i panelen. Ändringen syns på sajten när de sparar, eller publicerar om sajten har utkastläge.",
    },
    {
      q: "Kan besökare skicka bilder med sin offertförfrågan?",
      a: "Ja, via `uploadQuoteAttachment()` och `submitQuoteRequest()`. Bilagor kan vara jpg, png, webp, heic eller pdf, högst 10 MB per fil och tio bilagor per förfrågan.",
    },
    {
      q: "Fungerar sitecms om vår sajt är gjord i WordPress?",
      a: `Nej. sitecms är till för sajter byggda i kod med ${FW}. Vill ni byta finns en guide: [från WordPress till Next.js](/byta/wordpress-till-nextjs).`,
    },
    {
      q: "Vad kostar det för ett byggföretag?",
      a: `Priset beror på antal sajter hos kontot, och det finns en plan för en sajt. Aktuella belopp står på [prissidan](/priser). De första ${TRIAL_DAYS} dagarna är gratis utan kort.`,
    },
  ],
  related: [
    { href: "/for/hantverkare", label: "För hantverkare" },
    { href: "/docs/offertforfragningar-kontaktformular-nextjs", label: "Offertförfrågningar till panelen" },
    ...common,
  ],
});

export const HANTVERKARE = industry({
  slug: "hantverkare",
  title: "CMS för hantverkare med egen hemsida",
  h1: "CMS för hantverkare: ändra priser, öppettider och bilder själv",
  description:
    "Så låter du en hantverkare, till exempel elektriker eller målare, ändra tjänster, priser och bilder på sin egen sajt och få förfrågningar i en panel.",
  who: "hantverkare",
  answer: `En hantverkare vill oftast ändra tjänster, prisexempel, telefontider och bilder på färdiga jobb utan att be någon om hjälp. Med sitecms fyller hen i fält i en panel, och sajten uppdateras när hen sparar eller publicerar. Förfrågningar från besökare tas emot i samma panel. Sajten ska vara byggd i ${FW}.`,
  change: [
    "Tjänster och prisexempel, till exempel timpris eller pris per jobbtyp.",
    "Telefontider, semesterstängt och akuta jobb.",
    "Bilder på färdiga jobb, med alt-text.",
    "Aktuella erbjudanden som nyheter eller inlägg.",
    "Kontaktuppgifter och verksamhetsområde.",
  ],
  pages: [
    {
      slug: "home",
      title: "Startsida",
      fields: [
        { key: "hero.title", label: "Rubrik", type: "text", example: "Det du erbjuder, i en mening" },
        { key: "notice", label: "Meddelande", type: "text", example: "Till exempel semesterstängt eller lediga tider" },
        { key: "gallery.image1", label: "Jobbbild 1", type: "image", example: "Ett färdigt jobb, med alt-text" },
      ],
    },
    {
      slug: "kontakt",
      title: "Kontakt",
      fields: [
        { key: "phone", label: "Telefon", type: "text", example: "Nummer och telefontid" },
        { key: "area", label: "Verksamhetsområde", type: "text", example: "Orter ni arbetar i" },
      ],
    },
  ],
  special: {
    id: "tjanster-priser",
    heading: "Hur hanteras tjänster och priser?",
    blocks: [
      {
        type: "p",
        text: "Tjänster med pris är inbyggda i sitecms: titel, beskrivning och pris. Hantverkaren lägger till, ändrar och tar bort dem i panelen, och sajten hämtar listan med `getContent()` (`content.services`). Priset är en fri text, så \"från 590 kr\", \"offert\" eller \"timpris\" går lika bra. Det du skriver där är ditt eget, sitecms räknar inte på det.",
      },
      {
        type: "p",
        text: "För förfrågningar finns offertformuläret med bilagor, se [offertförfrågningar och kontaktformulär](/docs/offertforfragningar-kontaktformular-nextjs).",
      },
    ],
  },
  extra: [
    {
      id: "semester",
      heading: "Kan semesterstängt läggas in i förväg?",
      blocks: [
        {
          type: "p",
          text: "Ja, om sajten har [utkastläge](/funktioner/utkast-och-publicering). Skriv meddelandet och telefontiderna för semestern, spara och klicka på **Schemalägg**. Välj dag och klockslag, så publiceras ändringen då, med några minuters fördröjning. När semestern är slut schemalägger du tillbaka de vanliga tiderna på samma sätt, eller återställer den förra versionen från [historiken](/funktioner/versionshistorik). Läs mer om [schemalagd publicering](/funktioner/schemalagd-publicering).",
        },
      ],
    },
  ],
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för hantverkare på sajten än. Närmast är ett bygg- och entreprenadföretag, som du kan läsa om under [byggföretag](/for/byggforetag).",
    },
  ],
  notDo: [
    "Ingen tidsbokning, kalender eller betalning. Besökare kan skicka en förfrågan, men boka och betala gör de någon annanstans.",
    "Ingen fakturering eller ROT-hantering. Panelen tar emot uppgiften om ROT-avdrag i förfrågan, men beräknar eller hanterar den inte.",
    "Ingen sidbyggare. Utvecklaren äger layouten.",
  ],
  faq: [
    {
      q: "Kan en elektriker eller rörmokare ändra sina priser själv?",
      a: "Ja. Tjänster med pris ändras i panelen, och prisfältet är fri text. Sajten hämtar listan och visar den, om den är kopplad till sitecms.",
    },
    {
      q: "Behöver jag kunna koda för att ändra min hemsida?",
      a: "Nej. Du fyller i fält i en panel. Däremot behöver sajten vara byggd i kod, till exempel i Next.js eller Astro, av en utvecklare som kopplar den. Se [måste jag kunna koda för att ändra min hemsida](/guider/maste-jag-kunna-koda-for-att-andra-min-hemsida).",
    },
    {
      q: "Kan jag ta emot förfrågningar via hemsidan?",
      a: "Ja, formuläret kan skicka förfrågningar med bilder till panelen, och till en e-postadress du anger. Det byggs av utvecklaren i sajten.",
    },
    {
      q: "Är det dyrt för en enskild firma?",
      a: `Det finns en plan för en sajt. Aktuellt pris står på [prissidan](/priser), ingen moms tillkommer och de första ${TRIAL_DAYS} dagarna är gratis utan kort.`,
    },
  ],
  related: [
    { href: "/for/byggforetag", label: "För byggföretag" },
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering" },
    { href: "/guider/schemalagga-inlagg-pa-hemsidan", label: "Schemalägga inlägg och kampanjer" },
    { href: "/guider/uppdatera-priser-pa-hemsidan", label: "Uppdatera priser på hemsidan" },
    { href: "/guider/andra-oppettider-pa-hemsidan", label: "Ändra öppettider på hemsidan" },
    ...common,
  ],
});

export const REDOVISNINGSBYRA = industry({
  slug: "redovisningsbyra",
  title: "CMS för redovisningsbyråer och konsulter",
  h1: "CMS för redovisningsbyråer: ändra tjänster, team och nyheter själv",
  description:
    "Så låter du en redovisningsbyrå ändra tjänster, medarbetare, nyheter och kontaktuppgifter på sin egen sajt själv, utan en utvecklare. Fält, roller och FAQ.",
  who: "redovisningsbyråer",
  answer:
    "En redovisningsbyrå vill oftast ändra tjänstebeskrivningar, medarbetare, nyheter om regeländringar och kontaktuppgifter själva. Med sitecms fyller byrån i fält i en panel, medarbetarna läggs upp som en egen lista, och flera kan redigera utan extra kostnad, med egna roller vid behov. sitecms hanterar inga kunduppgifter, inga dokument och ingen bokföring.",
  change: [
    "Tjänster: bokföring, bokslut, lön, rådgivning och hur ni beskriver dem.",
    "Medarbetare med bild, titel och presentation när någon börjar eller slutar.",
    "Nyheter och inlägg, till exempel om regeländringar eller deadlines.",
    "Kontaktuppgifter, öppettider och kontor.",
    "Priser eller prisexempel per tjänst, om ni visar dem.",
  ],
  pages: [
    {
      slug: "home",
      title: "Startsida",
      fields: [
        { key: "hero.title", label: "Rubrik", type: "text", example: "Vad byrån hjälper till med" },
        { key: "intro.body", label: "Ingress", type: "richtext", example: "Några meningar om byrån" },
      ],
    },
    {
      slug: "om-oss",
      title: "Om oss",
      fields: [
        { key: "team.intro", label: "Inledning om teamet", type: "richtext", example: "Kort text om byrån och teamet" },
        { key: "team.photo", label: "Teambild", type: "image", example: "En bild på teamet, med alt-text" },
      ],
    },
    {
      slug: "kontakt",
      title: "Kontakt",
      fields: [
        { key: "hours", label: "Öppettider", type: "text", example: "Telefon- och besökstider" },
        { key: "address", label: "Adress", type: "text", example: "Kontorets adress" },
      ],
    },
  ],
  special: {
    id: "nyheter",
    heading: "Hur fungerar nyheter om regeländringar?",
    blocks: [
      {
        type: "p",
        text: "Nyheter är inlägg i panelen med titel, ingress, brödtext och omslagsbild, som kan publiceras och avpubliceras. Sajten hämtar dem med `getPosts()` och `getPost(slug)`. Det passar korta inlägg om deadlines och ändringar, och du kan hämta dem till både en nyhetssida och startsidan. Läs mer om att lägga upp nyheter: [lägga upp nyheter på hemsidan](/guider/lagga-upp-nyheter-pa-hemsidan).",
      },
      {
        type: "p",
        text: "Med [utkastläge](/funktioner/utkast-och-publicering) kan en nyhet skrivas i förväg och [schemaläggas](/funktioner/schemalagd-publicering) till dagen då regeln börjar gälla.",
      },
    ],
  },
  extra: [
    {
      id: "medarbetare",
      heading: "Hur läggs medarbetarna upp?",
      blocks: [
        {
          type: "p",
          text: "Som en [egen innehållstyp](/funktioner/egna-innehallstyper), en samling som heter Medarbetare. Byrån får en egen menyrad där de lägger till en person i taget, sorterar listan och avpublicerar den som slutar. Sajten hämtar listan med `getEntries(\"medarbetare\")`.",
        },
        {
          type: "code",
          lang: "ts",
          filename: "sitecms.config.ts (utdrag)",
          code: `collections: [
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
      { key: "presentation", type: "richtext", label: "Presentation" },
      { key: "epost", type: "url", label: "E-post (mailto:)" },
      { key: "omrade", type: "select", label: "Område", options: ["Redovisning", "Lön", "Rådgivning"] },
    ],
  },
],`,
        },
      ],
    },
    {
      id: "roller",
      heading: "Kan en medarbetare skriva nyheter utan att kunna ändra resten?",
      blocks: [
        {
          type: "p",
          text: `Ja. Ägaren skapar en [egen roll](/funktioner/roller-och-behorigheter), till exempel Skribent med behörigheten Redigera inlägg men utan Publicera. Skribenten sparar utkast och klickar på Begär publicering, och den som får publicera granskar innan nyheten syns. En sajt kan ha upp till ${LIMITS.roles} egna roller.`,
        },
      ],
    },
  ],
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för redovisningsbyråer på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Inga kundportaler eller inloggning för byråns kunder. sitecms är ett redigeringsverktyg för sajtens innehåll.",
    "Ingen dokumenthantering eller delning av filer med kunder.",
    "Ingen översättning åt er. Sajten kan ha [flera språk](/funktioner/flera-sprak), men texterna på engelska skriver ni själva, och språkväljaren bygger utvecklaren.",
  ],
  faq: [
    {
      q: "Kan en redovisningsbyrå ändra personalpresentationerna själv?",
      a: "Ja. Utvecklaren deklarerar en samling Medarbetare med fält för namn, titel, bild och presentation. Byrån lägger till, sorterar och avpublicerar medarbetare i panelen.",
    },
    {
      q: "Går det att ha en nyhetssida med regeländringar?",
      a: "Ja. Nyheter är inlägg som byrån skriver, publicerar och avpublicerar i panelen. Sajten visar dem när de publiceras, och de kan schemaläggas i förväg.",
    },
    {
      q: "Kan flera medarbetare redigera?",
      a: "Ja. Antalet redaktörer är obegränsat och kostar inget extra, och aktivitetsloggen visar vem som ändrade vad och när. Med egna roller kan ägaren begränsa vad var och en får ändra.",
    },
    {
      q: "Hanterar sitecms känsliga uppgifter om kunder?",
      a: "Nej, det är inte avsett för det. sitecms hanterar sajtens innehåll. Offertförfrågningar via formulär raderas efter 12 månader, men använd dem inte för känsliga uppgifter.",
    },
  ],
  related: [
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" },
    { href: "/funktioner/roller-och-behorigheter", label: "Roller och behörigheter" },
    { href: "/guider/lata-flera-redigera-hemsidan", label: "Låta flera anställda redigera hemsidan" },
    { href: "/guider/egna-innehallstyper-utan-databas", label: "Egna innehållstyper utan egen databas" },
    { href: "/guider/lagga-upp-nyheter-pa-hemsidan", label: "Lägga upp nyheter på hemsidan" },
    ...common,
  ],
});

export const FRISOR_OCH_SKONHET = industry({
  slug: "frisor-och-skonhet",
  title: "CMS för frisör och skönhetssalong",
  h1: "CMS för frisör och skönhetssalong: ändra prislista och öppettider själv",
  description:
    "Så låter du en frisör eller skönhetssalong ändra prislista, öppettider, personal och bilder på sin egen sajt själv, utan en utvecklare. Fält och FAQ.",
  who: "frisörer och skönhetssalonger",
  answer: `En frisör eller salong vill oftast ändra prislista, öppettider, personal och bilder på arbeten själva, särskilt inför helger och semester. Med sitecms fyller de i fält och tjänster med pris i en panel, och helgtider kan schemaläggas i förväg. Sajten ska vara byggd i ${FW}. Tidsbokning ingår inte.`,
  change: [
    "Prislista: behandlingar med beskrivning och pris.",
    "Öppettider, helgtider och semesterstängt.",
    "Personal: namn, specialitet och bild.",
    "Bilder på arbeten, med alt-text.",
    "Erbjudanden och nyheter, till exempel nya behandlingar.",
  ],
  pages: [
    {
      slug: "home",
      title: "Startsida",
      fields: [
        { key: "hero.title", label: "Rubrik", type: "text", example: "Salongens namn och en mening om den" },
        { key: "notice", label: "Meddelande", type: "text", example: "Till exempel stängt vid midsommar" },
      ],
    },
    {
      slug: "kontakt",
      title: "Kontakt",
      fields: [
        { key: "hours", label: "Öppettider", type: "richtext", example: "Tider per veckodag" },
        { key: "address", label: "Adress", type: "text", example: "Salongens adress" },
      ],
    },
    {
      slug: "personal",
      title: "Personal",
      fields: [
        { key: "team.intro", label: "Inledning", type: "richtext", example: "Några rader om teamet" },
        { key: "team.photo", label: "Teambild", type: "image", example: "En bild på teamet, med alt-text" },
      ],
    },
  ],
  special: {
    id: "prislista",
    heading: "Hur hanteras prislistan?",
    blocks: [
      {
        type: "p",
        text: "Prislistan läggs som tjänster i panelen: titel, beskrivning och pris. Salongen lägger till, ändrar och tar bort behandlingar själv, och sajten hämtar listan med `getContent()` (`content.services`). Priset är fri text, så \"från\", \"efter konsultation\" eller ett exakt pris fungerar. Se också [uppdatera priser på hemsidan](/guider/uppdatera-priser-pa-hemsidan) och [lägga till tjänst på hemsidan](/guider/lagga-till-tjanst-pa-hemsidan).",
      },
    ],
  },
  extra: [
    {
      id: "personal",
      heading: "Hur läggs personalen upp?",
      blocks: [
        {
          type: "p",
          text: "Är det fler än ett par personer passar en [egen innehållstyp](/funktioner/egna-innehallstyper) bättre än fasta fält på sidan Personal. Utvecklaren deklarerar en samling med fält som namn, specialitet, bild och en länk till personens bokning, och salongen lägger till och tar bort personal i panelen.",
        },
        {
          type: "p",
          text: "Inför helger och semester kan salongen skriva de nya öppettiderna i förväg och [schemalägga](/funktioner/schemalagd-publicering) dem till rätt dag, om sajten har utkastläge.",
        },
      ],
    },
  ],
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för frisör och skönhet på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Ingen tidsbokning, kalender eller påminnelser. Länka till ert bokningssystem i stället, och lägg länken som fält så att ni kan byta den själva.",
    "Ingen webbutik för produkter. sitecms är inget e-handelssystem.",
    "Ingen sidbyggare. Utvecklaren äger layouten.",
  ],
  faq: [
    {
      q: "Kan en frisör ändra prislistan själv?",
      a: "Ja. Behandlingar läggs som tjänster med titel, beskrivning och pris i panelen, och sajten uppdateras när salongen sparar eller publicerar. Det kräver att sajten är kopplad till sitecms av den som byggt den.",
    },
    {
      q: "Följer tidsbokning med?",
      a: "Nej. sitecms har ingen bokningsfunktion. Salongen kan ha en länk till sitt bokningssystem som ett fält i panelen, så att länken går att byta utan utvecklare.",
    },
    {
      q: "Kan jag ändra öppettider inför en helg?",
      a: "Ja, om utvecklaren gjort öppettiderna till ett fält eller ett meddelandefält. Med utkastläge kan ändringen schemaläggas till rätt dag. Guiden [ändra öppettider på hemsidan](/guider/andra-oppettider-pa-hemsidan) går igenom det.",
    },
    {
      q: "Vad kostar det för en salong?",
      a: `Det finns en plan för en sajt. Aktuellt pris står på [prissidan](/priser), ingen moms tillkommer och de första ${TRIAL_DAYS} dagarna är gratis utan kort.`,
    },
  ],
  related: [
    { href: "/for/restaurang", label: "För restaurang" },
    { href: "/guider/andra-oppettider-pa-hemsidan", label: "Ändra öppettider på hemsidan" },
    { href: "/guider/uppdatera-priser-pa-hemsidan", label: "Uppdatera priser på hemsidan" },
    ...common,
  ],
});

export const RESTAURANG = industry({
  slug: "restaurang",
  title: "CMS för restaurang och café",
  h1: "CMS för restaurang och café: ändra meny, öppettider och nyheter själv",
  description:
    "Så låter du en restaurang eller ett café ändra meny, dagens lunch, öppettider och bilder själv, även på flera språk, utan en utvecklare. Fält, exempel och FAQ.",
  who: "restauranger och caféer",
  answer: `En restaurang eller ett café vill oftast ändra meny, dagens lunch, öppettider och bilder själva, ofta flera gånger i veckan. Med sitecms fyller de i fält och menyrätter i en panel, och menyn kan finnas på upp till ${LIMITS.locales} språk. Sajten ska vara byggd av en utvecklare i ${FW}. Bordsbokning och beställning ingår inte.`,
  change: [
    "Meny: rätter med beskrivning och pris.",
    "Dagens lunch eller veckans meny.",
    "Öppettider, helgtider och stängda dagar.",
    "Bilder på mat och lokal, med alt-text.",
    "Nyheter, evenemang och erbjudanden.",
  ],
  pages: [
    {
      slug: "home",
      title: "Startsida",
      fields: [
        { key: "hero.title", label: "Rubrik", type: "text", example: "Namnet och en mening om stället" },
        { key: "lunch", label: "Dagens lunch", type: "richtext", example: "Rätter för veckan" },
        { key: "notice", label: "Meddelande", type: "text", example: "Till exempel stängt för privat sällskap" },
      ],
    },
    {
      slug: "kontakt",
      title: "Kontakt",
      fields: [
        { key: "hours", label: "Öppettider", type: "richtext", example: "Tider per veckodag" },
        { key: "address", label: "Adress", type: "text", example: "Adress och vägbeskrivning" },
      ],
    },
  ],
  special: {
    id: "meny",
    heading: "Hur hanteras menyn och dagens lunch?",
    blocks: [
      {
        type: "p",
        text: "En meny med kategorier passar bäst som en [egen innehållstyp](/funktioner/egna-innehallstyper), en samling som heter Meny. Varje rätt blir en post med namn, beskrivning, pris, kategori och till exempel om den är vegetarisk. Köket sorterar rätterna själva och avpublicerar det som går ut. En enkel lista kan också läggas som tjänster med titel, beskrivning och pris.",
      },
      {
        type: "code",
        lang: "ts",
        filename: "sitecms.config.ts (utdrag)",
        code: `collections: [
  {
    key: "meny",
    label: "Meny",
    singular: "Rätt",
    titleField: "ratt",
    sortable: true,
    fields: [
      { key: "ratt", type: "text", label: "Rätt", required: true },
      { key: "beskrivning", type: "text", label: "Beskrivning", multiline: true },
      { key: "pris", type: "text", label: "Pris" },
      { key: "kategori", type: "select", label: "Kategori", options: ["Förrätt", "Varmrätt", "Dessert", "Dryck"] },
      { key: "vegetarisk", type: "boolean", label: "Vegetarisk" },
    ],
  },
],`,
      },
      {
        type: "p",
        text: "Dagens lunch passar bättre som ett `richtext`-fält på startsidan, som personalen skriver över varje vecka. Med utkastläge kan nästa veckas lunch skrivas på fredagen och [schemaläggas](/funktioner/schemalagd-publicering) till måndag morgon. Allergeninformation skriver ni själva, och sitecms kontrollerar den inte.",
      },
    ],
  },
  extra: [
    {
      id: "flera-sprak",
      heading: "Kan menyn finnas på engelska?",
      blocks: [
        {
          type: "p",
          text: `Ja. Ägaren lägger till språk under Inställningar, upp till ${LIMITS.locales} per sajt. Personalen översätter rätternas namn och beskrivningar fält för fält, med den svenska texten bredvid. Pris skrivet som text kan också översättas, medan valfält som kategori och ja/nej-fält som vegetarisk delas mellan språken.`,
        },
        {
          type: "p",
          text: "Saknas en översättning visar sajten den svenska texten för just det fältet. Utvecklaren bygger språkväljaren och adresserna, till exempel `/en/meny`, och översätter kategoriernas etiketter i koden, eftersom etiketterna i valfält inte översätts i panelen. Läs mer om [flera språk](/funktioner/flera-sprak).",
        },
      ],
    },
  ],
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för restaurang och café på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Ingen bordsbokning, beställning eller betalning. Länka till ert bokningssystem och spara länken som ett fält.",
    "Ingen webbutik eller kassa. sitecms är inget e-handelssystem.",
    "Ingen automatisk översättning av menyn. Varje språk skrivs av någon i personalen eller en översättare.",
  ],
  faq: [
    {
      q: "Kan ett café ändra dagens lunch själv?",
      a: "Ja. Dagens lunch kan vara ett textfält som personalen skriver över i panelen, och sajten visar ändringen inom sekunder när de sparar, eller publicerar om sajten har utkastläge. Det kräver att sajten är kopplad till sitecms.",
    },
    {
      q: "Hur lägger jag in menyn?",
      a: "Som en samling Meny med en post per rätt, eller som tjänster med titel, beskrivning och pris om listan är enkel. Sajten hämtar rätterna och visar dem i den ordning köket valt och det utseende utvecklaren byggt.",
    },
    {
      q: "Kan jag ta emot bordsbokningar?",
      a: "Nej, sitecms har ingen bokningsfunktion. Länka till ett bokningssystem och lägg länken som ett fält, så kan ni byta den själva.",
    },
    {
      q: "Kan flera i personalen redigera?",
      a: "Ja. Antalet redaktörer är obegränsat och kostar inget extra. Aktivitetsloggen visar vem som ändrade vad och när, och tidigare versioner kan återställas. Med en egen roll kan köket få ändra bara menyn.",
    },
  ],
  related: [
    { href: "/funktioner/flera-sprak", label: "Flera språk" },
    { href: "/guider/flersprakig-hemsida", label: "Flerspråkig hemsida: så gör du" },
    { href: "/funktioner/egna-innehallstyper", label: "Egna innehållstyper" },
    { href: "/for/frisor-och-skonhet", label: "För frisör och skönhet" },
    { href: "/guider/andra-oppettider-pa-hemsidan", label: "Ändra öppettider på hemsidan" },
    ...common,
  ],
});

export const INDUSTRY_PAGES: ContentPage[] = [BYGGFORETAG, HANTVERKARE, REDOVISNINGSBYRA, FRISOR_OCH_SKONHET, RESTAURANG];
