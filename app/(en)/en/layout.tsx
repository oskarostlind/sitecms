import type { Metadata } from "next";

/**
 * Engelska sidor (/en/…). `<html lang="en">` sätts av rotlayouten
 * app/(en)/layout.tsx (route group). Här: den engelska Open Graph-locale:n.
 */
export const metadata: Metadata = {
  openGraph: { locale: "en_US", siteName: "sitecms" },
};

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return children;
}
