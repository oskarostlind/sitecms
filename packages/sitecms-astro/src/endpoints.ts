/**
 * Endpoint-fabriker för Astro — tunna omslag kring route-handlers i sitecms-js/server.
 * Integrationen (`sitecms-astro/integration`) injicerar dem på /api/sitecms/*; de går
 * också att använda direkt från egna filer i `src/pages/api/`:
 *
 *   // src/pages/api/sitecms/revalidate.ts
 *   import { createRevalidateEndpoint } from "sitecms-astro/endpoints";
 *   export const prerender = false;
 *   export const POST = createRevalidateEndpoint();
 *
 * Alla tar `{ request, clientAddress }` (Astros APIContext) och returnerar `Response`.
 */
import { handleEvents, handlePreview, handleRevalidateWebhook } from "sitecms-js/server";
import type { EnvSource, HandleEventsOptions, PreviewHandlerOptions, RevalidateWebhookOptions } from "sitecms-js/server";
import { PREVIEW_ORIGIN_COOKIE, isLocalHttp, previewCookieAttributes, serializeCookie, PREVIEW_MAX_AGE } from "sitecms-js/preview";
import { clearCache } from "./cache.js";
import { readEnv, runtimeEnv } from "./env.js";

/** Det endpoints behöver av Astros `APIContext`. */
export type EndpointContext = {
  request: Request;
  readonly clientAddress?: string;
  /** `locals.runtime.env` (Cloudflare-adaptern i Astro 5) används som env när den finns. */
  locals?: unknown;
};

/** Env för anropet: endpointens `env`-option, annars plattformens (`locals.runtime.env`), annars bara `process.env`. */
function envFor(context: EndpointContext, explicit: EnvSource | undefined): EnvSource | undefined {
  return explicit ?? runtimeEnv(context.locals);
}

/** Cookien som klientskriptet läser för att veta panelens origin (den riktiga cookien är HttpOnly). */
export const PREVIEW_PANEL_COOKIE = "sitecms_preview_panel";

const JSON_HEADERS = { "Content-Type": "application/json", "Cache-Control": "private, no-store" };

function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...JSON_HEADERS, ...extra } });
}

// ---------------------------------------------------------------------------
// Deploy hook
// ---------------------------------------------------------------------------

/** Giltig deploy hook: https, eller http bara mot localhost (tester). */
export function validDeployHook(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.username || url.password) return null;
    if (url.protocol === "https:") return url;
    if (url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return url;
    return null;
  } catch {
    return null;
  }
}

export type DeployHookResult = { ok: true; status: number } | { ok: false; status: number; message: string };

/**
 * Anropar en deploy hook (Vercel, Netlify, Cloudflare Pages …) med POST. URL:en är en hemlighet:
 * den tas aldrig med i felmeddelanden, bara värdnamnet.
 */
export async function triggerDeployHook(hookUrl: string, options: { fetch?: typeof fetch; timeoutMs?: number } = {}): Promise<DeployHookResult> {
  const url = validDeployHook(hookUrl);
  if (!url) return { ok: false, status: 0, message: "SITECMS_DEPLOY_HOOK_URL är ingen giltig https-adress." };
  const doFetch = options.fetch ?? globalThis.fetch;
  try {
    const res = await doFetch(url, {
      method: "POST",
      headers: { "user-agent": "sitecms-astro" },
      signal: AbortSignal.timeout(options.timeoutMs ?? 10_000),
    });
    // Läs ut svaret så att anslutningen frigörs; innehållet används inte.
    await res.arrayBuffer().catch(() => null);
    if (res.ok) return { ok: true, status: res.status };
    return { ok: false, status: res.status, message: `Deploy hooken (${url.hostname}) svarade HTTP ${res.status}.` };
  } catch (err) {
    const reason = err instanceof Error ? err.name : "fel";
    return { ok: false, status: 0, message: `Deploy hooken (${url.hostname}) gick inte att nå (${reason}).` };
  }
}

// ---------------------------------------------------------------------------
// POST /api/sitecms/revalidate
// ---------------------------------------------------------------------------

export type RevalidateEndpointOptions = Pick<RevalidateWebhookOptions, "apiKey" | "legacySecret" | "toleranceSeconds"> & {
  /** Deploy hook-URL. Default env SITECMS_DEPLOY_HOOK_URL. */
  deployHookUrl?: string;
  /**
   * true när sajtens sidor byggs statiskt (`output: "static"`): utan deploy hook syns ändringen
   * aldrig, så anropet får en tydlig förklaring (HTTP 500) i stället för ett falskt "ok".
   */
  staticOutput?: boolean;
  /** Egen fetch för deploy hooken (tester). */
  fetch?: typeof fetch;
  /** Extra steg när anropet är verifierat, efter att cachen tömts. */
  onRevalidate?: RevalidateWebhookOptions["onRevalidate"];
  /**
   * Läs variablerna (CMS_API_KEY, CMS_REVALIDATE_SECRET, SITECMS_DEPLOY_HOOK_URL) härifrån före
   * `process.env`, vid varje anrop. Default: `locals.runtime.env` när adaptern har den.
   */
  env?: EnvSource;
};

class Refusal extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly deployHook: "not-configured" | "failed",
  ) {
    super(message);
  }
}

export const STATIC_WITHOUT_HOOK_MESSAGE =
  "Sajten är statisk (output: static) och har ingen deploy hook, så ändringen syns först vid nästa bygge. Skapa en deploy hook hos webbhotellet (Vercel: Settings → Git → Deploy Hooks; Netlify: Build hooks), sätt SITECMS_DEPLOY_HOOK_URL och deploya om — eller klistra in hookens URL direkt som revalidate-URL i sitecms.";

/**
 * Webhooken från sitecms (signerad med CMS_API_KEY, se `handleRevalidateWebhook`). När den är
 * verifierad: tömmer minnescachen, anropar deploy hooken om `SITECMS_DEPLOY_HOOK_URL` är satt och
 * svarar `{ revalidated: true, now, cacheCleared, deployHook }`.
 *
 * Statisk sajt utan deploy hook → 500 `{ revalidated: false, error }` med en förklaring; deploy hooken
 * svarar fel eller kan inte nås → 502. Förklaringen skrivs också med `console.error` i serverloggen,
 * eftersom panelens felrad för 5xx bara säger "Svarade HTTP 500 … kolla dess loggar".
 */
export function createRevalidateEndpoint(options: RevalidateEndpointOptions = {}) {
  return async function POST(context: EndpointContext): Promise<Response> {
    const outcome = { cacheCleared: 0, deployHook: "not-configured" as "not-configured" | "triggered" };
    const env = envFor(context, options.env);
    let response: Response;
    try {
      response = await handleRevalidateWebhook(context.request, {
        apiKey: options.apiKey,
        legacySecret: options.legacySecret,
        toleranceSeconds: options.toleranceSeconds,
        env,
        async onRevalidate(payload, verification) {
          outcome.cacheCleared = clearCache();
          const hook = (options.deployHookUrl ?? readEnv("SITECMS_DEPLOY_HOOK_URL", env)).trim();
          if (hook) {
            const result = await triggerDeployHook(hook, { fetch: options.fetch });
            if (!result.ok) throw new Refusal(result.message, 502, "failed");
            outcome.deployHook = "triggered";
          } else if (options.staticOutput) {
            throw new Refusal(STATIC_WITHOUT_HOOK_MESSAGE, 500, "not-configured");
          }
          await options.onRevalidate?.(payload, verification);
        },
      });
    } catch (err) {
      if (err instanceof Refusal) {
        // Panelen visar bara "Svarade HTTP 500/502 … kolla dess loggar" för 5xx, så förklaringen
        // måste också stå i serverloggen (meddelandet innehåller bara hookens värdnamn, aldrig URL:en).
        console.error(`sitecms: revalidate svarade ${err.status}: ${err.message}`);
        return json({ revalidated: false, error: err.message, deployHook: err.deployHook }, err.status);
      }
      throw err;
    }
    if (response.status !== 200) return response;
    const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    return json({ ...body, ...outcome });
  };
}

/** `GET` på revalidate-routen: en människa som öppnar adressen får veta att den vill ha POST. */
export function revalidateMethodNotAllowed(): Response {
  return json({ error: "Den här adressen tar emot POST från sitecms (signerat med CMS_API_KEY)." }, 405, { Allow: "POST" });
}

// ---------------------------------------------------------------------------
// POST /api/sitecms/events
// ---------------------------------------------------------------------------

/** true för loopback, privata och link-local-adresser (IPv4 och IPv6). */
export function isPrivateAddress(address: string): boolean {
  const a = address.trim().toLowerCase().replace(/^\[|\]$/g, "");
  const v4 = a.startsWith("::ffff:") ? a.slice(7) : a;
  const m = v4.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [x, y] = [Number(m[1]), Number(m[2])];
    return x === 10 || x === 127 || x === 0 || (x === 172 && y >= 16 && y <= 31) || (x === 192 && y === 168) || (x === 169 && y === 254);
  }
  return a === "::1" || a === "::" || a.startsWith("fc") || a.startsWith("fd") || a.startsWith("fe80:");
}

/**
 * Besökarens IP för trafikpixeln: Astros `clientAddress`, utom när den är en lokal/privat adress
 * (en omvänd proxy på samma maskin) och anropet har x-forwarded-for/x-real-ip — då får kärnan läsa
 * proxyns header. Astro litar bara på x-forwarded-for när `security.allowedDomains` är satt.
 */
export function pickClientIp(headers: Headers, clientAddress: string | undefined): string | undefined {
  const address = clientAddress?.trim();
  if (!address) return undefined;
  if (isPrivateAddress(address) && (headers.has("x-forwarded-for") || headers.has("x-real-ip"))) return undefined;
  return address;
}

/** `clientAddress` kastar på förrenderade sidor och i adaptrar som inte stöder den. */
function safeClientAddress(context: EndpointContext): string | undefined {
  try {
    return context.clientAddress;
  } catch {
    return undefined;
  }
}

export type EventsEndpointOptions = Omit<HandleEventsOptions, "ip">;

/**
 * Trafikpixelns route: `handleEvents` med besökarens IP från Astro. Svarar alltid 204; skickar
 * `{ events: [...] }` till sitecms med `x-api-key` (nyckeln når aldrig webbläsaren).
 */
export function createEventsEndpoint(options: EventsEndpointOptions = {}) {
  return function POST(context: EndpointContext): Promise<Response> {
    return handleEvents(context.request, {
      ...options,
      env: envFor(context, options.env),
      ip: pickClientIp(context.request.headers, safeClientAddress(context)),
    });
  };
}

// ---------------------------------------------------------------------------
// GET /api/sitecms/preview
// ---------------------------------------------------------------------------

export type PreviewEndpointOptions = PreviewHandlerOptions;

function setCookies(res: Response): string {
  const h = res.headers as Headers & { getSetCookie?: () => string[] };
  return typeof h.getSetCookie === "function" ? h.getSetCookie().join("\n") : (res.headers.get("set-cookie") ?? "");
}

/**
 * Panelens iframe: `handlePreview` (verifierar token, sätter cookies, 307 till `path`; `?disable=1`
 * avslutar) plus cookien `sitecms_preview_panel` med panelens origin, som klientskriptet kan läsa
 * (de riktiga cookiesen är HttpOnly).
 */
export function createPreviewEndpoint(options: PreviewEndpointOptions = {}) {
  return async function GET(context: EndpointContext): Promise<Response> {
    const res = await handlePreview(context.request, { ...options, env: envFor(context, options.env) });
    const url = new URL(context.request.url);
    // Samma attribut som preview-cookiesen, men läsbar för skriptet.
    const attrs = { ...previewCookieAttributes(isLocalHttp(url, context.request.headers)), httpOnly: false };
    try {
      if (url.searchParams.has("disable")) {
        res.headers.append("Set-Cookie", serializeCookie(PREVIEW_PANEL_COOKIE, "", { ...attrs, maxAge: 0, expires: new Date(0) }));
      } else if (res.status === 307) {
        const m = setCookies(res).match(new RegExp(`(?:^|[\\n,]\\s*)${PREVIEW_ORIGIN_COOKIE}=([^;\\n]+)`));
        if (m) {
          res.headers.append("Set-Cookie", serializeCookie(PREVIEW_PANEL_COOKIE, decodeURIComponent(m[1]), { ...attrs, maxAge: PREVIEW_MAX_AGE }));
        }
      }
    } catch {
      // Oföränderligt svar: förhandsgranskningen fungerar ändå, bara utan klickbara fält.
    }
    return res;
  };
}
