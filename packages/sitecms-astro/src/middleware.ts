/**
 * Middleware som integrationen lägger in (order "pre"). Den gör tre saker, och bara för sidor som
 * renderas vid anropet (förrenderade sidor har ingen riktig request):
 *
 * 1. kör resten av anropet i förfrågans kontext, så att `getContent()` hittar förhandsgranskningens
 *    token utan att sidan skickar in `Astro` (se `sitecms-astro` → `ContentOptions.request`),
 * 2. lägger `Astro.locals.sitecms = { preview, previewToken }`,
 * 3. i förhandsgranskningen (cookien `sitecms_preview` finns): `Content-Security-Policy:
 *    frame-ancestors …` så att panelen får bädda in sajten, tar bort `X-Frame-Options` och
 *    svarar `Cache-Control: private, no-store`.
 */
import { previewFrameHeaders, readPreviewState } from "sitecms-js/preview";
import type { EnvSource } from "sitecms-js/preview";
import { runWithRequest } from "./context.js";
import { runtimeEnv } from "./env.js";

/** Det middlewaren behöver av Astros `APIContext`. */
export type MiddlewareContext = {
  request: Request;
  isPrerendered?: boolean;
  locals: Record<string, unknown>;
};

export type MiddlewareOptions = {
  /** Origins som får bädda in sajten (default: sitecms-panelen, ur CMS_API_URL vid anropet). */
  panelOrigins?: string[];
  /** Läs CMS_API_URL härifrån före `process.env`. Default: `locals.runtime.env` när adaptern har den. */
  env?: EnvSource;
};

/** Ersätter `frame-ancestors` i en befintlig CSP (andra direktiv behålls). */
export function mergeFrameAncestors(existing: string | null, ours: string): string {
  const kept = (existing ?? "")
    .split(";")
    .map((d) => d.trim())
    .filter((d) => d && !/^frame-ancestors(\s|$)/i.test(d));
  return [...kept, ours].join("; ");
}

/**
 * Sätter förhandsgranskningens svarsheaders. Oföränderliga svar byggs om. Panelens origin räknas
 * vid anropet (CMS_API_URL ur `env`, annars `process.env`), inte vid bygget.
 */
export function applyPreviewHeaders(response: Response, panelOrigins?: string[], env?: EnvSource): Response {
  const csp = previewFrameHeaders(panelOrigins, { env }).find((h) => h.key === "Content-Security-Policy")?.value;
  const apply = (headers: Headers) => {
    if (csp) headers.set("Content-Security-Policy", mergeFrameAncestors(headers.get("Content-Security-Policy"), csp));
    headers.delete("X-Frame-Options");
    headers.set("Cache-Control", "private, no-store");
  };
  try {
    apply(response.headers);
    return response;
  } catch {
    const copy = new Response(response.body, { status: response.status, statusText: response.statusText, headers: new Headers(response.headers) });
    apply(copy.headers);
    return copy;
  }
}

export function createMiddleware(options: MiddlewareOptions = {}) {
  return async function onRequest(context: MiddlewareContext, next: () => Promise<Response>): Promise<Response> {
    // Förrenderade sidor: ingen request att läsa (och Astro varnar om man rör headers).
    if (context.isPrerendered) return next();
    const state = readPreviewState(context.request);
    const token = state?.token ?? null;
    context.locals.sitecms = { preview: token !== null, previewToken: token };
    const response = await runWithRequest({ request: context.request, token }, next);
    return token ? applyPreviewHeaders(response, options.panelOrigins, options.env ?? runtimeEnv(context.locals)) : response;
  };
}
