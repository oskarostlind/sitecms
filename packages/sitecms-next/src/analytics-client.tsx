"use client";
/**
 * Klientdelen av trafikpixeln. Renderas av `<SitecmsAnalytics />`
 * (sitecms-next/analytics) — använd den i stället för att importera den här
 * direkt, så att inget skickas i förhandsgranskningen.
 *
 * Skickar en sidvisning till sajtens egen route (`/api/sitecms/events`) vid
 * mount och vid varje byte av pathname (inte vid hash/query). Inga cookies,
 * ingen localStorage, inget skript från tredje part. Skippar `localhost`,
 * `navigator.webdriver` och dubbletter av samma pathname i rad.
 */
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation.js";
import { sendPageview, shouldTrack, utmQuery } from "sitecms-js/analytics-client";
import type { AnalyticsPayload } from "sitecms-js/analytics-client";

/** Content-Type för sidvisningarna i sitecms-next (oförändrad sedan 0.6). */
const LEGACY_CONTENT_TYPE = "text/plain;charset=UTF-8";

export type SitecmsAnalyticsClientProps = {
  /** Sajtens route som tar emot sidvisningar. Default "/api/sitecms/events". */
  endpoint?: string;
};

// Reglerna och sändningen delas med andra ramverk via sitecms-js.
export { shouldTrack, utmQuery };
export type { AnalyticsPayload };

export function SitecmsAnalyticsClient({ endpoint = "/api/sitecms/events" }: SitecmsAnalyticsClientProps) {
  const pathname = usePathname();
  const prev = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const webdriver = Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver);
    if (!shouldTrack(pathname, prev.current, window.location.hostname, webdriver)) return;
    const first = prev.current === null;
    prev.current = pathname;
    const payload: AnalyticsPayload = { p: pathname! };
    // document.referrer är sidan som ledde hit och gäller bara första
    // visningen; vid navigering inom sajten är referern sajten själv.
    const referrer = first ? document.referrer : "";
    if (referrer) payload.r = referrer.slice(0, 2000);
    const q = utmQuery(window.location.search);
    if (q) payload.q = q;
    // sitecms-next behåller text/plain (som ≤ 0.7.0): enkel CORS-request utan
    // preflight, och Next.js route handlers har inget CSRF-skydd som stoppar den.
    // Befintliga sajter (middleware, brandväggsregler) ser exakt samma anrop.
    sendPageview(endpoint, payload, { contentType: LEGACY_CONTENT_TYPE });
  }, [pathname, endpoint]);

  return null;
}

export default SitecmsAnalyticsClient;
