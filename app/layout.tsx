import "@fontsource-variable/inter";
import type { Metadata } from "next";
import { Analytics } from "@vercel/analytics/next";
import { SITE_LOCALE, SITE_NAME, SITE_URL } from "@/lib/seo";
import { ENTITY_DESCRIPTION } from "@/lib/site-facts";
import "./globals.css";

export const metadata: Metadata = {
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

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="sv">
      <body className="min-h-screen bg-neutral-50 font-sans text-neutral-900 antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
