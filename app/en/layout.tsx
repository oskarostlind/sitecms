import type { Metadata } from "next";

/**
 * Engelska sidor (/en/…). Rotlayouten (app/layout.tsx) sätter `<html lang="sv">`
 * för hela appen, och en App Router-rotlayout kan inte ha olika `lang` utan att
 * alla routes flyttas in i route groups med egna rotlayouter. Därför markeras
 * den engelska delen här med `lang="en"` på omslaget, vilket gäller för allt
 * innehåll inuti (skärmläsare och översättningsverktyg följer det). Se
 * docs/ORGANISK.md, "Kvar", för flytten som ger `<html lang="en">`.
 */
export const metadata: Metadata = {
  openGraph: { locale: "en_US", siteName: "sitecms" },
};

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return <div lang="en">{children}</div>;
}
