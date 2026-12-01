/**
 * Trafik — egen cookiefri pixel (sitecms-next 0.6).
 *
 *   // app/api/sitecms/events/route.ts
 *   export { POST } from "sitecms-next/analytics";
 *
 *   // app/layout.tsx, sist i <body>
 *   import { SitecmsAnalytics } from "sitecms-next/analytics";
 *   <SitecmsAnalytics />
 *
 * Komponenten skickar sidvisningar till sajtens egen route, som fyller på
 * IP, user agent och land från anropet och skickar vidare till sitecms med
 * API-nyckeln. Nyckeln når aldrig webbläsaren, routen är first-party och
 * sitecms lagrar bara dagsaggregat (aldrig IP, UA eller råevents).
 *
 * I förhandsgranskningen (draft mode) renderar `<SitecmsAnalytics />` null,
 * så panelens klick aldrig räknas som trafik.
 */
import { Suspense } from "react";
import { ANALYTICS_ROUTE_PATH, handleEvents } from "sitecms-js/analytics";
import { isPreview } from "./index.js";
import { SitecmsAnalyticsClient } from "./analytics-client.js";

export { isPreview };
export type { SitecmsAnalyticsClientProps, AnalyticsPayload } from "./analytics-client.js";
export { shouldTrack, utmQuery } from "./analytics-client.js";

/** Sökvägen som `sitecms-next init` skapar routen på. */
export { ANALYTICS_ROUTE_PATH };
export type { AnalyticsEvent } from "sitecms-js/analytics";

export type AnalyticsRouteOptions = {
  /** Bas-URL till sitecms. Default CMS_API_URL, annars "https://sitecms.se". */
  apiUrl?: string;
  /** Sajtens slug (valfri, som klienten). Default CMS_SITE om apiKey inte anges. */
  site?: string;
  /** API-nyckel. Default CMS_API_KEY. */
  apiKey?: string;
  /** Egen fetch, t.ex. för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
  /** Max väntetid på sitecms i ms. Default 5000. */
  timeoutMs?: number;
};

/**
 * Skapar events-routen. Utelämnade värden läses från miljön på samma sätt
 * som `createSitecms` (CMS_API_KEY, CMS_API_URL, CMS_SITE).
 *
 * `POST` läser `{ p, r, q }` från webbläsaren (max 2 kB), lägger till `ua`,
 * `ip` och `c` från anropet och skickar `{ events: [{…}] }` till
 * `${apiBase}/events` med `x-api-key` och 5 s timeout. Svarar alltid 204
 * till webbläsaren — även när sitecms svarar fel eller inte svarar i tid (en
 * varning i loggen, högst en per process) och även utan CMS_API_KEY (då
 * skickas inget vidare). Själva hanteringen är `handleEvents` i sitecms-js.
 */
export function createAnalyticsRoute(options: AnalyticsRouteOptions = {}) {
  return async function POST(request: Request): Promise<Response> {
    return handleEvents(request, options);
  };
}

/** Events-routen med standardinställningar (läser CMS_API_KEY, CMS_API_URL, CMS_SITE). */
export const POST = createAnalyticsRoute();

// ---------------------------------------------------------------------------
// <SitecmsAnalytics /> — i app/layout.tsx
// ---------------------------------------------------------------------------

export type SitecmsAnalyticsProps = {
  /** Sajtens route som tar emot sidvisningar. Default "/api/sitecms/events". */
  endpoint?: string;
};

/**
 * Async serverkomponent. Renderar null i sitecms förhandsgranskning
 * (`isPreview()`), annars klientkomponenten som skickar sidvisningar.
 *
 * Klientkomponenten läser `usePathname()` och ligger därför i en egen
 * `<Suspense>`: med `cacheComponents` (standard i create-next-app från
 * Next.js 16) stoppar annars hooken förrenderingen av varje dynamisk route
 * ("usePathname() in a Client Component outside of <Suspense>"), även när
 * sidan själv har Suspense. Komponenten renderar ingen markup, så
 * fallbacken är null och ingenting ändras för äldre Next-versioner.
 */
export async function SitecmsAnalytics(props: SitecmsAnalyticsProps = {}) {
  if (await isPreview()) return null;
  return (
    <Suspense fallback={null}>
      <SitecmsAnalyticsClient endpoint={props.endpoint ?? ANALYTICS_ROUTE_PATH} />
    </Suspense>
  );
}
