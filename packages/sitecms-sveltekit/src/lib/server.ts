/**
 * sitecms-sveltekit/server — allt som körs på servern i en SvelteKit-app.
 *
 *   // src/hooks.server.ts
 *   export { sitecmsHandle as handle } from "sitecms-sveltekit/server";
 *
 *   // src/routes/+page.server.ts
 *   import { sitecms } from "sitecms-sveltekit/server";
 *   export const load = async (event) => {
 *     const cms = sitecms(event);                // läser CMS_API_KEY, preview-token ur requesten
 *     return { content: await cms.getContent() };
 *   };
 *
 *   // src/routes/api/sitecms/revalidate/+server.ts
 *   export { revalidate as POST } from "sitecms-sveltekit/server";
 *   // src/routes/api/sitecms/events/+server.ts
 *   export { events as POST } from "sitecms-sveltekit/server";
 *   // src/routes/api/sitecms/preview/+server.ts
 *   export { preview as GET } from "sitecms-sveltekit/server";
 *
 * Handlers och klient bygger på sitecms-js (Web Request/Response). API-nyckeln
 * läses bara här, på servern, och skickas aldrig till webbläsaren.
 */
import { createSitecms } from "sitecms-js";
import type { EnvSource as CoreEnvSource, Sitecms, SitecmsOptions as CoreOptions } from "sitecms-js";
import { handleEvents, handlePreview, handleRevalidateWebhook, readPreviewState } from "sitecms-js/server";
import type { RevalidatePayload } from "sitecms-js/server";
import { PREVIEW_MAX_AGE, isLocalHttp, previewCookieAttributes, previewFrameHeaders, serializeCookie } from "sitecms-js/preview";
import { configureSitecms, resolveEnv } from "./env.js";
import type { EnvSource, ResolvedEnv } from "./env.js";

export { configureSitecms };
export type { EnvSource };
export {
  PREVIEW_COOKIE,
  PREVIEW_HEADER,
  PREVIEW_ORIGIN_COOKIE,
  PREVIEW_ROUTE_PATH,
  REVALIDATE_ROUTE_PATH,
  ANALYTICS_ROUTE_PATH,
  SitecmsError,
  createSitecms,
  hashIp,
  verifyWebhook,
  verifyWebhookDetailed,
} from "sitecms-js";
export { getPreviewToken, readPreviewState } from "sitecms-js/server";
export { previewFrameHeaders } from "sitecms-js/preview";
export type { Sitecms };

// ---------------------------------------------------------------------------
// Typer
// ---------------------------------------------------------------------------

/** Förhandsgranskningens läge för en request (finns bara när preview-cookien finns). */
export type SitecmsPreviewState = {
  /** Preview-token (cookien `sitecms_preview`, HttpOnly). Skicka den aldrig till klienten. */
  token: string;
  /** Panelens origin (cookien `sitecms_preview_origin`), eller null. */
  panelOrigin: string | null;
};

/** Det som skickas till `<SitecmsPreview />` — utan token. */
export type SitecmsPreviewClientState = { panelOrigin: string | null };

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace App {
    interface Locals {
      /** Sätts av `sitecmsHandle`: förhandsgranskningens läge, eller null. */
      sitecmsPreview?: SitecmsPreviewState | null;
    }
  }
}

/** Det som används av `RequestEvent`/`ServerLoadEvent` (strukturell typ, så att alla Kit-versioner passar). */
export type SitecmsEvent = {
  request: Request;
  locals?: object;
  getClientAddress?: () => string;
};

/** Alternativ till `sitecms(event, options)`. Utelämnade värden läses från miljön. */
export type SitecmsClientOptions = Omit<Partial<CoreOptions>, "previewToken"> & {
  /** Läs variablerna härifrån före `configureSitecms({ env })` och `process.env`. */
  env?: EnvSource;
  /** Egen källa för preview-token, eller `false` för att stänga av förhandsgranskning. Default: cookien i requesten. */
  previewToken?: CoreOptions["previewToken"];
};

// ---------------------------------------------------------------------------
// Klienten
// ---------------------------------------------------------------------------

function localsOf(event: SitecmsEvent): { sitecmsPreview?: SitecmsPreviewState | null } {
  return (event.locals ?? {}) as { sitecmsPreview?: SitecmsPreviewState | null };
}

/**
 * Förhandsgranskningens läge för requesten: från `event.locals.sitecmsPreview`
 * (satt av `sitecmsHandle`), annars direkt ur cookiesen. null när sidan inte
 * visas i förhandsgranskningen.
 */
export function previewState(event: SitecmsEvent): SitecmsPreviewState | null {
  const fromHook = localsOf(event).sitecmsPreview;
  if (fromHook !== undefined) return fromHook;
  return readPreviewState(event.request);
}

/** true när sidan visas i sitecms förhandsgranskning (preview-cookien finns). */
export function isPreview(event: SitecmsEvent): boolean {
  return previewState(event) !== null;
}

/**
 * Data för `+layout.server.ts` så att `<SitecmsPreview />` vet om den ska starta
 * (bara panelens origin — token följer aldrig med till webbläsaren):
 *
 *   export const load = (event) => sitecmsLayoutData(event);
 *   // data.sitecmsPreview: { panelOrigin } | null
 */
export function sitecmsLayoutData(event: SitecmsEvent): { sitecmsPreview: SitecmsPreviewClientState | null } {
  const state = previewState(event);
  return { sitecmsPreview: state ? { panelOrigin: state.panelOrigin } : null };
}

/**
 * Klienten för den här requesten: läser `CMS_API_KEY`, `CMS_API_URL` och
 * `CMS_SITE` (se `configureSitecms`), och hämtar osparade ändringar när sidan
 * visas i förhandsgranskningen (token ur requesten). `locale` väljer språk.
 *
 *   const cms = sitecms(event, { locale: "en" });
 *   const content = await cms.getContent();
 *
 * Kastar om `CMS_API_KEY` saknas. Skicka `fetch: event.fetch` om anropen ska
 * registreras som beroenden i `load` (för `invalidate(url)`).
 */
export function sitecms(event: SitecmsEvent, options: SitecmsClientOptions = {}): Sitecms {
  const { env: envInput, previewToken, apiKey: apiKeyInput, apiUrl, site, ...rest } = options;
  const env = resolveEnv(envInput);
  const apiKey = apiKeyInput ?? env.CMS_API_KEY;
  if (!apiKey) {
    throw new Error(
      "sitecms-sveltekit: CMS_API_KEY saknas. Sätt den som miljövariabel (produktion) eller i .env.local och skicka " +
        "SvelteKits env till paketet i src/hooks.server.ts: configureSitecms({ env }) — kör `npx sitecms-sveltekit init`.",
    );
  }
  return createSitecms({
    ...rest,
    apiKey,
    apiUrl: apiUrl ?? env.CMS_API_URL,
    // Som i sitecms-js: en uttryckligt angiven nyckel läser inte CMS_SITE.
    site: site ?? (apiKeyInput !== undefined ? "" : env.CMS_SITE),
    clientName: "sitecms-sveltekit",
    previewToken: previewToken === undefined ? () => previewState(event)?.token ?? null : previewToken,
  });
}

// ---------------------------------------------------------------------------
// handle-hook
// ---------------------------------------------------------------------------

type ResolveLike = (event: never, opts?: never) => Response | Promise<Response>;

/** `Handle` utan beroende av en viss Kit-version (passar i `sequence()` och som `handle`). */
export type SitecmsHandle = (input: {
  event: SitecmsEvent & { locals: object };
  resolve: ResolveLike;
}) => Promise<Response>;

export type SitecmsHandleOptions = {
  /**
   * När `Content-Security-Policy: frame-ancestors` ska sättas så att panelen får
   * bädda in sajten i förhandsgranskningen:
   * - `"always"` (default): på alla HTML-svar (som `previewFrameHeaders()` i `next.config`).
   * - `"preview"`: bara när preview-cookien finns.
   * - `false`: aldrig (sätt dem själv).
   */
  frameHeaders?: "always" | "preview" | false;
  /** Panelens origin(s). Default: origin för `CMS_API_URL` (annars https://sitecms.se) och https://www.sitecms.se. */
  panelOrigins?: string[];
  /** Läs variablerna härifrån (se `sitecms`). */
  env?: EnvSource;
};

const HTML = /text\/html/i;
const FRAME_ANCESTORS = /(^|;)\s*frame-ancestors\b/i;

/**
 * Kärnans env-källa (sitecms-js `env`-option) för ett anrop: `options.env`,
 * `configureSitecms({ env })` och `process.env` i den ordningen, per variabel.
 * Kärnan räknar sedan ut nyckel, adress, CMS_SITE och panelens origin vid
 * anropet på samma sätt som i alla andra ramverk.
 */
function coreEnv(explicit?: EnvSource | null, resolved: ResolvedEnv = resolveEnv(explicit)): CoreEnvSource {
  return (name: string) => (resolved as Record<string, string | undefined>)[name];
}

/** Lägger frame-ancestors på svaret (utan att skriva över en egen) och tar bort X-Frame-Options. */
function withFrameHeaders(response: Response, header: { key: string; value: string }): Response {
  if (!HTML.test(response.headers.get("content-type") ?? "")) return response;
  const edit = (target: Response) => {
    const existing = target.headers.get("content-security-policy");
    if (existing && FRAME_ANCESTORS.test(existing)) return; // sajten har redan bestämt
    target.headers.set("content-security-policy", existing ? `${existing}; ${header.value}` : header.value);
    // CSP frame-ancestors ersätter X-Frame-Options; ligger den kvar blockeras iframen.
    target.headers.delete("x-frame-options");
  };
  try {
    edit(response);
    return response;
  } catch {
    // Oföränderliga headers (t.ex. ett svar från fetch): gör en kopia.
    const copy = new Response(response.body, response);
    edit(copy);
    return copy;
  }
}

/**
 * Skapar `handle`-hooken. Sätter `event.locals.sitecmsPreview` (preview-token och
 * panelens origin ur cookiesen, eller null) och — så att panelen får bädda in
 * sajten — `Content-Security-Policy: frame-ancestors` på HTML-svar.
 */
export function createSitecmsHandle(options: SitecmsHandleOptions = {}): SitecmsHandle {
  const mode = options.frameHeaders ?? "always";
  // Per indata (egna origins eller CMS_API_URL vid anropet), så att en ogiltig origin varnar en gång.
  const cache = new Map<string, { key: string; value: string }>();
  return async ({ event, resolve }) => {
    const state = readPreviewState(event.request);
    (event.locals as { sitecmsPreview?: SitecmsPreviewState | null }).sitecmsPreview = state;
    const response = await (resolve as (event: unknown) => Response | Promise<Response>)(event);
    if (mode === false || (mode === "preview" && !state)) return response;
    // Räknas vid anropet (CMS_API_URL kan finnas bara i produktionsmiljön), inte vid bygget.
    const resolved = resolveEnv(options.env);
    const cacheKey = options.panelOrigins ? `o:${options.panelOrigins.join(" ")}` : `u:${resolved.CMS_API_URL}`;
    let header = cache.get(cacheKey);
    if (!header) {
      header = previewFrameHeaders(options.panelOrigins, { env: coreEnv(options.env, resolved) })[0];
      if (cache.size > 16) cache.clear();
      cache.set(cacheKey, header);
    }
    return withFrameHeaders(response, header);
  };
}

/** `handle`-hooken med standardinställningar: `export { sitecmsHandle as handle } from "sitecms-sveltekit/server"`. */
export const sitecmsHandle: SitecmsHandle = createSitecmsHandle();

// ---------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------

/** En `+server.ts`-handler: tar requesten, svarar med en Web `Response`. */
export type SitecmsEndpoint = (event: SitecmsEvent) => Promise<Response>;

const DEPLOY_HOOK_TIMEOUT_MS = 10_000;
const ISR_TIMEOUT_MS = 10_000;

function timeoutSignal(ms: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("timeout")), ms);
  return { signal: controller.signal, clear: () => clearTimeout(timer) };
}

/** Anropar en deploy hook (POST). Kastar utan att ta med URL:en — den är en hemlighet. */
export async function triggerDeployHook(url: string, doFetch: typeof fetch = globalThis.fetch): Promise<void> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("SITECMS_DEPLOY_HOOK_URL är ingen giltig URL.");
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error("SITECMS_DEPLOY_HOOK_URL måste vara en http(s)-URL.");
  const timeout = timeoutSignal(DEPLOY_HOOK_TIMEOUT_MS);
  try {
    const res = await doFetch(parsed, { method: "POST", signal: timeout.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`Deploy hook svarade HTTP ${res.status}.`);
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Deploy hook svarade")) throw error;
    throw new Error("Deploy hook gick inte att nå.");
  } finally {
    timeout.clear();
  }
}

/** Sökvägar som tål att skickas vidare: börjar med `/`, inte `//` eller `/\`. */
export function cleanIsrPaths(input: unknown): string[] {
  const list = Array.isArray(input) ? input : typeof input === "string" ? input.split(",") : [];
  const out: string[] = [];
  for (const raw of list) {
    const path = String(raw ?? "").trim();
    if (!path.startsWith("/") || path.startsWith("//") || /[\\\u0000-\u001f\u007f]/.test(path)) continue;
    if (!out.includes(path)) out.push(path);
  }
  return out;
}

/**
 * Vercel ISR: tömmer och bygger om cachen för en sökväg med
 * `GET <origin><path>` + headern `x-prerender-revalidate: <bypassToken>`
 * (adapter-vercel, `isr.bypassToken`). Kastar om något anrop misslyckas.
 */
export async function revalidateIsrPaths(
  origin: string,
  paths: string[],
  bypassToken: string,
  doFetch: typeof fetch = globalThis.fetch,
): Promise<void> {
  const results = await Promise.allSettled(
    paths.map(async (path) => {
      const timeout = timeoutSignal(ISR_TIMEOUT_MS);
      try {
        const res = await doFetch(new URL(path, origin), {
          method: "GET",
          headers: { "x-prerender-revalidate": bypassToken },
          redirect: "manual",
          cache: "no-store",
          signal: timeout.signal,
        });
        // Omdirigeringar (3xx) är ok; sidan är ändå tömd. 4xx/5xx är fel.
        if (res.status >= 400) throw new Error(`HTTP ${res.status}`);
      } finally {
        timeout.clear();
      }
    }),
  );
  const failed = results.flatMap((r, i) => (r.status === "rejected" ? [paths[i]] : []));
  if (failed.length) throw new Error(`ISR-revalidering misslyckades för ${failed.join(", ")}.`);
}

export type RevalidateOptions = {
  /**
   * Körs när anropet är verifierat och cachen ska tömmas (t.ex. `purgeCache` på
   * Netlify). Kastar den svarar endpointen 500 och sitecms visar felet.
   */
  onRevalidate?: (payload: RevalidatePayload, ctx: { event: SitecmsEvent }) => void | Promise<void>;
  /** Deploy hook som anropas (POST) för sajter med prerenderade sidor. Default `SITECMS_DEPLOY_HOOK_URL`. */
  deployHookUrl?: string;
  /**
   * Vercel ISR. `bypassToken` default `SITECMS_ISR_BYPASS_TOKEN`, `paths` default
   * `SITECMS_ISR_PATHS` (kommaseparerad) eller `["/"]`, `origin` default `SITE_URL`
   * eller webhookens egen origin. `false` stänger av.
   */
  isr?: { bypassToken?: string; paths?: string[]; origin?: string } | false;
  /** API-nyckeln som signaturen kontrolleras mot. Default `CMS_API_KEY`. */
  apiKey?: string;
  /** Äldre revalidate-hemlighet. Default `CMS_REVALIDATE_SECRET`. */
  secret?: string;
  /** Läs variablerna härifrån (se `sitecms`). */
  env?: EnvSource;
  /** Egen fetch för deploy hook och ISR (tester). */
  fetch?: typeof fetch;
};

/**
 * `POST /api/sitecms/revalidate` — webhooken sitecms anropar när kunden sparar.
 * Verifierar signaturen (`x-sitecms-signature`, med `CMS_API_KEY`) och svarar
 * 401 vid fel, 500 utan nyckel och `{ revalidated: true }` annars. Därefter:
 * ISR-bypass (om konfigurerad), deploy hook (om `SITECMS_DEPLOY_HOOK_URL`) och
 * `onRevalidate`. En SSR-sajt utan cache behöver inget av detta — sidorna hämtar
 * innehållet vid varje anrop.
 */
export function createRevalidate(options: RevalidateOptions = {}): SitecmsEndpoint {
  return async (event) => {
    const env = resolveEnv(options.env);
    const doFetch = options.fetch ?? globalThis.fetch;
    return handleRevalidateWebhook(event.request, {
      apiKey: options.apiKey,
      legacySecret: options.secret,
      env: coreEnv(options.env, env),
      async onRevalidate(payload) {
        const isr = options.isr;
        const bypassToken = isr === false ? "" : (isr?.bypassToken ?? env.SITECMS_ISR_BYPASS_TOKEN);
        if (bypassToken) {
          const paths = cleanIsrPaths(isr ? isr.paths : undefined);
          const fromEnv = cleanIsrPaths(env.SITECMS_ISR_PATHS);
          const list = paths.length ? paths : fromEnv.length ? fromEnv : ["/"];
          const origin = (isr ? isr.origin : undefined) || env.SITE_URL || new URL(event.request.url).origin;
          await revalidateIsrPaths(origin, list, bypassToken, doFetch);
        }
        const hook = options.deployHookUrl ?? env.SITECMS_DEPLOY_HOOK_URL;
        if (hook) await triggerDeployHook(hook, doFetch);
        await options.onRevalidate?.(payload, { event });
      },
    });
  };
}

/** `POST /api/sitecms/revalidate` med standardinställningar. */
export const revalidate: SitecmsEndpoint = createRevalidate();

export type EventsOptions = {
  /** Läs variablerna härifrån (se `sitecms`). */
  env?: EnvSource;
  /** Egen fetch (tester). */
  fetch?: typeof fetch;
  /** Max väntetid på sitecms i ms. Default 5000. */
  timeoutMs?: number;
};

function clientAddress(event: SitecmsEvent): string | undefined {
  try {
    // Kastar när adaptern inte vet adressen (och under prerendering).
    return event.getClientAddress?.() || undefined;
  } catch {
    return undefined;
  }
}

/**
 * `POST /api/sitecms/events` — trafikpixeln. Lägger till IP (`getClientAddress()`),
 * user agent och land och skickar vidare till sitecms med `x-api-key`. Svarar
 * alltid 204. Bakom en proxy: ställ in adapterns IP-header (adapter-node:
 * `ADDRESS_HEADER` och `XFF_DEPTH`), annars får alla besökare proxyns adress.
 */
export function createEvents(options: EventsOptions = {}): SitecmsEndpoint {
  return async (event) => {
    return handleEvents(event.request, {
      env: coreEnv(options.env),
      ip: clientAddress(event),
      fetch: options.fetch,
      timeoutMs: options.timeoutMs,
    });
  };
}

/** `POST /api/sitecms/events` med standardinställningar. */
export const events: SitecmsEndpoint = createEvents();

export type PreviewOptions = {
  /**
   * Vercel ISR: bypass-token (`isr.bypassToken` i adapter-vercel). Sätts som cookien
   * `__prerender_bypass` så att förhandsgranskningen går förbi ISR-cachen.
   * Default `SITECMS_ISR_BYPASS_TOKEN`.
   */
  isrBypassToken?: string;
  /** Läs variablerna härifrån (se `sitecms`). */
  env?: EnvSource;
  /** Egen fetch (tester). */
  fetch?: typeof fetch;
};

/** Cookien Vercel använder för att förbigå ISR-cachen. */
export const ISR_BYPASS_COOKIE = "__prerender_bypass";

/**
 * `GET /api/sitecms/preview?token=…&path=/` — panelen öppnar den i en iframe.
 * Verifierar token mot sitecms, sätter cookiesen `sitecms_preview` och
 * `sitecms_preview_origin` (Secure, SameSite=None, Partitioned) och svarar 307
 * till `path`. `?disable=1` avslutar. Sidor som ska visa osparade ändringar
 * måste renderas på servern vid varje anrop (inte prerenderas).
 */
export function createPreview(options: PreviewOptions = {}): SitecmsEndpoint {
  return async (event) => {
    const env = resolveEnv(options.env);
    const response = await handlePreview(event.request, { env: coreEnv(options.env, env), fetch: options.fetch });
    const token = options.isrBypassToken ?? env.SITECMS_ISR_BYPASS_TOKEN;
    if (!token || response.status !== 307) return response;

    const url = new URL(event.request.url);
    const attrs = previewCookieAttributes(isLocalHttp(url, event.request.headers));
    const stopping = url.searchParams.has("disable");
    const cookie = stopping
      ? serializeCookie(ISR_BYPASS_COOKIE, "", { ...attrs, maxAge: 0, expires: new Date(0) })
      : serializeCookie(ISR_BYPASS_COOKIE, token, { ...attrs, maxAge: PREVIEW_MAX_AGE });
    try {
      response.headers.append("set-cookie", cookie);
      return response;
    } catch {
      const copy = new Response(response.body, response);
      copy.headers.append("set-cookie", cookie);
      return copy;
    }
  };
}

/** `GET /api/sitecms/preview` med standardinställningar. */
export const preview: SitecmsEndpoint = createPreview();
