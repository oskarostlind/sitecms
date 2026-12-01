/**
 * Färdiga route-handlers med Web-standard `Request`/`Response` — för alla
 * ramverk som har sådana (Astro endpoints, Nuxt/Nitro via `toWebRequest`,
 * SvelteKit `+server.ts`, Remix, Hono, Cloudflare Workers, Deno, Bun …).
 *
 *   // POST /api/sitecms/revalidate — webhooken när kunden sparar
 *   handleRevalidateWebhook(request, { onRevalidate: () => purgeCache() })
 *
 *   // GET /api/sitecms/preview — panelens iframe startar/avslutar förhandsgranskningen
 *   handlePreview(request)
 *
 *   // POST /api/sitecms/events — trafikpixeln
 *   handleEvents(request)
 *
 * Utelämnade värden läses vid varje anrop (aldrig vid bygget): först ur
 * `options.env` (ett objekt eller en funktion, t.ex. Workers `env`, SvelteKits
 * `$env/dynamic/private` eller Astros `locals.runtime.env`), sedan ur
 * `process.env` — CMS_API_KEY, CMS_API_URL, CMS_SITE och CMS_REVALIDATE_SECRET.
 * Uttryckliga värden (`apiKey`, `apiUrl`, `site` …) går alltid före.
 *
 * `site`/`CMS_SITE`: utan `site` används nyckel-routerna `/api/v1/site/…`
 * (nyckeln identifierar sajten). CMS_SITE läses bara när `apiKey` INTE anges
 * uttryckligen — en nyckel som skickas in gäller sin egen sajt och får inte
 * krocka med en gammal CMS_SITE i miljön.
 */
import { envFrom } from "./env.js";
import type { EnvSource } from "./env.js";
import { verifyWebhookDetailed } from "./webhook.js";
import type { WebhookVerification } from "./webhook.js";
import { PREVIEW_COOKIE, PREVIEW_LOCALE_COOKIE, PREVIEW_LOCALE_PARAM, PREVIEW_MAX_AGE, PREVIEW_ORIGIN_COOKIE, cleanPreviewLocale } from "./constants.js";
import {
  isLocalHttp,
  parseCookieHeader,
  previewCookieAttributes,
  previewErrorPage,
  previewRedirect,
  readPreviewState,
  safePreviewPath,
  serializeCookie,
  verifyPreviewToken,
} from "./preview.js";
import type { PreviewState, VerifyPreviewTokenOptions } from "./preview.js";

export { handleEvents } from "./analytics.js";
export type { EnvSource };
export type { HandleEventsOptions } from "./analytics.js";
export { readPreviewState };
export type { PreviewState };

// ---------------------------------------------------------------------------
// Revalidate-webhook
// ---------------------------------------------------------------------------

/** JSON-bodyn sitecms skickar, t.ex. `{ event: "content.updated", site, timestamp }`. */
export type RevalidatePayload = Record<string, unknown> & { event?: string; site?: string; timestamp?: number };

export type RevalidateWebhookOptions = {
  /** API-nyckel som signaturen kontrolleras mot. Default CMS_API_KEY. */
  apiKey?: string;
  /** Äldre revalidate-hemlighet (`secret` i bodyn). Default CMS_REVALIDATE_SECRET. */
  legacySecret?: string;
  /** Default 300 sekunder. */
  toleranceSeconds?: number;
  /**
   * Körs när anropet är verifierat: töm cachen, trigga ett bygge o.s.v.
   * Får bodyn (tolkad JSON, eller `{}`). Kastar den skickas felet vidare.
   */
  onRevalidate?: (payload: RevalidatePayload, verification: Extract<WebhookVerification, { ok: true }>) => void | Promise<void>;
  /** Läs CMS_API_KEY/CMS_REVALIDATE_SECRET härifrån före `process.env` (plattformar utan `process.env`). */
  env?: EnvSource;
};

const JSON_HEADERS = { "Content-Type": "application/json" };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

/**
 * Tar emot webhooken som sitecms skickar när kunden sparar. Svarar
 * - 500 `{ revalidated: false, error }` när varken API-nyckel eller hemlighet finns,
 * - 401 `{ revalidated: false, error, reason }` vid fel signatur eller klockfel,
 * - 200 `{ revalidated: true, now }` efter `onRevalidate`.
 */
export async function handleRevalidateWebhook(request: Request, options: RevalidateWebhookOptions = {}): Promise<Response> {
  const apiKey = (options.apiKey ?? envFrom(options.env, "CMS_API_KEY")).trim();
  const secret = (options.legacySecret ?? envFrom(options.env, "CMS_REVALIDATE_SECRET")).trim();
  if (!apiKey && !secret) {
    return json(
      {
        revalidated: false,
        error:
          "CMS_API_KEY saknas på kundsajten. Lägg in den som miljövariabel hos webbhotellet och deploya om (eller sätt CMS_REVALIDATE_SECRET för äldre sajter).",
      },
      500,
    );
  }

  // Läs bodyn exakt en gång: signaturen gäller de råa bytena.
  const rawBody = await request.text().catch(() => "");
  const result = await verifyWebhookDetailed({
    rawBody,
    headers: request.headers,
    apiKey,
    legacySecret: secret,
    toleranceSeconds: options.toleranceSeconds,
  });
  if (!result.ok) {
    // Klockfel får ett eget meddelande (sitecms visar det i panelens felrad).
    const error =
      result.reason === "timestamp-out-of-range" ? result.message : "Ogiltig signatur eller hemlighet (kontrollera CMS_API_KEY).";
    return json({ revalidated: false, error, reason: result.reason }, 401);
  }

  let payload: RevalidatePayload = {};
  try {
    const parsed = JSON.parse(rawBody) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) payload = parsed as RevalidatePayload;
  } catch {
    payload = {};
  }
  // Hemligheten ska aldrig vidare till anroparens kod.
  if ("secret" in payload) {
    const { secret: _secret, ...rest } = payload;
    payload = rest;
  }
  await options.onRevalidate?.(payload, result);
  return json({ revalidated: true, now: Date.now() });
}

// ---------------------------------------------------------------------------
// Förhandsgranskning
// ---------------------------------------------------------------------------

export type PreviewHandlerOptions = VerifyPreviewTokenOptions;

/**
 * `GET ?token=<t>&path=<p>[&locale=<språk>]`: verifierar token mot sitecms,
 * sätter cookiesen `sitecms_preview` och `sitecms_preview_origin` (Secure,
 * SameSite=None, Partitioned — lax på http://localhost) och svarar 307 till
 * `path`. `locale` (sitecms 1.0): språket som panelen förhandsgranskar —
 * sparas i `sitecms_preview_locale` (saknas det rensas cookien, dvs.
 * standardspråket).
 * Fel → svensk HTML-sida (401/500), token ekas aldrig.
 *
 * Det finns inget "draft mode" utanför Next.js: sidor som ser cookien
 * (`getPreviewToken(request)`) ska renderas dynamiskt och inte cachas.
 */
export async function handlePreviewStart(request: Request, options: PreviewHandlerOptions = {}): Promise<Response> {
  const url = new URL(request.url);
  const path = safePreviewPath(url.searchParams.get("path"));
  const attrs = previewCookieAttributes(isLocalHttp(url, request.headers));
  const result = await verifyPreviewToken(url.searchParams.get("token"), options);
  if (!result.ok) return previewErrorPage(result.status, result.message);
  const token = url.searchParams.get("token")!.trim();
  const locale = cleanPreviewLocale(url.searchParams.get(PREVIEW_LOCALE_PARAM));
  const cookies = [
    serializeCookie(PREVIEW_COOKIE, token, { ...attrs, maxAge: PREVIEW_MAX_AGE }),
    serializeCookie(PREVIEW_ORIGIN_COOKIE, result.panelOrigin, { ...attrs, maxAge: PREVIEW_MAX_AGE }),
  ];
  if (locale) cookies.push(serializeCookie(PREVIEW_LOCALE_COOKIE, locale, { ...attrs, maxAge: PREVIEW_MAX_AGE }));
  // Standardspråket: rensa ett språk från en tidigare förhandsgranskning (bara om det finns).
  else if (hasCookie(request, PREVIEW_LOCALE_COOKIE)) cookies.push(serializeCookie(PREVIEW_LOCALE_COOKIE, "", { ...attrs, maxAge: 0, expires: new Date(0) }));
  return previewRedirect(path, cookies);
}

/**
 * `GET ?disable=1&path=<p>`: rensar preview-cookiesen (med samma attribut som
 * när de sattes — en partitioned cookie raderas bara av en partitioned
 * Set-Cookie) och svarar 307 till `path`.
 */
export function handlePreviewStop(request: Request): Response {
  const url = new URL(request.url);
  const path = safePreviewPath(url.searchParams.get("path"));
  const attrs = previewCookieAttributes(isLocalHttp(url, request.headers));
  const expired = { ...attrs, maxAge: 0, expires: new Date(0) };
  const cookies = [serializeCookie(PREVIEW_COOKIE, "", expired), serializeCookie(PREVIEW_ORIGIN_COOKIE, "", expired)];
  if (hasCookie(request, PREVIEW_LOCALE_COOKIE)) cookies.push(serializeCookie(PREVIEW_LOCALE_COOKIE, "", expired));
  return previewRedirect(path, cookies);
}

function hasCookie(request: Request, name: string): boolean {
  return name in parseCookieHeader(request.headers.get("cookie"));
}

/** En route för båda: `?disable` → `handlePreviewStop`, annars `handlePreviewStart`. */
export function handlePreview(request: Request, options: PreviewHandlerOptions = {}): Promise<Response> {
  const url = new URL(request.url);
  return url.searchParams.has("disable") ? Promise.resolve(handlePreviewStop(request)) : handlePreviewStart(request, options);
}

/**
 * Preview-token från anropets cookies, eller null. Ge den till klienten:
 *
 *   const cms = createSitecms({ previewToken: () => getPreviewToken(request) });
 */
export function getPreviewToken(request: Request | Headers | string | null | undefined): string | null {
  return readPreviewState(request)?.token ?? null;
}

/**
 * Språket som panelen förhandsgranskar (bara när sidan visas i
 * förhandsgranskningen), eller null = standardspråket. Ge det till klienten:
 *
 *   const cms = createSitecms({
 *     previewToken: () => getPreviewToken(request),
 *     previewLocale: () => getPreviewLocale(request),
 *   });
 */
export function getPreviewLocale(request: Request | Headers | string | null | undefined): string | null {
  return readPreviewState(request)?.locale ?? null;
}

