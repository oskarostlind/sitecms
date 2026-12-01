/**
 * SEO-konstanter. Kanonisk värd är hårdkodad (inte läst från APP_URL, som
 * används till mejllänkar och kan peka på en förhandsgranskning). www.sitecms.se
 * och sitecms-zeta.vercel.app ska 308-redirecta hit.
 */
import { PLANS, TRIAL_DAYS } from "./billing/plans";
import { AUTHOR, ENTITY_DESCRIPTION, FRAMEWORKS, GITHUB_URL, NPM_URL, RELEASE_FEATURES } from "./site-facts";

export const SITE_URL = "https://sitecms.se";
export const SITE_NAME = "sitecms";
export const SITE_LOCALE = "sv_SE";
export const CONTACT_EMAIL = "info@oskarostlind.se";

/** Absolut URL för en sökväg ("/docs" → "https://sitecms.se/docs"). */
export function absoluteUrl(path = "/"): string {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`.replace(/\/$/, "") || SITE_URL;
}

/** Robots-värde för sidor som inte ska indexeras (panel, engångslänkar, inloggning). */
export const NOINDEX = { index: false, follow: false } as const;

export type JsonLd = Record<string, unknown>;

export const PERSON_ID = `${SITE_URL}/om#oskar`;

/** Författaren. sameAs innehåller bara profiler som finns och som Oskar äger. */
export const personJsonLd: JsonLd = {
  "@type": "Person",
  "@id": PERSON_ID,
  name: AUTHOR.name,
  url: `${SITE_URL}/om`,
  email: AUTHOR.email,
  homeLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: AUTHOR.place, addressCountry: "SE" } },
  sameAs: ["https://github.com/oskarostlind"],
};

export const organizationJsonLd: JsonLd = {
  "@type": "Organization",
  "@id": `${SITE_URL}/#organization`,
  name: SITE_NAME,
  url: SITE_URL,
  logo: `${SITE_URL}/icon`,
  email: CONTACT_EMAIL,
  description: ENTITY_DESCRIPTION,
  founder: { "@id": PERSON_ID },
  sameAs: [GITHUB_URL, NPM_URL],
};

export const websiteJsonLd: JsonLd = {
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE_NAME,
  inLanguage: "sv-SE",
  publisher: { "@id": `${SITE_URL}/#organization` },
};

function planOffer(plan: (typeof PLANS)[number]): JsonLd {
  const spec = (price: number, duration: "P1M" | "P1Y") => ({
    "@type": "UnitPriceSpecification",
    price,
    priceCurrency: "SEK",
    billingDuration: duration,
  });
  return {
    "@type": "Offer",
    name: plan.name,
    description: `${plan.tagline} ${TRIAL_DAYS} dagar gratis utan kort.`,
    url: `${SITE_URL}/priser`,
    price: plan.monthly,
    priceCurrency: "SEK",
    priceSpecification: [spec(plan.monthly, "P1M"), spec(plan.yearly, "P1Y")],
    availability: "https://schema.org/InStock",
  };
}

/** AggregateOffer + en Offer per plan. Beloppen kommer från lib/billing/plans.ts. */
export function aggregateOfferJsonLd(): JsonLd {
  const monthly = PLANS.map((p) => p.monthly);
  return {
    "@type": "AggregateOffer",
    priceCurrency: "SEK",
    lowPrice: Math.min(...monthly),
    highPrice: Math.max(...monthly),
    offerCount: PLANS.length,
    offers: PLANS.map(planOffer),
  };
}

/**
 * Funktionerna som ingår i alla planer, för SoftwareApplication.featureList.
 * Samma lista på startsidan, /priser och i JSON-LD:n på de engelska sidorna.
 */
export const SOFTWARE_FEATURE_LIST: readonly string[] = [
  "Redigera texter, bilder, inlägg, tjänster och priser",
  ...RELEASE_FEATURES.map((f) => f.name),
  "Live-förhandsgranskning",
  "Offertförfrågningar med bilagor",
  "SEO-poäng och cookiefri besöksstatistik",
  `npm-paket för ${FRAMEWORKS.map((f) => (f.key === "js" ? "ren JavaScript" : f.name)).join(", ")}`,
  "Öppet REST-API",
];

export const softwareJsonLd: JsonLd = {
  "@type": "SoftwareApplication",
  "@id": `${SITE_URL}/#software`,
  name: SITE_NAME,
  url: SITE_URL,
  applicationCategory: "BusinessApplication",
  operatingSystem: "Webb",
  inLanguage: "sv-SE",
  description: ENTITY_DESCRIPTION,
  featureList: [...SOFTWARE_FEATURE_LIST],
  offers: aggregateOfferJsonLd(),
  publisher: { "@id": `${SITE_URL}/#organization` },
};

export function breadcrumbJsonLd(items: { name: string; path: string }[]): JsonLd {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** Article-nod med namngiven författare, synliga datum och bild. */
export function articleJsonLd(opts: {
  path: string;
  headline: string;
  description: string;
  published: string;
  modified: string;
  type?: "Article" | "AboutPage" | "WebPage";
  /** Språk för inLanguage. Standard svenska. */
  lang?: "sv" | "en";
}): JsonLd {
  const url = absoluteUrl(opts.path);
  return {
    "@type": opts.type ?? "Article",
    "@id": `${url}#article`,
    headline: opts.headline,
    name: opts.headline,
    description: opts.description,
    inLanguage: opts.lang === "en" ? "en" : "sv-SE",
    datePublished: opts.published,
    dateModified: opts.modified,
    url,
    mainEntityOfPage: url,
    author: { "@id": PERSON_ID },
    publisher: { "@id": `${SITE_URL}/#organization` },
    image: absoluteUrl("/opengraph-image"),
  };
}

export function faqJsonLd(path: string, faq: { q: string; a: string }[], plain: (t: string) => string): JsonLd {
  return {
    "@type": "FAQPage",
    "@id": `${absoluteUrl(path)}#faq`,
    mainEntity: faq.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: plain(f.a) },
    })),
  };
}

/** Serialiserar en eller flera noder som ett @graph-dokument för <script type="application/ld+json">. */
export function jsonLdScript(...nodes: JsonLd[]): string {
  return JSON.stringify({ "@context": "https://schema.org", "@graph": nodes }).replace(/</g, "\\u003c");
}

/**
 * hreflang-par mellan svenska och engelska sidor (Next metadata: alternates.languages).
 * Båda sidorna i ett par måste ange båda, annars ignorerar Google länkarna.
 * x-default pekar på den svenska sidan: sitecms är byggt för svenska småföretag.
 */
export function hreflangAlternates(sv: string, en: string): Record<string, string> {
  return { sv, en, "x-default": sv };
}
