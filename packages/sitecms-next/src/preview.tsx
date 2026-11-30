/**
 * Live-förhandsgranskning för Next.js App Router (sitecms-next 0.4).
 *
 *   // app/api/sitecms/preview/route.ts
 *   export { GET } from "sitecms-next/preview";
 *
 *   // app/layout.tsx, sist i <body>
 *   import { SitecmsPreview } from "sitecms-next/preview";
 *   <SitecmsPreview />
 *
 *   // next.config.ts — låt panelen bädda in sajten
 *   import { previewFrameHeaders } from "sitecms-next/preview";
 *   headers: async () => [{ source: "/:path*", headers: previewFrameHeaders() }]
 *
 * Panelen öppnar `/api/sitecms/preview?token=…&path=/` i en iframe. Routen
 * verifierar token mot sitecms, slår på draft mode och sätter cookies som
 * fungerar i en iframe från en annan domän (partitioned, SameSite=None).
 * `getContent()` hämtar då osparade ändringar, och `<SitecmsPreview />`
 * pratar med panelen via postMessage.
 *
 * `next/headers` importeras dynamiskt: modulen går att importera utanför
 * Next (t.ex. i next.config) och statiska sidor förblir statiska.
 */
import { PREVIEW_COOKIE, PREVIEW_ORIGIN_COOKIE, isPreview } from "./index.js";
import {
  PREVIEW_LOCALE_COOKIE,
  PREVIEW_LOCALE_PARAM,
  PREVIEW_MAX_AGE,
  PREVIEW_ROUTE_PATH,
  cleanPreviewLocale,
  isLocalHttp,
  normalizeOrigin,
  previewCookieAttributes,
  previewErrorPage,
  previewFrameHeaders,
  previewRedirect,
  safePreviewPath,
  verifyPreviewToken,
} from "sitecms-js/preview";
import type { PreviewCookieAttributes } from "sitecms-js/preview";
import { SitecmsPreviewClient } from "./preview-client.js";

export { isPreview, previewFrameHeaders, safePreviewPath, PREVIEW_ROUTE_PATH };
export type { SitecmsPreviewClientProps } from "./preview-client.js";
// Meddelandeprotokollet (v1) — typer för den som vill bygga egen klient/panel.
export type { PreviewField, PreviewPanelMessage, PreviewSiteMessage } from "sitecms-js/preview";

/** Nexts draft mode-cookie. */
const BYPASS_COOKIE = "__prerender_bypass";

// ---------------------------------------------------------------------------
// Hjälpfunktioner
// ---------------------------------------------------------------------------

type CookieOptions = Partial<PreviewCookieAttributes> & {
  name: string;
  value: string;
  maxAge?: number;
  expires?: Date;
};

type CookieStoreLike = {
  get(name: string): { value?: string } | undefined;
  set(options: CookieOptions): unknown;
};

type DraftModeLike = { isEnabled: boolean; enable(): void; disable(): void };

/** Det som används från `next/headers`. Värdena kan vara synkrona (Next 14) eller promises (Next 15+). */
export type NextHeadersLike = {
  draftMode: () => unknown;
  cookies: () => unknown;
};

async function loadNextHeaders(): Promise<NextHeadersLike | null> {
  try {
    return (await import("next/headers.js")) as unknown as NextHeadersLike;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Route: GET /api/sitecms/preview
// ---------------------------------------------------------------------------

export type PreviewRouteOptions = {
  /** Bas-URL till sitecms. Default CMS_API_URL, annars "https://sitecms.se". */
  apiUrl?: string;
  /** Sajtens slug (valfri, som klienten). Default CMS_SITE om apiKey inte anges. */
  site?: string;
  /** API-nyckel. Default CMS_API_KEY. */
  apiKey?: string;
  /** Egen fetch, t.ex. för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
  /** Ersätter `next/headers` (för tester). */
  nextHeaders?: () => Promise<NextHeadersLike | null> | NextHeadersLike | null;
};

const MSG_NO_NEXT = "Routen kräver Next.js App Router (next/headers saknas).";

/**
 * Skapar preview-routen. Utelämnade värden läses från miljön på samma sätt
 * som `createSitecms` (CMS_API_KEY, CMS_API_URL, CMS_SITE).
 *
 * - `GET ?token=<t>&path=<p>` verifierar token mot `{apiBase}/preview`, slår
 *   på draft mode, sätter cookies och skickar vidare (307) till `path`.
 * - `GET ?disable=1&path=<p>` stänger av draft mode, rensar cookies och
 *   skickar vidare till `path`.
 */
export function createPreviewRoute(options: PreviewRouteOptions = {}) {
  return async function GET(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const path = safePreviewPath(url.searchParams.get("path"));
    const attrs = previewCookieAttributes(isLocalHttp(url, request.headers));

    const next = await (options.nextHeaders ? options.nextHeaders() : loadNextHeaders());
    if (!next) return previewErrorPage(500, MSG_NO_NEXT);

    if (url.searchParams.has("disable")) {
      const draft = (await next.draftMode()) as DraftModeLike;
      draft.disable();
      const store = (await next.cookies()) as CookieStoreLike;
      // Samma attribut som när de sattes: en partitioned cookie raderas bara
      // av en Set-Cookie som också är partitioned.
      for (const name of [BYPASS_COOKIE, PREVIEW_COOKIE, PREVIEW_ORIGIN_COOKIE]) {
        store.set({ name, value: "", ...attrs, expires: new Date(0) });
      }
      if (store.get(PREVIEW_LOCALE_COOKIE)) store.set({ name: PREVIEW_LOCALE_COOKIE, value: "", ...attrs, expires: new Date(0) });
      return previewRedirect(path);
    }

    // Token, nyckel och svaret från sitecms kontrolleras i sitecms-js.
    const verified = await verifyPreviewToken(url.searchParams.get("token"), options);
    if (!verified.ok) return previewErrorPage(verified.status, verified.message);
    const token = url.searchParams.get("token")!.trim();

    const draft = (await next.draftMode()) as DraftModeLike;
    draft.enable();
    const store = (await next.cookies()) as CookieStoreLike;
    // Skriv om Nexts draft mode-cookie så att den skickas i en iframe från en
    // annan domän (samma trick som next-sanity).
    const bypass = store.get(BYPASS_COOKIE)?.value;
    if (bypass) store.set({ name: BYPASS_COOKIE, value: bypass, ...attrs });
    store.set({ name: PREVIEW_COOKIE, value: token, ...attrs, maxAge: PREVIEW_MAX_AGE });
    store.set({ name: PREVIEW_ORIGIN_COOKIE, value: verified.panelOrigin, ...attrs, maxAge: PREVIEW_MAX_AGE });
    // Språket som panelen förhandsgranskar (sitecms 1.0); utan → standardspråket.
    const locale = cleanPreviewLocale(url.searchParams.get(PREVIEW_LOCALE_PARAM));
    if (locale) store.set({ name: PREVIEW_LOCALE_COOKIE, value: locale, ...attrs, maxAge: PREVIEW_MAX_AGE });
    else if (store.get(PREVIEW_LOCALE_COOKIE)) store.set({ name: PREVIEW_LOCALE_COOKIE, value: "", ...attrs, expires: new Date(0) });
    return previewRedirect(path);
  };
}

/** Preview-routen med standardinställningar (läser CMS_API_KEY, CMS_API_URL, CMS_SITE). */
export const GET = createPreviewRoute();

// ---------------------------------------------------------------------------
// <SitecmsPreview /> — i app/layout.tsx
// ---------------------------------------------------------------------------

export type SitecmsPreviewProps = {
  /** Sökvägen till preview-routen (för "Avsluta"). Default "/api/sitecms/preview". */
  routePath?: string;
};

/**
 * Async serverkomponent. Renderar ingenting om draft mode inte är på (och
 * läser då inga cookies, så statiska sidor förblir statiska). Annars
 * klientkomponenten som pratar med panelen, med panelens origin från cookien.
 */
export async function SitecmsPreview(props: SitecmsPreviewProps = {}) {
  const next = await loadNextHeaders();
  if (!next) return null;
  let panelOrigin: string | null = null;
  try {
    const draft = (await next.draftMode()) as DraftModeLike | null;
    if (!draft?.isEnabled) return null;
    const store = (await next.cookies()) as CookieStoreLike;
    panelOrigin = normalizeOrigin(store.get(PREVIEW_ORIGIN_COOKIE)?.value);
  } catch {
    return null;
  }
  const routePath = safePreviewPath(props.routePath ?? PREVIEW_ROUTE_PATH).replace(/[?#].*$/, "");
  return <SitecmsPreviewClient panelOrigin={panelOrigin} exitHref={`${routePath}?disable=1`} />;
}
