import "@fontsource-variable/inter";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SITE_LOCALE, SITE_NAME, SITE_URL } from "@/lib/seo";
import { ENTITY_DESCRIPTION } from "@/lib/site-facts";
import "../globals.css";

/**
 * Gemensamt för appens två rotlayouter (route groups, se docs/ORGANISK.md):
 * - app/(sv)/layout.tsx — allt på svenska (marknadssidor, inloggning, panelen) → `<html lang="sv">`
 * - app/(en)/layout.tsx — de engelska sidorna under /en → `<html lang="en">`
 * Route groups påverkar inte URL:erna. Metadata och `<body>` är identiska i båda,
 * så det enda som skiljer är `lang`. Mappen börjar med `_` och är ingen route.
 */
/**
 * Standardbilden från app/opengraph-image.tsx (size, contentType, alt) för sidor
 * som inte ärver den automatiskt i route groups (startsidan, 404).
 */
export const DEFAULT_OG_IMAGE = { url: "/opengraph-image", width: 1200, height: 630, type: "image/png", alt: "sitecms – låt kunden redigera hemsidan själv" };

export const rootMetadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "sitecms – låt kunden redigera hemsidan själv",
    template: "%s | sitecms",
  },
  description: ENTITY_DESCRIPTION,
  applicationName: SITE_NAME,
  openGraph: {
    type: "website",
    locale: SITE_LOCALE,
    siteName: SITE_NAME,
  },
  twitter: { card: "summary_large_image" },
  // Verifiering av Search Console och Bing Webmaster. Inget skrivs ut utan env.
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
  formatDetection: { telephone: false, email: false, address: false },
};

export function RootDocument({ lang, children }: { lang: "sv" | "en"; children: React.ReactNode }) {
  return (
    <html lang={lang}>
      <body className="min-h-screen bg-neutral-50 font-sans text-neutral-900 antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
