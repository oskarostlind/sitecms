import type { GuideFaq, GuideSection, GuideSource } from "../guides/types";

export type CompareRow = {
  /** Vad som jämförs, t.ex. "Prismodell". */
  aspect: string;
  /** Konkurrentens kolumn. */
  them: string;
  /** sitecms kolumn. */
  us: string;
};

/**
 * En jämförelsesida: /jamfor/<slug>. Datadriven som guiderna.
 * Regler: inga exakta konkurrentpriser (beskriv modellen, länka prissidan),
 * varje påstående om konkurrenten ska kunna beläggas av en källa i `sources`,
 * och sitecms-kolumnen ska stämma med koden (lib/site-facts.ts, /docs).
 */
export type CompareEntry = {
  slug: string;
  name: string;
  /** <title> utan suffix, max 50 tecken. */
  title: string;
  h1: string;
  /** Meta description, 110-160 tecken. */
  description: string;
  published: string;
  modified: string;
  /** Datum då påståendena om konkurrenten senast kontrollerades mot deras egna sidor. */
  reviewed: string;
  /** Direkt svar, 2-3 meningar som kan citeras rakt av. */
  answer: string;
  /** En mening om vad konkurrenten är (för översikter och "bästa CMS"-sidor). */
  summary: string;
  /** Prismodellen i en mening, utan belopp. */
  pricingModel: string;
  /** För vem konkurrenten passar bäst, kort. */
  bestFor: string;
  officialUrl: string;
  pricingUrl: string | null;
  rows: CompareRow[];
  chooseThem: string[];
  chooseUs: string[];
  /** Extra avsnitt efter tabellen (valfria). */
  sections: GuideSection[];
  faq: GuideFaq[];
  sources: GuideSource[];
};
