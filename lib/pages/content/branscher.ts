import { INIT_CMD } from "../../site-facts";
import type { GuideBlock, GuideFaq } from "../../guides/types";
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
    modified: "2026-11-30",
    sections: [
      {
        id: "andra-sjalv",
        heading: `Vad vill ${o.who} ändra själva på hemsidan?`,
        blocks: [
          { type: "ul", items: o.change },
          {
            type: "p",
            text: "Det är sådant som ändras ofta och som annars blir ett mejl till den som byggde sajten. Med sitecms fyller kunden i fält i en panel, och ändringen syns på sajten inom sekunder. Layouten kan kunden inte ändra.",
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
            text: `Fälttyperna är \`text\`, \`richtext\` (Markdown) och \`image\` (bild med alt-text). Texterna du skriver som \`default\` är det som står på sajten tills kunden ändrar något. Koppla sajten med \`${INIT_CMD}\`, se [dokumentationen](/docs).`,
          },
        ],
      },
      { id: o.special.id, heading: o.special.heading, blocks: o.special.blocks },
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
      text: "30 dagar gratis och inget kort. Koppla sajten med ett kommando och bjud in kunden som redaktör.",
      primary: { href: "/signup", label: "Prova 30 dagar gratis" },
      secondary: { href: "/priser", label: "Se priser" },
    },
  };
}

const common: RelatedLink[] = [
  { href: "/for-foretag", label: "För företag", note: "Hur det fungerar för dig som äger sajten." },
  { href: "/for-utvecklare", label: "För utvecklare", note: "Hur du kopplar en sajt." },
  { href: "/priser", label: "Priser" },
];

export const JJ_CASE =
  "JJ Bygg & Entreprenad (Boden och Luleå) hämtar sidtexter, bilder, tjänster och SEO från sitecms. Enligt startsidan uppdaterar de rubriker, tjänstebeskrivningar och bilder själva i panelen, och ändringen syns på [jjbyggboden.se](https://www.jjbyggboden.se) inom en minut.";

export const BYGGFORETAG = industry({
  slug: "byggforetag",
  title: "CMS för byggföretag med Next.js-sajt",
  h1: "CMS för byggföretag: ändra tjänster, bilder och offertformulär själv",
  description:
    "Så låter du ett byggföretag ändra tjänster, bilder och texter på sin Next.js-sajt själv och ta emot offertförfrågningar med bilder i panelen. Fält och FAQ.",
  who: "byggföretag",
  answer:
    "Ett byggföretag vill oftast ändra tjänstebeskrivningar, projektbilder, kontaktuppgifter och nyheter utan att ringa utvecklaren. Med sitecms fyller de i fält i en panel, och sajten uppdateras inom sekunder. Offertförfrågningar med bilder från besökare tas emot i samma panel. Sajten måste vara byggd i Next.js.",
  change: [
    "Tjänstebeskrivningar: vilka jobb ni tar, och hur ni beskriver dem.",
    "Projektbilder och alt-texter när ett nytt jobb är klart.",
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
    "Inga flera språk, och ingen sidbyggare. Utvecklaren äger layouten.",
  ],
  faq: [
    {
      q: "Kan ett byggföretag ändra bilderna på sin hemsida själv?",
      a: "Ja. Bilder är ett fältslag med alt-text, och byggföretaget byter dem i panelen. Ändringen syns på sajten inom sekunder om sajten är byggd i Next.js och kopplad till sitecms.",
    },
    {
      q: "Kan besökare skicka bilder med sin offertförfrågan?",
      a: "Ja, via `uploadQuoteAttachment()` och `submitQuoteRequest()`. Bilagor kan vara jpg, png, webp, heic eller pdf, högst 10 MB per fil och tio bilagor per förfrågan.",
    },
    {
      q: "Fungerar sitecms om vår sajt är gjord i WordPress?",
      a: "Nej. sitecms är till för sajter byggda i Next.js. Vill ni byta finns en guide: [från WordPress till Next.js](/byta/wordpress-till-nextjs).",
    },
    {
      q: "Vad kostar det för ett byggföretag?",
      a: "Priset beror på antal sajter hos kontot, och det finns en plan för en sajt. Aktuella belopp står på [prissidan](/priser). De första 30 dagarna är gratis utan kort.",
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
    "Så låter du en hantverkare, till exempel elektriker eller målare, ändra tjänster, priser och bilder på sin Next.js-sajt själv och få förfrågningar i en panel.",
  who: "hantverkare",
  answer:
    "En hantverkare vill oftast ändra tjänster, prisexempel, telefontider och bilder på färdiga jobb utan att be någon om hjälp. Med sitecms fyller hen i fält i en panel, och sajten uppdateras inom sekunder. Förfrågningar från besökare tas emot i samma panel. Sajten måste vara byggd i Next.js.",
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
        text: "Tjänster med pris är en egen byggsten i sitecms: titel, beskrivning och pris. Hantverkaren lägger till, ändrar och tar bort dem i panelen, och sajten hämtar listan med `getContent()` (`content.services`). Priset är en fri text, så \"från 590 kr\", \"offert\" eller \"timpris\" går lika bra. Det du skriver där är ditt eget, sitecms räknar inte på det.",
      },
      {
        type: "p",
        text: "För förfrågningar finns offertformuläret med bilagor, se [offertförfrågningar och kontaktformulär](/docs/offertforfragningar-kontaktformular-nextjs).",
      },
    ],
  },
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för hantverkare på sajten än. Närmast är ett bygg- och entreprenadföretag, som du kan läsa om under [byggföretag](/for/byggforetag).",
    },
  ],
  notDo: [
    "Ingen tidsbokning, kalender eller betalning. Besökare kan skicka en förfrågan, men boka och betala gör de någon annanstans.",
    "Ingen fakturering eller ROT-hantering. Panelen tar emot uppgiften om ROT-avdrag i förfrågan, men beräknar eller hanterar den inte.",
    "Inga flera språk, ingen sidbyggare.",
  ],
  faq: [
    {
      q: "Kan en elektriker eller rörmokare ändra sina priser själv?",
      a: "Ja. Tjänster med pris ändras i panelen, och prisfältet är fri text. Sajten hämtar listan och visar den, om sajten är byggd i Next.js och kopplad till sitecms.",
    },
    {
      q: "Behöver jag kunna koda för att ändra min hemsida?",
      a: "Nej. Du fyller i fält i en panel. Däremot behöver sajten vara byggd i Next.js av en utvecklare som kopplar den. Se [måste jag kunna koda för att ändra min hemsida](/guider/maste-jag-kunna-koda-for-att-andra-min-hemsida).",
    },
    {
      q: "Kan jag ta emot förfrågningar via hemsidan?",
      a: "Ja, formuläret kan skicka förfrågningar med bilder till panelen, och till en e-postadress du anger. Det byggs av utvecklaren i sajten.",
    },
    {
      q: "Är det dyrt för en enskild firma?",
      a: "Det finns en plan för en sajt. Aktuellt pris står på [prissidan](/priser), ingen moms tillkommer och de första 30 dagarna är gratis utan kort.",
    },
  ],
  related: [
    { href: "/for/byggforetag", label: "För byggföretag" },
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
    "Så låter du en redovisningsbyrå ändra tjänster, personalpresentationer, nyheter och kontaktuppgifter på sin Next.js-sajt själv, utan en utvecklare.",
  who: "redovisningsbyråer",
  answer:
    "En redovisningsbyrå vill oftast ändra tjänstebeskrivningar, personalpresentationer, nyheter om regeländringar och kontaktuppgifter själva. Med sitecms fyller byrån i fält i en panel och sajten uppdateras inom sekunder, och flera medarbetare kan redigera utan extra kostnad. Sajten måste vara byggd i Next.js. sitecms hanterar inga kunduppgifter, inga dokument och ingen bokföring.",
  change: [
    "Tjänster: bokföring, bokslut, lön, rådgivning och hur ni beskriver dem.",
    "Personalpresentationer med bild och roll när någon börjar eller slutar.",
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
    ],
  },
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för redovisningsbyråer på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Inga kundportaler eller inloggning för byråns kunder. sitecms är ett redigeringsverktyg för sajtens innehåll.",
    "Ingen dokumenthantering eller delning av filer med kunder.",
    "Inga flera språk. Behöver sajten engelska versioner passar ett annat system bättre.",
  ],
  faq: [
    {
      q: "Kan en redovisningsbyrå ändra personalpresentationerna själv?",
      a: "Ja, om utvecklaren gör dem till fält: namn, roll och bild kan ändras i panelen. För många personer kan de läggas upp som tjänster eller som en lista i ett Markdown-fält.",
    },
    {
      q: "Går det att ha en nyhetssida med regeländringar?",
      a: "Ja. Nyheter är inlägg som byrån skriver, publicerar och avpublicerar i panelen. Sajten visar dem så fort de sparats.",
    },
    {
      q: "Kan flera medarbetare redigera?",
      a: "Ja. Antalet redaktörer är obegränsat och kostar inget extra, och aktivitetsloggen visar vem som ändrade vad och när.",
    },
    {
      q: "Hanterar sitecms känsliga uppgifter om kunder?",
      a: "Nej, det är inte avsett för det. sitecms hanterar sajtens innehåll. Offertförfrågningar via formulär raderas efter 12 månader, men använd dem inte för känsliga uppgifter.",
    },
  ],
  related: [
    { href: "/for/frisor-och-skonhet", label: "För frisör och skönhet" },
    { href: "/guider/lagga-upp-nyheter-pa-hemsidan", label: "Lägga upp nyheter på hemsidan" },
    ...common,
  ],
});

export const FRISOR_OCH_SKONHET = industry({
  slug: "frisor-och-skonhet",
  title: "CMS för frisör och skönhetssalong",
  h1: "CMS för frisör och skönhetssalong: ändra prislista och öppettider själv",
  description:
    "Så låter du en frisör eller skönhetssalong ändra prislista, öppettider, personal och bilder på sin Next.js-sajt själv, utan en utvecklare. Fält och FAQ.",
  who: "frisörer och skönhetssalonger",
  answer:
    "En frisör eller salong vill oftast ändra prislista, öppettider, personal och bilder på arbeten själva, särskilt inför helger och semester. Med sitecms fyller de i fält och tjänster med pris i en panel, och sajten uppdateras inom sekunder. Sajten måste vara byggd i Next.js. Tidsbokning ingår inte.",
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
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för frisör och skönhet på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Ingen tidsbokning, kalender eller påminnelser. Länka till ert bokningssystem i stället, och lägg länken som fält så att ni kan byta den själva.",
    "Ingen webbutik för produkter. sitecms är inget e-handelssystem.",
    "Inga flera språk, ingen sidbyggare.",
  ],
  faq: [
    {
      q: "Kan en frisör ändra prislistan själv?",
      a: "Ja. Behandlingar läggs som tjänster med titel, beskrivning och pris i panelen, och sajten uppdateras inom sekunder. Det kräver att sajten är byggd i Next.js och kopplad till sitecms.",
    },
    {
      q: "Följer tidsbokning med?",
      a: "Nej. sitecms har ingen bokningsfunktion. Salongen kan ha en länk till sitt bokningssystem som ett fält i panelen, så att länken går att byta utan utvecklare.",
    },
    {
      q: "Kan jag ändra öppettider inför en helg?",
      a: "Ja, om utvecklaren gjort öppettiderna till ett fält eller ett meddelandefält. Guiden [ändra öppettider på hemsidan](/guider/andra-oppettider-pa-hemsidan) går igenom det.",
    },
    {
      q: "Vad kostar det för en salong?",
      a: "Det finns en plan för en sajt. Aktuellt pris står på [prissidan](/priser), ingen moms tillkommer och de första 30 dagarna är gratis utan kort.",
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
    "Så låter du en restaurang eller ett café ändra meny, dagens lunch, öppettider och bilder på sin Next.js-sajt själv, utan en utvecklare. Fält, exempel och FAQ.",
  who: "restauranger och caféer",
  answer:
    "En restaurang eller ett café vill oftast ändra meny, dagens lunch, öppettider och bilder själva, ofta flera gånger i veckan. Med sitecms fyller de i fält och tjänster med pris i en panel, och sajten uppdateras inom sekunder. Sajten måste vara byggd i Next.js. Bordsbokning och beställning ingår inte.",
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
        text: "Fasta rätter kan läggas som tjänster med titel, beskrivning och pris, och sajten hämtar listan med `getContent()` (`content.services`). Dagens lunch passar bättre som ett `richtext`-fält på startsidan, som personalen skriver över varje vecka. Priset är fri text. Allergeninformation skriver ni själva i beskrivningen, och sitecms kontrollerar den inte.",
      },
    ],
  },
  caseBlock: [
    {
      type: "p",
      text: "Vi har inget kundcase för restaurang och café på sajten än, så vi redovisar inga resultat.",
    },
  ],
  notDo: [
    "Ingen bordsbokning, beställning eller betalning. Länka till ert bokningssystem och spara länken som ett fält.",
    "Ingen webbutik eller kassa. sitecms är inget e-handelssystem.",
    "Inga flera språk. Behöver menyn finnas på flera språk passar ett annat system bättre.",
  ],
  faq: [
    {
      q: "Kan ett café ändra dagens lunch själv?",
      a: "Ja. Dagens lunch kan vara ett textfält som personalen skriver över i panelen, och sajten visar ändringen inom sekunder. Det kräver att sajten är byggd i Next.js och kopplad till sitecms.",
    },
    {
      q: "Hur lägger jag in menyn?",
      a: "Som tjänster med titel, beskrivning och pris. Sajten hämtar listan och visar den i den ordning och det utseende utvecklaren byggt.",
    },
    {
      q: "Kan jag ta emot bordsbokningar?",
      a: "Nej, sitecms har ingen bokningsfunktion. Länka till ett bokningssystem och lägg länken som ett fält, så kan ni byta den själva.",
    },
    {
      q: "Kan flera i personalen redigera?",
      a: "Ja. Antalet redaktörer är obegränsat och kostar inget extra. Aktivitetsloggen visar vem som ändrade vad och när, och den senaste ändringen kan ångras.",
    },
  ],
  related: [
    { href: "/for/frisor-och-skonhet", label: "För frisör och skönhet" },
    { href: "/guider/andra-oppettider-pa-hemsidan", label: "Ändra öppettider på hemsidan" },
    { href: "/guider/lagga-upp-nyheter-pa-hemsidan", label: "Lägga upp nyheter på hemsidan" },
    ...common,
  ],
});

export const INDUSTRY_PAGES: ContentPage[] = [BYGGFORETAG, HANTVERKARE, REDOVISNINGSBYRA, FRISOR_OCH_SKONHET, RESTAURANG];
