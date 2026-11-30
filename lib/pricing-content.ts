import { formatKr, PLANS, TRIAL_DAYS, TRIAL_MAX_SITES } from "./billing/plans";
import { AFTER_TRIAL } from "./site-facts";
import type { GuideFaq } from "./guides/types";

const [solo, studio, byra] = PLANS;

/** Direkt svar på /priser. Allt från plans.ts. */
export function pricingAnswer(): string {
  return `sitecms kostar ${solo.name} ${formatKr(solo.monthly)} i månaden för ${solo.maxSites} sajt, ${studio.name} ${formatKr(studio.monthly)} för ${studio.maxSites} sajter och ${byra.name} ${formatKr(byra.monthly)} för ${byra.maxSites} sajter, exklusive moms. Årsbetalning kostar tio månader. Alla funktioner ingår i alla planer. De första ${TRIAL_DAYS} dagarna är gratis och kräver inget kort.`;
}

export const PRICING_FAQ: GuideFaq[] = [
  {
    q: "Vad kostar sitecms?",
    a: `${pricingAnswer().split(". ").slice(0, 1).join("")}. Det är priset per konto, inte per redaktör: antalet redaktörer är obegränsat.`,
  },
  {
    q: "Ingår moms i priserna?",
    a: "Nej, alla priser på sidan är exklusive moms. Moms läggs till vid betalning enligt gällande regler. Företag kan ange sitt momsregistreringsnummer i kassan.",
  },
  {
    q: "Hur fungerar de 30 gratisdagarna?",
    a: `Du skapar ett konto och får ${TRIAL_DAYS} dagar med alla funktioner och upp till ${TRIAL_MAX_SITES} sajter, utan att ange något kort. Vi påminner dig innan perioden tar slut. Du väljer själv om du vill fortsätta och vilken plan du vill ha.`,
  },
  {
    q: "Vad händer med sajten om jag slutar betala?",
    a: `${AFTER_TRIAL} Besökarna märker alltså ingenting, men ingen kan ändra innehållet förrän abonnemanget är betalt. Offertförfrågningar och besöksstatistik fortsätter tas emot.`,
  },
  {
    q: "Vem betalar, utvecklaren eller kunden?",
    a: "Den som äger kontot betalar. Det är oftast utvecklaren eller byrån, som kan fakturera kunden vidare, men kunden kan också äga kontot och bjuda in utvecklaren. Redaktörer kostar inget, så kunden betalar aldrig per användare.",
  },
  {
    q: "Kan jag byta plan?",
    a: "Ja, när som helst under abonnemanget i abonnemangsvyn i panelen. Du kan inte byta till en plan med färre sajter än du har i dag.",
  },
  {
    q: "Hur avslutar jag?",
    a: "Du avslutar själv i panelen under abonnemanget. Abonnemanget gäller till slutet av den period du redan har betalat för. Därefter låses panelen och sajten visar det innehåll som sparades sist.",
  },
  {
    q: "Är det bindningstid?",
    a: "Nej. Månadsbetalning kan avslutas när som helst och gäller sedan perioden ut. Årsbetalning betalas ett år i taget och kostar tio månader i stället för tolv.",
  },
  {
    q: "Får jag faktura eller kvitto?",
    a: "Ja, du får kvitto efter varje betalning, och i abonnemangsvyn kommer du åt dina fakturor och kan ändra betalsätt och uppgifter. Betalningen sköts av Stripe.",
  },
  {
    q: "Vad gör jag om jag har fler än 20 sajter?",
    a: "Mejla info@oskarostlind.se så hittar vi en lösning. Byrå-planen omfattar upp till 20 sajter.",
  },
  {
    q: "Vad räknas som en sajt?",
    a: "En kundsajt som du har kopplat upp i panelen, med egen API-nyckel och eget innehåll. Antalet räknas per konto, och det spelar ingen roll hur många sidor eller redaktörer sajten har.",
  },
];
