import { PLANS, TRIAL_DAYS } from "../../billing/plans";
import { AFTER_TRIAL, planSummary, TRIAL_PHRASE } from "../../site-facts";
import type { ContentPage } from "../types";

const page: ContentPage = {
  slug: "for-foretag",
  title: "sitecms för företag",
  h1: "Hur ändrar jag min hemsida själv med sitecms?",
  description:
    "Med sitecms loggar du in, ändrar texter, bilder, nyheter och priser och sparar. Se vad du kan ändra, hur det kommer igång, vad det kostar och om det passar din sajt.",
  eyebrow: "Jag har ett företag",
  answer:
    "Med sitecms loggar du in i en panel, ändrar texter, bilder, nyheter, tjänster och priser, och sparar. Ändringen syns på hemsidan inom några sekunder. Det fungerar om din sajt är byggd i Next.js och din utvecklare kopplar den en gång. Du kan inte ha sönder layouten och du kan ångra den senaste ändringen.",
  published: "2026-11-30",
  modified: "2026-11-30",
  sections: [
    {
      id: "vad-kan-jag-andra",
      heading: "Vad kan jag ändra i panelen?",
      blocks: [
        {
          type: "ul",
          items: [
            "**Sidtexter och bilder.** Du ser en lista med fält per sida, till exempel Rubrik och Ingress. Bilder laddas upp med alt-text.",
            "**Nyheter och inlägg.** Skriv, publicera och avpublicera.",
            "**Tjänster och priser.** Lägg till, ändra och sortera.",
            "**SEO per sida.** Titel och beskrivning som visas i Google.",
            "**Offertförfrågningar** från sajtens formulär, med bilagor.",
            "**Besöksstatistik** utan cookies.",
          ],
        },
        {
          type: "p",
          text: "När du redigerar en sida kan du se den riktiga sajten bredvid fälten och se hur texten ser ut medan du skriver. Det som inte går är att bygga om sidans layout eller lägga till helt nya sidtyper. Det gör utvecklaren.",
        },
      ],
    },
    {
      id: "komma-igang",
      heading: "Hur kommer jag igång?",
      blocks: [
        {
          type: "ol",
          items: [
            "Din utvecklare skapar sajten i sitecms och kopplar den med ett kommando. Det tar ungefär tio minuter.",
            "Du får en inbjudan på e-post som redaktör.",
            "Du loggar in och ser sidorna och fälten som utvecklaren har släppt fram.",
            "Du ändrar och sparar. Sajten uppdateras inom några sekunder.",
          ],
        },
        {
          type: "p",
          text: "Har du ingen utvecklare än, eller vet du inte hur din sajt är byggd? Läs [ändra en hemsida byggd i Next.js](/guider/andra-hemsida-byggd-i-nextjs).",
        },
      ],
    },
    {
      id: "fungerar-det-for-min-sajt",
      heading: "Fungerar sitecms för min sajt?",
      blocks: [
        {
          type: "p",
          text: "Bara om sajten är byggd i Next.js. Har du en sajt i WordPress, Wix eller Squarespace redigerar du den redan i det systemets egen panel, och sitecms passar inte. Den vanliga situationen där sitecms passar är att en webbyrå eller en frilansare har byggt en skräddarsydd sajt åt dig.",
        },
        {
          type: "tip",
          title: "Snabbt sätt att se",
          text: "Fråga den som byggde sajten: är den byggd i Next.js? Ett webbläsartillägg som Wappalyzer kan också visa det. Mer om det i guiden [ändra text på hemsidan](/guider/andra-text-pa-hemsidan).",
        },
      ],
    },
    {
      id: "vad-kostar-det",
      heading: "Vad kostar det och vem betalar?",
      blocks: [
        {
          type: "p",
          text: `Det första ${TRIAL_DAYS} dagarna är gratis och du behöver inte ange något kort. Därefter kostar det ${planSummary()}. Ingen moms tillkommer, och årsbetalning kostar tio månader.`,
        },
        {
          type: "p",
          text: "Det är den som äger kontot i sitecms som betalar. Det är ofta utvecklaren eller byrån, som då lägger kostnaden i sitt abonnemang till dig, men det kan också vara företaget självt. Redaktörer kostar inget extra. Alla funktioner ingår i alla planer, och planerna skiljer sig bara i antal sajter. Se [priser](/priser).",
        },
      ],
    },
    {
      id: "om-jag-slutar-betala",
      heading: "Vad händer med min hemsida om vi slutar betala?",
      blocks: [{ type: "p", text: AFTER_TRIAL }],
    },
  ],
  faq: [
    {
      q: "Måste jag kunna koda för att använda sitecms?",
      a: "Nej. Du fyller i fält i en panel, och utvecklaren sköter kopplingen. Läs [måste jag kunna koda för att ändra min hemsida](/guider/maste-jag-kunna-koda-for-att-andra-min-hemsida).",
    },
    {
      q: "Kan jag ha sönder hemsidan?",
      a: "Det är svårt. Du ändrar bara i färdiga fält, och layouten ligger i sajtens kod. Du kan dessutom ångra den senaste ändringen, och en aktivitetslogg visar vem som ändrade vad och när.",
    },
    {
      q: "Hur snabbt syns en ändring på sajten?",
      a: "Inom några sekunder. När du sparar meddelar sitecms sajten att innehållet har ändrats, och sajten hämtar det nya.",
    },
    {
      q: "Kan flera personer i företaget redigera?",
      a: "Ja. Antalet redaktörer är obegränsat och kostar inget extra. Varje redaktör får en egen inloggning.",
    },
    {
      q: "Vad händer när gratisperioden är slut?",
      a: `Panelen låses om ni inte börjar betala, men sajten fortsätter visa det innehåll som sparades sist. Därefter kostar det från ${planSummary().split(",")[0]}.`,
    },
    {
      q: "Kan jag redigera på mobilen?",
      a: "Panelen är en webbsida och går att öppna i mobilen. Vi har inte gjort en egen app.",
    },
  ],
  related: [
    { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?", note: "Grunderna utan teknikord." },
    { href: "/priser", label: "Priser", note: `${TRIAL_PHRASE}. ${PLANS.length} planer efter antal sajter.` },
    { href: "/guider", label: "Guider", note: "Steg för steg: texter, bilder, priser, öppettider." },
    { href: "/for-utvecklare", label: "Information till din utvecklare", note: "Så kopplas sajten." },
    { href: "/for/byggforetag", label: "För byggföretag", note: "Typiska ändringar och exempel på fält." },
  ],
  cta: {
    title: "Skicka länken till din utvecklare",
    text: "Be utvecklaren skapa ett konto och koppla sajten. Provperioden är gratis och kräver inget kort.",
    primary: { href: "/signup", label: `Prova ${TRIAL_DAYS} dagar gratis` },
    secondary: { href: "/for-utvecklare", label: "Länk till din utvecklare" },
  },
};

export default page;
