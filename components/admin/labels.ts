/**
 * Etiketter (svenska och engelska) för block-grupper (prefix före punkten i block-key,
 * t.ex. "hero" i "hero.title") och för enskilda fält. Okända
 * grupper/fält får en vettig fallback så nya block aldrig blir dolda.
 */

import { tx, type T, type UiText } from "@/lib/ui-lang";

const GROUP_TITLES: Record<string, UiText> = {
  hero: tx("Hero-sektion", "Hero section"),
  why: tx("Varför välja oss", "Why choose us"),
  cta: tx("Uppmaning (CTA)", "Call to action (CTA)"),
  footer: tx("Sidfot & kontaktuppgifter", "Footer & contact details"),
  faq: tx("Vanliga frågor", "Frequently asked questions"),
  services: tx("Tjänster – rubrik", "Services – heading"),
  fleet: tx("Maskinpark", "Machine fleet"),
  about: tx("Om oss", "About us"),
  contact: tx("Kontaktuppgifter", "Contact details"),
  company: tx("Företagsuppgifter", "Company details"),
  offert: tx("Offertsidan", "Quote page"),
  tack: tx("Tack-sidan", "Thank-you page"),
  privacy: tx("Integritetspolicy", "Privacy policy"),
  recruit: tx("Rekrytering", "Recruitment"),
  memberships: tx("Medlemskap", "Memberships"),
};

const FIELD_LABELS: Record<string, UiText> = {
  "hero.title": tx("Rubrik", "Heading"),
  "hero.subtitle": tx("Underrubrik", "Subheading"),
  "hero.image": tx("Bild", "Image"),
  "contact.phone": tx("Telefon", "Phone"),
  "memberships.item1": tx("Medlemskap 1", "Membership 1"),
  "memberships.item2": tx("Medlemskap 2", "Membership 2"),
  "memberships.item3": tx("Medlemskap 3", "Membership 3"),
  "why.item1": tx("Punkt 1", "Point 1"),
  "why.item2": tx("Punkt 2", "Point 2"),
  "why.item3": tx("Punkt 3", "Point 3"),
  "cta.title": tx("Rubrik", "Heading"),
  "cta.subtitle": tx("Text", "Text"),
  "footer.company": tx("Företagsnamn", "Company name"),
  "footer.orgnr": tx("Organisationsnummer", "Company registration number"),
  "footer.address": tx("Adress", "Address"),
  "footer.contactName": tx("Kontaktperson", "Contact person"),
  "footer.phone": tx("Telefon", "Phone"),
  "footer.email": tx("E-post", "Email"),
  "faq.q1": tx("Fråga 1", "Question 1"),
  "faq.a1": tx("Svar 1", "Answer 1"),
  "faq.q2": tx("Fråga 2", "Question 2"),
  "faq.a2": tx("Svar 2", "Answer 2"),
  "faq.q3": tx("Fråga 3", "Question 3"),
  "faq.a3": tx("Svar 3", "Answer 3"),
};

/** En mening under gruppens rubrik i editorn: vad sektionen är på sajten. */
const GROUP_DESCRIPTIONS: Record<string, UiText> = {
  hero: tx("Det första besökaren ser – rubrik, kort text och stor bild.", "The first thing visitors see – heading, short text and large image."),
  why: tx("Tre korta anledningar att välja er.", "Three short reasons to choose you."),
  cta: tx("Uppmaningen längst ner på sidan.", "The call to action at the bottom of the page."),
  faq: tx("Vanliga frågor och svar.", "Frequently asked questions and answers."),
  footer: tx("Kontaktuppgifter som visas i sidfoten.", "Contact details shown in the footer."),
};

/** Korta hjälptexter under enskilda fält. Bara där de faktiskt hjälper. */
const FIELD_HINTS: Record<string, UiText> = {
  "hero.title": tx("Kort och tydlig – max ca 60 tecken.", "Short and clear – about 60 characters at most."),
  "hero.subtitle": tx("En eller två meningar om vad ni gör och för vem.", "One or two sentences about what you do and who for."),
  "hero.image": tx("Välj en bred bild i liggande format – den visas stort överst på sidan.", "Choose a wide landscape image – it is shown large at the top of the page."),
  "why.item1": tx("En kort mening, t.ex. \"Fast pris – inga överraskningar\".", "A short sentence, e.g. \"Fixed price – no surprises\"."),
  "why.item2": tx("En kort mening.", "A short sentence."),
  "why.item3": tx("En kort mening.", "A short sentence."),
  "cta.title": tx("Uppmana besökaren att höra av sig, t.ex. \"Begär en kostnadsfri offert\".", "Encourage visitors to get in touch, e.g. \"Request a free quote\"."),
  "footer.orgnr": tx("Skrivs som 556677-8899.", "Written as 556677-8899."),
  "footer.phone": tx("Visas som klickbart nummer på mobilen.", "Shown as a tappable number on mobiles."),
  "footer.email": tx("Visas som klickbar länk på sajten.", "Shown as a clickable link on the site."),
};

export function groupTitle(t: T, prefix: string): string {
  const title = GROUP_TITLES[prefix];
  return title ? t(title) : prefix.charAt(0).toUpperCase() + prefix.slice(1).replace(/[_-]/g, " ");
}

function humanizeSuffix(suffix: string): string {
  // "contactName" -> "contact Name" -> "Contact name"
  const spaced = suffix.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

export function groupDescription(t: T, prefix: string): string | undefined {
  const description = GROUP_DESCRIPTIONS[prefix];
  return description ? t(description) : undefined;
}

export function fieldHint(t: T, key: string): string | undefined {
  const hint = FIELD_HINTS[key];
  return hint ? t(hint) : undefined;
}
/** Svenska namn på vanliga fältsuffix (t.ex. "title" i "about.title"). */
const SUFFIX_LABELS: Record<string, UiText> = {
  phoneLabel: tx("Telefon – vad numret avser", "Phone – what the number is for"),
  phoneAlt: tx("Telefon 2", "Phone 2"),
  phoneAltLabel: tx("Telefon 2 – vad numret avser", "Phone 2 – what the number is for"),
  title: tx("Rubrik", "Heading"),
  subtitle: tx("Underrubrik", "Subheading"),
  intro: tx("Ingress", "Introduction"),
  text: tx("Text", "Text"),
  body: tx("Text", "Text"),
  image: tx("Bild", "Image"),
  button: tx("Knapptext", "Button text"),
  phone: tx("Telefon", "Phone"),
  email: tx("E-post", "Email"),
  address: tx("Besöksadress", "Visiting address"),
  postal: tx("Postadress", "Postal address"),
  hours: tx("Öppettider", "Opening hours"),
  person: tx("Kontaktperson", "Contact person"),
  mapQuery: tx("Adress för karta", "Address for map"),
  name: tx("Namn", "Name"),
  orgnr: tx("Organisationsnummer", "Company registration number"),
  founded: tx("Grundat år", "Year founded"),
};

/** Numrerade fält: "item3" → "Punkt 3", "q2" → "Fråga 2" osv. */
const NUMBERED_LABELS: Record<string, UiText> = {
  item: tx("Punkt", "Point"),
  name: tx("Kontaktperson", "Contact person"),
  role: tx("Roll", "Role"),
  phone: tx("Telefon", "Phone"),
  email: tx("E-post", "Email"),
  text: tx("Text", "Text"),
  count: tx("Antal", "Number"),
  trust: tx("Förtroendepunkt", "Trust point"),
  q: tx("Fråga", "Question"),
  a: tx("Svar", "Answer"),
};

export function fieldLabel(t: T, key: string): string {
  if (FIELD_LABELS[key]) return t(FIELD_LABELS[key]);
  const dotIndex = key.indexOf(".");
  const suffix = dotIndex >= 0 ? key.slice(dotIndex + 1) : key;
  if (SUFFIX_LABELS[suffix]) return t(SUFFIX_LABELS[suffix]);
  const numbered = suffix.match(/^([a-zA-Z]+)(\d+)$/);
  if (numbered && NUMBERED_LABELS[numbered[1]]) {
    return `${t(NUMBERED_LABELS[numbered[1]])} ${numbered[2]}`;
  }
  return humanizeSuffix(suffix);
}

/** Sorteringsordning för kända grupper; okända grupper hamnar sist, i den
 * ordning de påträffas. */
const GROUP_ORDER = [
  "hero", "services", "fleet", "about", "why", "faq", "cta", "contact", "company",
  "recruit", "offert", "tack", "privacy", "footer",
];

export function groupSortIndex(prefix: string): number {
  const idx = GROUP_ORDER.indexOf(prefix);
  return idx === -1 ? GROUP_ORDER.length : idx;
}
