import type { Guide } from "../types";
import { TRIAL_PHRASE } from "../../site-facts";

const guide: Guide = {
  slug: "maste-jag-kunna-koda-for-att-andra-min-hemsida",
  audience: "smaforetag",
  title: "Måste jag kunna koda för att ändra min hemsida?",
  h1: "Måste jag kunna koda för att ändra min hemsida?",
  description:
    "Nej, för det mesta behöver du inte kunna koda för att ändra texter, bilder och priser. Så ser du vad som gäller för din sajt och vad du kan göra själv.",
  primaryQuery: "måste jag kunna koda för att ändra min hemsida",
  published: "2026-11-30",
  modified: "2026-11-30",
  intro: [
    "Nej, du behöver oftast inte kunna koda för att ändra texter, bilder och priser på din hemsida. Det avgörande är hur sajten är byggd. Har den en inloggning, ett CMS eller en byggare med en redigerare kan du ändra själv. Saknar den det ligger texterna i koden, och då behöver utvecklaren göra det, eller så behöver sajten få ett CMS.",
    "Så här tar du reda på vad som gäller för din sajt och vad du kan göra själv.",
  ],
  summary: [
    "Har sajten en **inloggning** eller en redigerare? Då kan du ändra utan att koda.",
    "Saknas den ligger innehållet **i koden**. Då behövs ett **CMS** eller en utvecklare.",
    "Frågan att ställa: **hur är min sajt byggd?**",
    "Ett CMS gör att du kan ändra **texter, bilder och priser** i färdiga fält, utan kod.",
  ],
  sections: [
    {
      id: "tre-situationer",
      heading: "Vilka tre situationer finns det?",
      blocks: [
        {
          type: "table",
          head: ["Din sajt", "Behöver du koda?", "Vad du gör"],
          rows: [
            ["Byggd i Wix, Squarespace eller liknande byggare", "Nej", "Logga in och ändra direkt i byggaren."],
            ["Byggd i WordPress", "Nej, för texter och bilder", "Logga in i WordPress-panelen och ändra där."],
            ["Byggd från grunden av en utvecklare", "Beror på om den har ett CMS", "Fråga utvecklaren. Saknas CMS kan det kopplas in."],
          ],
        },
        {
          type: "p",
          text: "Den sista raden är den som oftast skapar förvirring. En skräddarsydd sajt har ofta ingen inloggning alls, eftersom texterna ligger direkt i koden. Det är inte ett fel, men det betyder att varje ändring går via utvecklaren.",
        },
      ],
    },
    {
      id: "ta-reda-pa",
      heading: "Hur tar jag reda på hur min sajt är byggd?",
      blocks: [
        {
          type: "ol",
          items: [
            "Fråga den som byggde sajten: vad är den byggd i, och kan jag ändra själv?",
            "Fråga om du har en inloggning någonstans. Står det WordPress på inloggningssidan är sajten byggd i WordPress.",
            "Använd ett webbläsartillägg som Wappalyzer. Det visar vilka tekniker sajten använder.",
            "Titta i sidfoten. Många byggare visar sin logga där, men inte alla.",
          ],
        },
        {
          type: "p",
          text: "Mer om hur du gör steg för steg finns i guiden [ändra text på hemsidan](/guider/andra-text-pa-hemsidan).",
        },
      ],
    },
    {
      id: "vad-ett-cms-gor",
      heading: "Vad gör ett CMS för dig?",
      blocks: [
        {
          type: "p",
          text: "Ett CMS (content management system) flyttar innehållet ut ur koden och in i en panel med färdiga fält. Du fyller i, sparar och sajten uppdateras. Du kan inte råka ändra sajtens uppbyggnad, eftersom den inte finns i panelen. Det är samma sak som att fylla i ett formulär.",
        },
        {
          type: "ul",
          items: [
            "Texter, bilder och alt-text.",
            "Priser och tjänster.",
            "Nyheter, som du publicerar och tar bort.",
            "Titel och beskrivning som visas i Google.",
          ],
        },
        {
          type: "p",
          text: "Läs mer i [vad är ett CMS](/vad-ar-ett-cms).",
        },
      ],
    },
    {
      id: "nextjs",
      heading: "Min sajt är byggd i Next.js. Vad gör jag?",
      blocks: [
        {
          type: "p",
          text: `Då kan utvecklaren koppla ett CMS som sitecms på ungefär tio minuter. Du får en inbjudan, loggar in och ändrar texter, bilder, nyheter och priser. ${TRIAL_PHRASE}, och det är den som äger kontot som betalar, ofta utvecklaren. Se [sitecms för företag](/for-foretag) och [priser](/priser). Är sajten inte byggd i Next.js, fråga utvecklaren om andra alternativ.`,
        },
      ],
    },
    {
      id: "nar-koda-behovs",
      heading: "När behöver du faktiskt en utvecklare?",
      blocks: [
        {
          type: "ul",
          items: [
            "När du vill ändra hur sajten ser ut, inte bara vad den säger.",
            "När du vill lägga till en ny funktion, till exempel ett bokningsformulär.",
            "När du vill lägga till en helt ny sidtyp.",
            "När något är trasigt.",
          ],
        },
        {
          type: "p",
          text: "Den delen ska en utvecklare eller byrå göra. Läser du om kostnaden finns [vad en textändring brukar kosta](/guider/vad-kostar-en-textandring).",
        },
      ],
    },
    {
      id: "forsta-andringen",
      heading: "Hur ser en första ändring ut i praktiken?",
      blocks: [
        {
          type: "p",
          text: "Säg att du driver en bilverkstad och vill ändra priset på däckskiftet. I ett CMS loggar du in, öppnar listan över tjänster, ändrar siffran och trycker spara. Några sekunder senare visar sajten det nya priset. Du har inte öppnat någon kod och inte kunnat påverka hur sidan ser ut.",
        },
        {
          type: "p",
          text: "Saknar sajten CMS ser samma ändring annorlunda ut: du mejlar utvecklaren, väntar på svar, får kanske en faktura och sajten publiceras om. Båda sätten fungerar, men det första går på minuter och det andra på dagar. Ändrar du något oftare än några gånger om året är skillnaden värd att bry sig om.",
        },
      ],
    },
  ],
  faq: [
    {
      q: "Kan jag ändra min hemsida själv utan kunskaper?",
      a: "Ja, om sajten har ett sätt att redigera, som en byggare, WordPress eller ett CMS. Då fyller du i fält eller skriver direkt i en redigerare.",
    },
    {
      q: "Vad är det enklaste sättet att ändra texten på hemsidan?",
      a: "Logga in i det system sajten är byggd i och ändra där. Saknas inloggning, fråga utvecklaren om ett CMS kan kopplas in.",
    },
    {
      q: "Kan jag ha sönder hemsidan om jag ändrar själv?",
      a: "I ett CMS med färdiga fält är det svårt, eftersom du bara ändrar innehåll och inte uppbyggnad. Det finns också ofta en ångra-funktion.",
    },
    {
      q: "Vad betyder det att koda en hemsida?",
      a: "Att skriva instruktionerna som webbläsaren följer för att visa sidan. Du behöver inte göra det för att ändra texter och bilder, om du har ett CMS.",
    },
  ],
  sources: [
    { title: "WordPress REST API Handbook", url: "https://developer.wordpress.org/rest-api/" },
  ],
  related: ["andra-text-pa-hemsidan", "andra-hemsida-byggd-i-nextjs", "vad-ar-ett-headless-cms"],
  seeAlso: [
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
    { href: "/for-foretag", label: "sitecms för företag" },
    { href: "/ordlista", label: "Ordlista" },
  ],
  cta: "kund",
};

export default guide;
