/**
 * Klientskriptet (webbläsaren): besöksstatistik och live-förhandsgranskning. Integrationen
 * injicerar `boot()` på varje sida; `<SitecmsAnalytics />` anropar den bara för statistiken.
 *
 * - Förhandsgranskning: bara när cookien `sitecms_preview_panel` finns (sätts av
 *   /api/sitecms/preview och bär panelens origin). Då laddas `sitecms-js/preview-client` (egen
 *   chunk) och ingen statistik skickas.
 * - Statistik: `sitecms-js/analytics-client`, cookiefri, till /api/sitecms/events.
 */
import { ANALYTICS_ROUTE_PATH, PREVIEW_ROUTE_PATH } from "sitecms-js";

export const PREVIEW_PANEL_COOKIE = "sitecms_preview_panel";

export type BootOptions = {
  /** Skicka sidvisningar. `true` eller inställningar; default false. */
  analytics?: boolean | { endpoint?: string; history?: boolean };
  /** Starta förhandsgranskningens klientdel när cookien finns. Default true. */
  preview?: boolean | { exitPath?: string };
};

/** Panelens origin ur `document.cookie`, eller null (saknas eller ogiltig). */
export function readPanelOrigin(cookieHeader: string): string | null {
  for (const part of cookieHeader.split(";")) {
    const i = part.indexOf("=");
    if (i < 0 || part.slice(0, i).trim() !== PREVIEW_PANEL_COOKIE) continue;
    let value = part.slice(i + 1).trim();
    try {
      value = decodeURIComponent(value);
    } catch {
      return null;
    }
    try {
      const url = new URL(value);
      if ((url.protocol !== "https:" && url.protocol !== "http:") || url.origin !== value) return null;
      return url.origin;
    } catch {
      return null;
    }
  }
  return null;
}

type Flags = { __sitecmsPreview?: boolean; __sitecmsAnalytics?: boolean };

/** Startar det som valts. Kan anropas flera gånger (var del startas högst en gång per sida). */
export async function boot(options: BootOptions = {}): Promise<void> {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const flags = window as unknown as Flags;
  const panelOrigin = readPanelOrigin(document.cookie);

  if (panelOrigin) {
    // Förhandsgranskning: aldrig statistik, och högst en start.
    if (options.preview === false || flags.__sitecmsPreview) return;
    flags.__sitecmsPreview = true;
    // Markera sidan direkt så att statistik som startar parallellt (komponenten) ser det.
    document.documentElement.setAttribute("data-sitecms-preview", "");
    const { startPreview } = await import("sitecms-js/preview-client");
    const exitPath = typeof options.preview === "object" && options.preview.exitPath ? options.preview.exitPath : PREVIEW_ROUTE_PATH;
    startPreview({ panelOrigin, exitHref: `${exitPath}?disable=1` });
    return;
  }

  const analytics = options.analytics;
  if (!analytics || flags.__sitecmsAnalytics) return;
  flags.__sitecmsAnalytics = true;
  const { startAnalytics } = await import("sitecms-js/analytics-client");
  const settings = typeof analytics === "object" ? analytics : {};
  startAnalytics({ endpoint: settings.endpoint ?? ANALYTICS_ROUTE_PATH, history: settings.history });
}
