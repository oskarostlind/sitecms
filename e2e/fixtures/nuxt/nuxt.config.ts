// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
// Fixturen för e2e: SSR med node-preset, modulen från arbetskatalogen.
export default defineNuxtConfig({
  compatibilityDate: "2026-01-01",
  modules: ["sitecms-nuxt"],
  devtools: { enabled: false },
  telemetry: false,
  // Sidan cachas av Nitro tills sitecms-webhooken tömmer cachen (smoke.mjs kontrollerar det).
  routeRules: {
    "/": { swr: 3600 },
  },
  sitecms: {
    analytics: true,
    preview: true,
    cacheSeconds: 300,
  },
});
