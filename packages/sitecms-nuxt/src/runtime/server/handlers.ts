/**
 * Serverhandlers för sitecms-nuxt. Allt Nitro-specifikt (runtimeConfig,
 * cache, lagring) kommer in som `ServerDeps`, så att filen bara beror på h3
 * och sitecms-js och går att testa med vanliga Web Request/Response
 * (se `nitro.ts` för den riktiga bindningen).
 *
 * h3 v1 (Nuxt 3/4 med Nitro 2): `toWebRequest(event)` gör om anropet till en
 * Web `Request`, och en handler som returnerar en Web `Response` skickas av h3
 * via `sendWebResponse` (flera `Set-Cookie` bevaras).
 */
import {
  createError,
  defineEventHandler,
  getQuery,
  getRequestHeader,
  getRequestIP,
  getRouterParam,
  setResponseHeader,
  toWebRequest,
} from "h3";
import type { H3Event } from "h3";
import { createSitecms } from "sitecms-js";
import type { Sitecms } from "sitecms-js";
import { previewFrameHeaders, readPreviewState } from "sitecms-js/preview";
import { getPreviewToken, handleEvents, handlePreview, handleRevalidateWebhook } from "sitecms-js/server";
import { MISSING_KEY_MESSAGE } from "./config.js";
import type { ResolvedSitecmsConfig } from "./config.js";

/** Det handlerna behöver utifrån. */
export type ServerDeps = {
  /** Inställningarna för det här anropet (`runtimeConfig` + miljö). */
  config(event: H3Event): ResolvedSitecmsConfig;
  /**
   * Kör `fn`, cachad under `cacheKey` när cachen är på. `bypass` (förhandsgranskning)
   * kör alltid `fn` direkt och rör inte cachen.
   */
  cached<T>(event: H3Event, cacheKey: string, fn: () => Promise<T>, bypass: boolean): Promise<T>;
  /** Tömmer Nitro-cacharna (sitecms egen, route rules och cachade handlers). */
  purge(): Promise<void>;
  /** Egen fetch, för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
};

// ---------------------------------------------------------------------------
// Revalidate-webhooken
// ---------------------------------------------------------------------------

/**
 * Anropar en deploy hook (POST). Kastar ett fel utan hook-URL:en (den är en
 * hemlighet, bara värden nämns) om hooken inte svarar 2xx.
 */
export async function triggerDeployHook(url: string, doFetch: typeof fetch = globalThis.fetch, timeoutMs = 10_000): Promise<void> {
  let host: string;
  try {
    host = new URL(url).host;
  } catch {
    throw new Error("sitecms-nuxt: SITECMS_DEPLOY_HOOK_URL är ingen giltig URL.");
  }
  let status: number;
  try {
    const res = await doFetch(url, { method: "POST", signal: AbortSignal.timeout(timeoutMs) });
    status = res.status;
  } catch {
    throw new Error(`sitecms-nuxt: deploy hooken hos ${host} kunde inte nås.`);
  }
  if (status < 200 || status >= 300) throw new Error(`sitecms-nuxt: deploy hooken hos ${host} svarade HTTP ${status}.`);
}

/**
 * POST /api/sitecms/revalidate — signerad webhook från sitecms. Verifierad →
 * Nitro-cachen töms, och finns `SITECMS_DEPLOY_HOOK_URL` anropas den (för
 * förrenderade sidor som bara en ny deploy uppdaterar).
 */
export function createRevalidateHandler(deps: ServerDeps) {
  return defineEventHandler(async (event) => {
    const cfg = deps.config(event);
    return handleRevalidateWebhook(toWebRequest(event), {
      apiKey: cfg.apiKey,
      legacySecret: cfg.revalidateSecret,
      async onRevalidate() {
        await deps.purge();
        if (cfg.deployHookUrl) await triggerDeployHook(cfg.deployHookUrl, deps.fetch);
      },
    });
  });
}

// ---------------------------------------------------------------------------
// Trafik och förhandsgranskning
// ---------------------------------------------------------------------------

/** POST /api/sitecms/events — trafikpixeln. `getRequestIP` ger plattformens adress, annars x-forwarded-for. */
export function createEventsHandler(deps: ServerDeps) {
  return defineEventHandler((event) => {
    const cfg = deps.config(event);
    return handleEvents(toWebRequest(event), {
      apiKey: cfg.apiKey,
      apiUrl: cfg.apiUrl,
      fetch: deps.fetch,
      ip: getRequestIP(event, { xForwardedFor: true }),
    });
  });
}

/** GET /api/sitecms/preview — panelens iframe startar (`?token`) eller avslutar (`?disable=1`) förhandsgranskningen. */
export function createPreviewHandler(deps: ServerDeps) {
  return defineEventHandler((event) => {
    const cfg = deps.config(event);
    return handlePreview(toWebRequest(event), { apiKey: cfg.apiKey, apiUrl: cfg.apiUrl, fetch: deps.fetch });
  });
}

/**
 * `Content-Security-Policy: frame-ancestors …` för ett anrop: egna
 * `panelOrigins`, annars sitecms-panelen ur `apiUrl` (runtimeConfig/CMS_API_URL)
 * — räknat vid körning, så att en adress som bara finns i produktionsmiljön gäller.
 */
export function frameAncestors(cfg: ResolvedSitecmsConfig): { key: string; value: string } {
  return previewFrameHeaders(cfg.panelOrigins, { env: { CMS_API_URL: cfg.apiUrl } })[0];
}

/**
 * Servermiddleware: sätter `frame-ancestors` (när `frameHeaders` är på) så att
 * panelen får bädda in sajten. Ser anropet ut som förhandsgranskning (cookien
 * från preview-routen) får svaret `Cache-Control: private, no-store`, och
 * Nitros route rule-cache (`swr`/`cache`) hoppas över så att den som
 * förhandsgranskar varken får en cachad publik sida eller fyller cachen med
 * osparat innehåll.
 */
export function createPreviewMiddleware(deps?: Pick<ServerDeps, "config">) {
  return defineEventHandler((event) => {
    const cfg = deps?.config(event);
    if (cfg?.frameHeaders) {
      const { key, value } = frameAncestors(cfg);
      setResponseHeader(event, key, value);
    }
    markPreview(event);
  });
}

/** Förhandsgranskningens del av middlewaren, utan `frame-ancestors`. */
export const previewMiddleware = defineEventHandler((event) => markPreview(event));

function markPreview(event: H3Event): void {
  const cookie = getRequestHeader(event, "cookie");
  if (!cookie || !readPreviewState(cookie)) return;
  setResponseHeader(event, "cache-control", "private, no-store");
  // Nitro 2 slår upp route rules en gång per anrop och sparar dem här; utan
  // `cache` går anropet förbi cachen. Saknas strukturen händer inget (svaret är
  // ändå `private`, så det hamnar aldrig i cachen).
  const nitro = (event.context as { _nitro?: { routeRules?: Record<string, unknown> } })._nitro;
  if (nitro?.routeRules && nitro.routeRules.cache) nitro.routeRules = { ...nitro.routeRules, cache: undefined };
}

// ---------------------------------------------------------------------------
// Datarouterna (composables → server, så att nyckeln stannar här)
// ---------------------------------------------------------------------------

function toHttpError(err: unknown) {
  const e = err as { name?: string; status?: number; message?: string; statusCode?: number } | null;
  if (e && typeof e === "object" && typeof e.statusCode === "number" && e.name === "H3Error") return err as Error;
  if (e && typeof e === "object" && e.name === "SitecmsError" && typeof e.status === "number") {
    const statusCode = e.status === 404 ? 404 : e.status === 400 ? 400 : 502;
    return createError({ statusCode, message: String(e.message ?? "sitecms svarade med fel.") });
  }
  return createError({ statusCode: 502, message: "sitecms-nuxt: kunde inte hämta innehåll från sitecms.", cause: err });
}

const queryText = (event: H3Event, name: string): string | undefined => {
  const value = getQuery(event)[name];
  const first = Array.isArray(value) ? value[0] : value;
  return typeof first === "string" && first.trim() ? first.trim() : undefined;
};

const queryInt = (event: H3Event, name: string): number | undefined => {
  const raw = queryText(event, name);
  if (raw === undefined || !/^\d{1,6}$/.test(raw)) return undefined;
  return Number(raw);
};

/** Nyckel för cachen: alla delar som påverkar svaret. */
const cacheKeyOf = (...parts: (string | number | undefined)[]) => JSON.stringify(parts.map((p) => p ?? null));

/**
 * GET /api/sitecms/data/{content,posts,posts/:slug,entries/:key,entries/:key/:slug}.
 * Innehållet hämtas här med nyckeln (som aldrig lämnar servern) och cachas
 * `cacheSeconds` i Nitro tills webhooken tömmer cachen. Förhandsgranskning
 * (preview-cookien) gäller bara `content` och går förbi cachen.
 */
export function createDataHandlers(deps: ServerDeps) {
  // En klient per nyckel och adress, delad mellan anrop: förhandsgranskningens
  // token skickas per anrop (`getContent({ previewToken })`), inte per klient.
  const clients = new Map<string, Sitecms>();
  function clientFor(cfg: ResolvedSitecmsConfig): Sitecms {
    const key = `${cfg.apiKey}\n${cfg.apiUrl ?? ""}`;
    let cms = clients.get(key);
    if (!cms) {
      if (clients.size >= 8) clients.clear();
      cms = createSitecms({ apiKey: cfg.apiKey, apiUrl: cfg.apiUrl, fetch: deps.fetch, clientName: "sitecms-nuxt", previewToken: false });
      clients.set(key, cms);
    }
    return cms;
  }

  async function serve<T>(
    event: H3Event,
    kind: "content" | "posts" | "post" | "entries" | "entry",
    parts: (string | number | undefined)[],
    run: (cms: Sitecms, previewToken: string | null) => Promise<T>,
  ): Promise<T> {
    const cfg = deps.config(event);
    if (!cfg.apiKey) throw createError({ statusCode: 500, message: MISSING_KEY_MESSAGE });
    const token = kind === "content" ? getPreviewToken(getRequestHeader(event, "cookie")) : null;
    const cms = clientFor(cfg);
    if (token) setResponseHeader(event, "cache-control", "private, no-store");
    try {
      return await deps.cached(event, cacheKeyOf(kind, ...parts), () => run(cms, token), Boolean(token));
    } catch (err) {
      throw toHttpError(err);
    }
  }

  const param = (event: H3Event, name: string) => String(getRouterParam(event, name) ?? "");

  return {
    content: defineEventHandler((event) => {
      const locale = queryText(event, "locale");
      return serve(event, "content", [locale], (cms, previewToken) => cms.getContent({ locale, previewToken }));
    }),
    posts: defineEventHandler(async (event) => {
      const locale = queryText(event, "locale");
      return { posts: await serve(event, "posts", [locale], (cms) => cms.getPosts({ locale })) };
    }),
    post: defineEventHandler(async (event) => {
      const slug = param(event, "slug");
      const locale = queryText(event, "locale");
      return { post: await serve(event, "post", [slug, locale], (cms) => cms.getPost(slug, { locale })) };
    }),
    entries: defineEventHandler(async (event) => {
      const key = param(event, "key");
      const locale = queryText(event, "locale");
      const limit = queryInt(event, "limit");
      const offset = queryInt(event, "offset");
      return {
        entries: await serve(event, "entries", [key, locale, limit, offset], (cms) => cms.getEntries(key, { locale, limit, offset })),
      };
    }),
    entry: defineEventHandler(async (event) => {
      const key = param(event, "key");
      const slug = param(event, "slug");
      const locale = queryText(event, "locale");
      return { entry: await serve(event, "entry", [key, slug, locale], (cms) => cms.getEntry(key, slug, { locale })) };
    }),
  };
}
