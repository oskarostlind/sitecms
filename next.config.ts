import type { NextConfig } from "next";

/**
 * Säkerhetsheaders. När flera regler matchar samma sökväg vinner den sista,
 * så de striktare reglerna ligger efter de allmänna.
 */
const BASE_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
];

/**
 * Sidor som kan visa hemligheter eller bära engångstokens i URL:en
 * (verifiering, återställning, inbjudan): ingen cache i webbläsare eller
 * proxyer, ingen Referer till externa resurser och ingen indexering.
 */
const SENSITIVE_HEADERS = [
  { key: "Cache-Control", value: "private, no-store, max-age=0" },
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const SENSITIVE_PATHS = ["/admin/:path*", "/verify", "/reset", "/invite", "/login", "/signup", "/forgot"];

const nextConfig: NextConfig = {
  /**
   * Två rotlayouter (route groups app/(sv) och app/(en), för rätt `<html lang>`):
   * okända URL:er får då app/global-not-found.tsx (egen html/body, som förut lang="sv").
   */
  experimental: { globalNotFound: true },
  /** Markdown-varianter för AI-läsare: /guider/<slug>.md och /jamfor/<slug>.md. */
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/guider/:slug.md", destination: "/md/guider/:slug" },
        { source: "/jamfor/:slug.md", destination: "/md/jamfor/:slug" },
      ],
      // IndexNow-nyckelfilen /<nyckel>.txt. afterFiles: llms.txt och andra riktiga filer går först.
      afterFiles: [{ source: "/:key([A-Za-z0-9-]{8,128}).txt", destination: "/api/indexnow-key/:key" }],
      fallback: [],
    };
  },
  async headers() {
    return [
      { source: "/:path*", headers: BASE_HEADERS },
      ...SENSITIVE_PATHS.map((source) => ({ source, headers: SENSITIVE_HEADERS })),
    ];
  },
};

export default nextConfig;
