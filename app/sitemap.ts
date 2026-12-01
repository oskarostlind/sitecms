import type { MetadataRoute } from "next";
import { COMPARISONS, latestComparisonDate } from "@/lib/compare";
import { GUIDES } from "@/lib/guides";
import { BYTA_PAGES, DOCS_PAGES, PAGES } from "@/lib/pages";
import { EN_COMPARISONS, latestEnComparisonDate } from "@/lib/compare/en";
import { EN_PAGES } from "@/lib/en/pages";
import { absoluteUrl } from "@/lib/seo";
import { DOCS_MODIFIED, LAUNCH_DATE, RELEASE_DATE } from "@/lib/site-facts";

const latest = (...dates: string[]) => dates.sort().at(-1) as string;
const pageModified = (slug: string) => PAGES.find((p) => p.slug === slug)?.modified ?? RELEASE_DATE;

/**
 * Bara sidor med eget innehåll och som får indexeras. Panelen, engångslänkar och
 * inloggning/registrering (noindex via header) är utelämnade. lastModified
 * kommer ur datat där det finns.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const latestGuide = GUIDES.map((g) => g.modified).sort().at(-1) ?? LAUNCH_DATE;
  const latestPage = PAGES.map((p) => p.modified).sort().at(-1) ?? LAUNCH_DATE;
  return [
    { url: absoluteUrl("/"), lastModified: latest(LAUNCH_DATE, latestPage), changeFrequency: "monthly", priority: 1 },
    { url: absoluteUrl("/priser"), lastModified: RELEASE_DATE, changeFrequency: "monthly", priority: 0.9 },
    ...PAGES.filter((p) => p.slug !== "om" && p.slug !== "fakta").map((p) => ({
      url: absoluteUrl(`/${p.slug}`),
      lastModified: p.modified,
      changeFrequency: "monthly" as const,
      priority: p.slug === "vad-ar-ett-cms" || p.slug === "funktioner" ? 0.9 : 0.8,
    })),
    { url: absoluteUrl("/byta"), lastModified: BYTA_PAGES.map((p) => p.modified).sort().at(-1) ?? LAUNCH_DATE, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/ordlista"), lastModified: RELEASE_DATE, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/jamfor"), lastModified: latestComparisonDate(), changeFrequency: "monthly", priority: 0.9 },
    ...COMPARISONS.map((c) => ({
      url: absoluteUrl(`/jamfor/${c.slug}`),
      lastModified: c.modified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: absoluteUrl("/guider"), lastModified: latestGuide, changeFrequency: "weekly", priority: 0.9 },
    ...GUIDES.map((g) => ({
      url: absoluteUrl(`/guider/${g.slug}`),
      lastModified: g.modified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: absoluteUrl("/docs"), lastModified: latest(DOCS_MODIFIED, ...DOCS_PAGES.map((p) => p.modified)), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/fakta"), lastModified: pageModified("fakta"), changeFrequency: "monthly", priority: 0.6 },
    { url: absoluteUrl("/om"), lastModified: pageModified("om"), changeFrequency: "yearly", priority: 0.5 },
    ...EN_PAGES.map((p) => ({
      url: absoluteUrl(`/${p.slug}`),
      lastModified: p.modified,
      changeFrequency: "monthly" as const,
      priority: p.slug === "en" || p.slug === "en/features" ? 0.8 : 0.7,
    })),
    { url: absoluteUrl("/en/pricing"), lastModified: RELEASE_DATE, changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/en/compare"), lastModified: latestEnComparisonDate(), changeFrequency: "monthly", priority: 0.7 },
    ...EN_COMPARISONS.map((c) => ({
      url: absoluteUrl(`/en/compare/${c.slug}`),
      lastModified: c.modified,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: absoluteUrl("/integritet"), lastModified: RELEASE_DATE, changeFrequency: "yearly", priority: 0.2 },
  ];
}
