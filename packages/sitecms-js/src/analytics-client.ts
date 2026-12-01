/**
 * Trafikpixeln, klientdelen — vanilla, inga beroenden, inga cookies.
 *
 *   import { startAnalytics } from "sitecms-js/analytics-client";
 *   startAnalytics();                              // skickar till /api/sitecms/events
 *
 * Skickar en sidvisning `{ p, r, q }` till sajtens egen route vid start och
 * vid varje byte av pathname (pushState/popstate, eller `track()` från ett
 * ramverks router). Inget skickas i förhandsgranskningen, på localhost, från
 * automatiserade webbläsare (`navigator.webdriver`) eller kända bottar, och
 * aldrig samma pathname två gånger i rad. Inga cookies, ingen localStorage.
 */
import { ANALYTICS_ROUTE_PATH } from "./constants.js";

export { ANALYTICS_ROUTE_PATH };

/** Det klienten skickar till sajtens route. */
export type AnalyticsPayload = { p: string; r?: string; q?: string };

function isLocalHost(hostname: string): boolean {
  const host = (hostname || "").toLowerCase();
  return host === "" || host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

/**
 * Ren regel för om en sidvisning ska skickas: pathname måste finnas, inte
 * vara samma som förra, inte komma från localhost och inte från en
 * automatiserad webbläsare (`navigator.webdriver`).
 */
export function shouldTrack(pathname: string | null | undefined, prev: string | null | undefined, hostname: string, webdriver: boolean): boolean {
  if (!pathname) return false;
  if (webdriver) return false;
  if (isLocalHost(hostname)) return false;
  if (prev && prev === pathname) return false;
  return true;
}

/** Querysträngen utan `?`, men bara om den innehåller en utm-parameter (annars tom). */
export function utmQuery(search: string | null | undefined): string {
  const value = (search || "").replace(/^\?/, "");
  return /(^|&)utm_[a-z]+=/i.test(value) ? value.slice(0, 500) : "";
}

const BOT_UA =
  /bot\b|bot\/|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link preview|whatsapp|telegrambot|headlesschrome|phantomjs|lighthouse|pagespeed|pingdom|uptimerobot|gtmetrix|python-requests|curl\/|wget\//i;

/** true för kända bottar och verktyg (sökmotorer, länkförhandsvisningar, headless-webbläsare, mätverktyg). */
export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  return BOT_UA.test(userAgent || "");
}

/**
 * Content-Type för sidvisningarna. `application/json` (default) går igenom
 * ramverkens CSRF-/origin-skydd för formulär (Astro `security.checkOrigin`,
 * SvelteKit `csrf.checkOrigin`), som stoppar `text/plain`-POST när origin inte
 * matchar (t.ex. bakom en proxy). Routen är alltid på sajtens egen origin, så
 * ingen CORS-preflight behövs. `text/plain;charset=UTF-8` är det äldre
 * formatet (sitecms-next behåller det); `handleEvents` tar emot båda.
 */
export const ANALYTICS_CONTENT_TYPE = "application/json";

export type SendPageviewOptions = {
  /** Default `application/json`. */
  contentType?: string;
};

/** Skickar en sidvisning med `sendBeacon`, annars `fetch keepalive`. */
export function sendPageview(endpoint: string, payload: AnalyticsPayload, options: SendPageviewOptions = {}): void {
  const body = JSON.stringify(payload);
  const contentType = options.contentType?.trim() || ANALYTICS_CONTENT_TYPE;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      // Äldre webbläsare kastar på en Blob med annan typ än text/plain — då tar fetch över.
      const blob = new Blob([body], { type: contentType });
      if (navigator.sendBeacon(endpoint, blob)) return;
    }
  } catch {
    // Faller tillbaka på fetch nedan.
  }
  try {
    void fetch(endpoint, {
      method: "POST",
      body,
      keepalive: true,
      credentials: "omit",
      headers: { "content-type": contentType },
    }).catch(() => {});
  } catch {
    // Inget att göra — pixeln får aldrig störa sidan.
  }
}

export type StartAnalyticsOptions = {
  /** Sajtens route som tar emot sidvisningar. Default "/api/sitecms/events". */
  endpoint?: string;
  /**
   * true → skicka ingenting (t.ex. när servern vet att sidan visas i
   * förhandsgranskningen). Sidor där `sitecms-js/preview-client` körs
   * (`<html data-sitecms-preview>`) skickar aldrig något.
   */
  disabled?: boolean;
  /**
   * Följ navigering i ett SPA automatiskt (history.pushState/replaceState och
   * popstate). Default true. Sätt false om ramverkets router anropar `track()`.
   */
  history?: boolean;
  /** Content-Type för sidvisningarna. Default `application/json` (se `ANALYTICS_CONTENT_TYPE`). */
  contentType?: string;
};

export type AnalyticsController = {
  /** Skickar en sidvisning för `pathname` (default nuvarande), om reglerna tillåter. */
  track(pathname?: string): void;
  /** Slutar följa navigering. */
  stop(): void;
};

/** Ska den här sidan aldrig räknas? (förhandsgranskning, webdriver, bot) */
function blockedPage(): boolean {
  try {
    if (document.documentElement.hasAttribute("data-sitecms-preview")) return true;
    const nav = navigator as Navigator & { webdriver?: boolean };
    if (nav.webdriver) return true;
    return isBotUserAgent(nav.userAgent);
  } catch {
    return true;
  }
}

/**
 * Startar trafikpixeln: en sidvisning direkt och sedan vid varje byte av
 * pathname. Gör ingenting utanför en webbläsare.
 */
export function startAnalytics(options: StartAnalyticsOptions = {}): AnalyticsController {
  if (typeof window === "undefined" || typeof document === "undefined") return { track() {}, stop() {} };
  const endpoint = options.endpoint ?? ANALYTICS_ROUTE_PATH;
  let prev: string | null = null;

  const track = (pathname?: string) => {
    if (options.disabled || blockedPage()) return;
    const path = pathname ?? window.location.pathname;
    const webdriver = Boolean((navigator as Navigator & { webdriver?: boolean }).webdriver);
    if (!shouldTrack(path, prev, window.location.hostname, webdriver)) return;
    const first = prev === null;
    prev = path;
    const payload: AnalyticsPayload = { p: path };
    // document.referrer gäller bara första visningen; vid navigering inom
    // sajten är referern sajten själv.
    const referrer = first ? document.referrer : "";
    if (referrer) payload.r = referrer.slice(0, 2000);
    const q = utmQuery(window.location.search);
    if (q) payload.q = q;
    sendPageview(endpoint, payload, { contentType: options.contentType });
  };

  const cleanups: (() => void)[] = [];
  if (options.history !== false) {
    const onChange = () => setTimeout(() => track(), 0);
    const h = window.history;
    const originalPush = h.pushState;
    const originalReplace = h.replaceState;
    h.pushState = function (this: History, ...args: Parameters<History["pushState"]>) {
      const result = originalPush.apply(this, args);
      onChange();
      return result;
    };
    h.replaceState = function (this: History, ...args: Parameters<History["replaceState"]>) {
      const result = originalReplace.apply(this, args);
      onChange();
      return result;
    };
    window.addEventListener("popstate", onChange);
    cleanups.push(() => {
      if (h.pushState !== originalPush) h.pushState = originalPush;
      if (h.replaceState !== originalReplace) h.replaceState = originalReplace;
      window.removeEventListener("popstate", onChange);
    });
  }

  track();
  return {
    track,
    stop() {
      while (cleanups.length) cleanups.pop()!();
    },
  };
}
