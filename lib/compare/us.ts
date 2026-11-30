import { INCLUDED_FEATURES, TRIAL_DAYS } from "../billing/plans";
import { INIT_CMD, NEXT_MIN_VERSION, NPM_PACKAGE, planSummary, PRICE_NOTE } from "../site-facts";

/** sitecms-kolumnen i jämförelserna. En sanning, så att alla sidor säger samma sak. */
export const US = {
  type: "Hanterad tjänst (SaaS) med en panel för redaktören. Paketet sitecms-next är MIT-licensierat men själva tjänsten går inte att köra på egen server.",
  pricing: `Pris per konto efter antal sajter: ${planSummary()}. ${PRICE_NOTE} Provperiod: ${TRIAL_DAYS} dagar gratis utan kort. Alla funktioner ingår i alla planer, redaktörer kostar inget extra.`,
  pricingShort: `${planSummary()}. Ingen moms tillkommer.`,
  edit: "Strukturerade fält per sida (text, formaterad text, bild med alt-text), inlägg, tjänster med priser och SEO per sida. Redaktören kan inte ändra layouten och kan ångra senaste ändringen.",
  nextjs: `Byggt för Next.js (${NEXT_MIN_VERSION} eller senare, App Router). \`${INIT_CMD}\` och en miljövariabel kopplar sajten. Andra ramverk hämtar innehållet via REST-API:t.`,
  preview: "Live-förhandsgranskning: den riktiga sajten visas bredvid fälten och uppdateras medan redaktören skriver. Klicka-för-att-redigera på markerade element.",
  i18n: "Stöds inte. Ett innehåll har ett språk.",
  model: "Fasta byggstenar: sidor med fält som utvecklaren deklarerar i `sitecms.config.ts`, inlägg och tjänster. Inga egna innehållstyper utöver det.",
  ops: "Ingen drift för er. Utvecklaren driftar bara kundens sajt.",
  included: INCLUDED_FEATURES.join(", "),
};

export const US_LIMITS = [
  "Fungerar bara för Next.js med App Router som huvudspår. Andra ramverk måste själva bygga mot REST-API:t.",
  "Inga flera språkversioner av innehållet.",
  "Ingen dra-och-släpp-sidbyggare. Redaktören fyller i fält, utvecklaren äger layouten.",
  "Inga egna innehållstyper. Vill du modellera något helt eget behövs ett mer flexibelt system.",
  "En ung produkt med en utvecklare bakom. Det finns inga stora kundcase eller certifieringar att luta sig mot.",
];

export const NPM_NAME = NPM_PACKAGE;
