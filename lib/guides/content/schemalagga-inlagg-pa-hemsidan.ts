import type { Guide } from "../types";

const guide: Guide = {
  slug: "schemalagga-inlagg-pa-hemsidan",
  audience: "smaforetag",
  title: "Schemalägga inlägg och kampanjer på hemsidan",
  h1: "Hur schemalägger jag ett inlägg eller en kampanj på hemsidan?",
  description:
    "Så schemalägger du nyheter, erbjudanden och kampanjer på hemsidan i förväg: steg för steg i WordPress, Wix och sitecms, och hur kampanjen tas bort efteråt.",
  primaryQuery: "schemalägga inlägg hemsida",
  published: "2026-12-01",
  modified: "2026-12-01",
  intro: [
    "Skriv inlägget eller kampanjtexten i förväg, spara den som utkast och välj datum och klockslag för publicering. WordPress, Wix och flera CMS kan publicera vid en vald tid. Kontrollera vilken tidszon systemet räknar i, hur exakt tiden hålls och hur kampanjen försvinner igen när den är slut, eftersom det sällan sker av sig självt.",
    "Guiden visar hur det går till i vanliga system, hur du planerar en kampanj med både start och slut och vad som gäller för en sajt som byggs statiskt.",
  ],
  summary: [
    "Spara som **utkast**, välj **datum och tid**, klicka på **Schemalägg**.",
    "Kontrollera **tidszonen**. I WordPress styrs den av inställningen under Allmänt.",
    "Planera **slutet** också. Ett erbjudande som ska bort måste ofta tas bort för hand eller ersättas av en ny schemalagd version.",
    "Räkna med att publiceringen kan **dröja några minuter**, och schemalägg tidigare om något måste synas på minuten.",
    "Kontrollera på mobilen när det har gått ut.",
  ],
  sections: [
    {
      id: "olika-system",
      heading: "Hur schemalägger jag i vanliga system?",
      blocks: [
        {
          type: "table",
          caption: "Uppgifterna om WordPress och Wix kommer från deras egna hjälpsidor, kontrollerade 1 december 2026.",
          head: ["System", "Så schemalägger du", "Vad som går att schemalägga"],
          rows: [
            [
              "WordPress",
              "Ändra publiceringsdatum i inläggets inställningar till en framtida tid. Knappen Publicera byter namn till Schemalägg. Bekräfta.",
              "Inlägg och sidor. Tidszonen ställs in under Inställningar → Allmänt.",
            ],
            [
              "Wix",
              "Under Blogg i kontrollpanelen: skapa inlägget, välj Schedule Post, ange när det ska publiceras och klicka på Schedule.",
              "Wix hjälpartikel beskriver blogginlägg.",
            ],
            [
              "sitecms",
              "Med utkastläge på: spara ändringen, klicka på **Schemalägg** och välj datum och tid i svensk tid.",
              "Sidor, inlägg, tjänster och priser, SEO och poster i egna innehållstyper. Minst två minuter och högst ett år fram.",
            ],
            [
              "Egenbyggd sajt utan CMS",
              "Utvecklaren måste ändra koden och deploya vid rätt tid.",
              "Allt, men bara genom utvecklaren.",
            ],
          ],
        },
        {
          type: "p",
          text: "Saknar ditt system schemaläggning kan du skriva klart och spara som utkast, och publicera själv vid rätt tid. Det är inte elegant, men det fungerar. Hur nyheter läggs upp i grunden står i [lägga upp nyheter på hemsidan](/guider/lagga-upp-nyheter-pa-hemsidan).",
        },
      ],
    },
    {
      id: "kampanj-steg-for-steg",
      heading: "Hur planerar jag en kampanj steg för steg?",
      blocks: [
        {
          type: "ol",
          items: [
            "**Bestäm start och slut.** Skriv ner exakt datum och klockslag för båda, och vem som ansvarar för att kampanjen tas bort.",
            "**Samla allt som ändras.** Ofta är det mer än ett inlägg: en rad på startsidan, ett pris, en bild och kanske SEO-titeln.",
            "**Skriv och förhandsgranska.** Lägg in texter och bilder som utkast och titta på resultatet innan något schemaläggs.",
            "**Schemalägg starten.** Välj en tid några minuter före den utlovade, om kampanjen ska synas exakt klockan 12:00.",
            "**Planera slutet.** Antingen tar du bort eller avpublicerar kampanjen själv, eller så förbereder du en ny version av sidan utan erbjudandet och schemalägger den till sluttiden.",
            "**Kontrollera efteråt**, på både dator och mobil, att allt gick ut och att gamla priser inte ligger kvar någonstans.",
          ],
        },
        {
          type: "tip",
          title: "Exempel: julkampanj på en frisörsajt",
          text: "Frisören vill visa \"20 procent på presentkort\" från 1 december klockan 08:00 till 24 december. Hon skriver inlägget och ändrar startsidans rad i november, schemalägger båda till 1 december 07:55 och förbereder en version av startsidan utan erbjudandet som schemaläggs till 25 december 00:00.",
        },
      ],
    },
    {
      id: "statisk-sajt",
      heading: "Vad gäller för en sajt som byggs statiskt?",
      blocks: [
        {
          type: "p",
          text: "Är sajten kodad och byggs till statiska filer, vilket är vanligt med Astro, Nuxt och SvelteKit, syns en publicering först när sajten har byggts om. CMS:et anropar då webbhotellets deploy hook, och bygget tar oftast någon minut. Den tiden kommer ovanpå CMS:ets egen fördröjning.",
        },
        {
          type: "p",
          text: "En sajt som renderas på servern visar ändringen så fort cachen töms, utan nytt bygge. Fråga utvecklaren vilken sorts sajt du har om tiden är viktig.",
        },
      ],
    },
    {
      id: "fallor",
      heading: "Vilka fällor ska jag se upp med?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Fel tidszon.** WordPress publicerar efter tidszonen i inställningarna, inte efter din dators klocka. Kontrollera den en gång.",
            "**Ändringar efter schemaläggningen.** Ändrar du i ett schemalagt inlägg, kontrollera vad som går ut: den senaste versionen eller den du schemalade. Det skiljer sig mellan system.",
            "**Kampanjen som aldrig togs bort.** Ett utgånget erbjudande som ligger kvar ger missnöjda kunder. Lägg en påminnelse i kalendern.",
            "**Glömda platser.** Priset står kanske också i en PDF, i sidfoten eller i Google-profilen.",
            "**Låst konto.** Har abonnemanget gått ut kan systemet låta bli att publicera. Kontrollera betalningen före en viktig kampanj.",
          ],
        },
      ],
    },
    {
      id: "sitecms",
      heading: "Hur fungerar det i sitecms?",
      blocks: [
        {
          type: "p",
          text: "I sitecms kräver schemaläggning att sajten har utkastläge, vilket nya sajter har från början. Du sparar ändringen, klickar på Schemalägg och väljer tid. Publiceringen sker med några minuters fördröjning efter vald tid, även om ingen är inloggad. Den som får publicera kan fortsätta ändra i utkastet utan att tiden ändras, och det som går ut är utkastet som det ser ut när tiden inträffar.",
        },
        {
          type: "p",
          text: "Det finns ingen schemalagd avpublicering och ingen kalendervy. Ett erbjudande som ska bort schemalägger du som en ny version av sidan utan erbjudandet. Hela flödet står på [schemalagd publicering](/funktioner/schemalagd-publicering), och hur utkasten fungerar på [utkast och publicering](/funktioner/utkast-och-publicering).",
        },
        {
          type: "warning",
          title: "sitecms passar inte när",
          text: "en kampanj måste starta på minuten, när innehåll ska avpubliceras automatiskt vid en viss tid eller när du vill planera i en kalendervy. Schemaläggning kräver också utkastläge.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag schemalägga en ändring på en vanlig sida, inte bara ett inlägg?",
      a: "Det beror på systemet. I WordPress går det för både inlägg och sidor. I sitecms kan sidor, inlägg, tjänster, SEO och poster schemaläggas. Wix hjälpartikel om schemaläggning beskriver blogginlägg.",
    },
    {
      q: "Publiceras det om datorn är avstängd?",
      a: "I sitecms ja: publiceringen görs av servern, så du kan stänga datorn. WordPress och Wix beskriver också att inlägget publiceras vid vald tid utan att du gör något mer.",
    },
    {
      q: "Varför kom mitt inlägg ut några minuter för sent?",
      a: "Schemalagd publicering sker inte alltid på sekunden. I sitecms sker den med några minuters fördröjning, och en statiskt byggd sajt behöver dessutom byggas om. Schemalägg några minuter tidigare när tiden är viktig.",
    },
    {
      q: "Kan en kampanj försvinna av sig själv?",
      a: "Sällan. De flesta system schemalägger publicering, inte borttagning. Förbered en version utan kampanjen och schemalägg den till sluttiden, eller ta bort kampanjen själv.",
    },
    {
      q: "Hur långt i förväg kan jag schemalägga?",
      a: "Det varierar mellan system. I sitecms kan du schemalägga högst ett år och tidigast två minuter fram.",
    },
  ],
  sources: [
    { title: "Learn WordPress – Scheduling posts and pages", url: "https://learn.wordpress.org/tutorial/scheduling-posts-and-pages/" },
    { title: "Wix Help Center – Wix Blog: Scheduling Blog Posts", url: "https://support.wix.com/en/article/wix-blog-scheduling-blog-posts" },
  ],
  related: ["lagga-upp-nyheter-pa-hemsidan", "uppdatera-priser-pa-hemsidan", "lata-flera-redigera-hemsidan"],
  seeAlso: [
    { href: "/funktioner/schemalagd-publicering", label: "Schemalagd publicering i sitecms" },
    { href: "/docs/utkast-och-forhandsgranskning", label: "Utkast och schemaläggning för utvecklaren" },
    { href: "/ordlista", label: "Ordlista" },
  ],
  cta: "kund",
};

export default guide;
