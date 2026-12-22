import { INCLUDED_FEATURES, TRIAL_DAYS } from "../billing/plans";
import { SCHEMA_LIMITS } from "../schema-validate";
import { FRAMEWORKS, frameworkList, INIT_CMD, LIMITS, NEXT_MIN_VERSION, NPM_PACKAGE, planSummary, PRICE_NOTE } from "../site-facts";

const n = (x: number) => x.toLocaleString("sv-SE");
const adapterVersions = FRAMEWORKS.filter((f) => f.key !== "nextjs" && f.key !== "js")
  .map((f) => f.name)
  .join(", ")
  .replace(/, ([^,]+)$/, " och $1");
const adapterVersion = FRAMEWORKS.find((f) => f.key === "astro")?.version ?? "0.1.0";

/**
 * sitecms-kolumnen i jämförelserna. En sanning, så att alla sidor säger samma
 * sak. Varje mening ska stämma med koden och docs/RELEASE-1.0.md; siffror
 * kommer från lib/site-facts.ts.
 */
export const US = {
  type: "Hanterad tjänst (SaaS) med en panel för redaktören. npm-paketen är MIT-licensierade, men själva tjänsten går inte att köra på egen server.",
  /** För hemsidebyggare: vad sitecms är i stället. Lägg till "fungerar inte för X-sajter". */
  codeSite: `CMS för sajter som är byggda i kod med ${frameworkList()}.`,
  pricing: `Pris per konto efter antal sajter: ${planSummary()}. ${PRICE_NOTE} Provperiod: ${TRIAL_DAYS} dagar gratis utan kort. Alla funktioner ingår i alla planer, redaktörer kostar inget extra.`,
  pricingShort: `${planSummary()}. Ingen moms tillkommer.`,
  trial: `Provperiod ${TRIAL_DAYS} dagar utan kort.`,
  edit: "Strukturerade fält per sida (text, formaterad text, bild med alt-text), inlägg, tjänster med priser, SEO per sida och poster i egna innehållstyper. Redaktören kan inte ändra layouten. Med utkastläge sparas ändringar som utkast tills någon publicerar dem.",
  nextjs: `Eget paket, sitecms-next (Next.js ${NEXT_MIN_VERSION} eller senare med App Router): \`${INIT_CMD}\` och en miljövariabel kopplar sajten. Det finns också paket för Astro, Nuxt, SvelteKit och ren JavaScript.`,
  frameworks: `Egna npm-paket för ${frameworkList("och")}, vart och ett kopplat med ett init-kommando och en miljövariabel. Alla läser samma REST-API.`,
  preview:
    "Live-förhandsgranskning av sidor: den riktiga sajten visas bredvid fälten, visar utkastet och uppdateras medan redaktören skriver. Klicka-för-att-redigera på markerade element. I Astro, Nuxt, SvelteKit och ren JavaScript kräver den att sidan renderas på servern vid varje anrop, inte i förväg. Inlägg och poster i egna innehållstyper kan inte förhandsgranskas på kundsajten.",
  i18n: `Upp till ${LIMITS.locales} språk per sajt. Texter översätts fält för fält i panelen, och API:t lämnar ut ett språk med \`?locale=\` och faller tillbaka på standardspråket där en översättning saknas. Bilder, nummer och val delas mellan språken. Routing och hreflang på sajten bygger utvecklaren, och panelen finns på svenska och engelska.`,
  model: `Sidor med fält, inlägg och tjänster, plus egna innehållstyper (samlingar) som utvecklaren deklarerar i konfigurationen: högst ${LIMITS.collections} samlingar, ${LIMITS.fields} fält per samling och ${n(LIMITS.entries)} poster per samling. Fälttyperna är text, formaterad text, bild, nummer, ja/nej, datum, val och länk. Inga relationer mellan innehållstyper.`,
  drafts: "Utkastläge väljs per sajt (på för nya sajter). Ändringar sparas då som utkast och syns på sajten först när någon publicerar dem. Ett utkast kan schemaläggas upp till ett år fram och publiceras vid vald tid.",
  history: `Varje ändring som går live sparas som en version som går att jämföra fält för fält och återställa. De ${LIMITS.revisionCount} senaste versionerna och alla från de senaste ${LIMITS.revisionDays} dagarna sparas, i alla planer.`,
  roles: `Ägare och redaktör, plus upp till ${LIMITS.roles} egna roller per sajt byggda av ${LIMITS.permissions} behörigheter, till exempel bara vissa sidor eller samlingar, eller spara utkast utan att få publicera. Inställningar, medlemmar och abonnemang kan bara ägaren hantera. Obegränsat antal redaktörer.`,
  api: "REST-API för sidor, inlägg, tjänster och egna innehållstyper, med `?locale=` för språk. Ingen GraphQL.",
  update:
    "Ändringen syns inom sekunder när kunden sparar, eller publicerar om sajten har utkastläge. Panelen anropar sajtens revalidate-route, så ingen ny deploy behövs. En helt statiskt byggd sajt måste byggas om, till exempel via en deploy hook.",
  limits: `Upp till ${SCHEMA_LIMITS.pages} sidor per sajt, ${LIMITS.collections} egna innehållstyper med ${n(LIMITS.entries)} poster var och ${LIMITS.locales} språk. Inga gränser på inlägg eller redaktörer. Gränserna är desamma i alla planer, som bara skiljer sig i antal sajter.`,
  ops: "Ingen drift för er. Utvecklaren driftar bara kundens sajt.",
  included: INCLUDED_FEATURES.join(", "),
};

/**
 * "Vad gör sitecms inte?" – den enda svenska listan. Visas på varje jämförelse,
 * på /for-utvecklare och i markdown-exporten. Ren text, ingen markdown.
 * Speglas punkt för punkt av EN_LIMITS i lib/en/facts.ts (samma ordning).
 */
export const US_LIMITS = [
  "Erbjuds bara som tjänst och går inte att köra på egen server. npm-paketen är MIT-licensierade, panelen och API:t är det inte.",
  "Ingen hemsidebyggare och ingen dra-och-släpp-sidbyggare: redaktören fyller i fält och utvecklaren äger layouten. Inget e-handelssystem, och det fungerar inte för WordPress-, Wix- eller Squarespace-sajter.",
  `Inga relationer mellan innehållstyper och inget GraphQL-API. Egna innehållstyper har fasta gränser: ${LIMITS.collections} samlingar, ${LIMITS.fields} fält och ${n(LIMITS.entries)} poster per samling.`,
  `Supporten, den fullständiga dokumentationen och guiderna finns bara på svenska. Panelen finns bara på svenska och engelska. Flera språk (upp till ${LIMITS.locales}) gäller innehållet, routing och hreflang på sajten bygger utvecklaren, och etiketterna i valfält översätts inte.`,
  "Bara sidor kan förhandsgranskas på kundsajten, inte inlägg eller poster i egna innehållstyper. Schemalagd publicering sker inom någon minut efter vald tid, inte på sekunden.",
  "Inget arbetsflöde med flera godkännandesteg. En roll utan publiceringsrätt kan spara utkast och begära publicering, mer än så finns inte.",
  `En ung produkt med en utvecklare bakom, utan stora kundcase eller certifieringar att luta sig mot. Paketen för ${adapterVersions} är nya (version ${adapterVersion}).`,
];

export const NPM_NAME = NPM_PACKAGE;
