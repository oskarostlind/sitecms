/**
 * Live-förhandsgranskning, serverdelen — ramverksoberoende byggstenar.
 *
 * Flödet: panelen öppnar `<sajt>/api/sitecms/preview?token=…&path=/` i en
 * iframe. Routen verifierar token mot sitecms (`verifyPreviewToken`), sätter
 * cookies som fungerar i en iframe från en annan domän (partitioned,
 * SameSite=None) och skickar vidare till `path`. Sidan hämtar sedan innehåll
 * med token (`createSitecms({ previewToken })`) och laddar klientskriptet
 * (`sitecms-js/preview-client`) som pratar med panelen via postMessage.
 *
 * Färdiga handlers med Web Request/Response finns i `sitecms-js/server`.
 */
import { apiBase } from "./client.js";
import { envFrom } from "./env.js";
import type { EnvSource } from "./env.js";
import { DEFAULT_API_URL } from "./client.js";
import { PREVIEW_COOKIE, PREVIEW_HEADER, PREVIEW_LOCALE_COOKIE, PREVIEW_ORIGIN_COOKIE, cleanPreviewLocale } from "./constants.js";

export {
  EDITABLE_ATTRIBUTE,
  PANEL_MESSAGE_SOURCE,
  PREVIEW_COOKIE,
  PREVIEW_HEADER,
  PREVIEW_ID_PATTERN,
  PREVIEW_LOCALE_COOKIE,
  PREVIEW_LOCALE_PARAM,
  PREVIEW_MAX_AGE,
  PREVIEW_ORIGIN_COOKIE,
  PREVIEW_PROTOCOL_VERSION,
  PREVIEW_ROUTE_PATH,
  SITE_MESSAGE_SOURCE,
  cleanPreviewLocale,
  parseEditableValue,
  parsePanelMessage,
  validPreviewPart,
} from "./constants.js";
export type { PreviewField, PreviewPanelMessage, PreviewSiteMessage } from "./constants.js";
export type { EnvSource };

/** Svenska felmeddelanden som preview-routen visar. */
export const PREVIEW_MESSAGES = {
  invalid: "Länken har gått ut eller är ogiltig. Öppna förhandsgranskningen igen i sitecms.",
  unreachable: "sitecms gick inte att nå just nu. Försök igen om en stund.",
  noKey: "CMS_API_KEY saknas på sajten. Lägg in den som miljövariabel hos webbhotellet och deploya om.",
} as const;

/**
 * Sökvägen att skicka vidare till efter routen: måste börja med `/` men inte
 * `//` eller `/\` (annars `/`), så att routen aldrig blir en öppen redirect.
 * Behåller query och hash.
 */
export function safePreviewPath(raw: string | null | undefined): string {
  const value = (raw ?? "").trim();
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  // Webbläsare tolkar \ som / och kontrolltecken tas bort: "/\evil.se" blir "//evil.se".
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  try {
    const base = "http://sitecms.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return "/";
  }
}

/** En origin (`https://sitecms.se`) eller null. Accepterar bara http(s) utan sökväg. */
export function normalizeOrigin(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.username || url.password) return null;
    if (url.pathname !== "/" || url.search || url.hash) return null;
    return url.origin;
  } catch {
    return null;
  }
}

function isLoopbackHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]";
}

/**
 * true för http://localhost (dev): cookies utan Secure/Partitioned och
 * SameSite=Lax. Även Host/x-forwarded-host måste vara localhost — en server
 * bakom proxy (t.ex. `next start`) kan se sin egen adress i `request.url`.
 */
export function isLocalHttp(url: URL, headers: Headers): boolean {
  if (url.protocol !== "http:" || !isLoopbackHost(url.hostname)) return false;
  const hostHeader = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "").split(",")[0].trim();
  if (!hostHeader) return true;
  try {
    return isLoopbackHost(new URL(`http://${hostHeader}`).hostname);
  } catch {
    return false;
  }
}

export type PreviewCookieAttributes = {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "none";
  partitioned?: boolean;
  path: string;
};

/** Cookie-attributen för preview-cookiesen: lax lokalt, annars Secure + SameSite=None + Partitioned. */
export function previewCookieAttributes(localDev: boolean): PreviewCookieAttributes {
  return localDev
    ? { httpOnly: true, secure: false, sameSite: "lax", path: "/" }
    : { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" };
}

/** En `Set-Cookie`-rad. */
export function serializeCookie(
  name: string,
  value: string,
  attrs: PreviewCookieAttributes & { maxAge?: number; expires?: Date },
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${attrs.path}`];
  if (attrs.maxAge !== undefined) parts.push(`Max-Age=${Math.floor(attrs.maxAge)}`);
  if (attrs.expires) parts.push(`Expires=${attrs.expires.toUTCString()}`);
  if (attrs.httpOnly) parts.push("HttpOnly");
  if (attrs.secure) parts.push("Secure");
  parts.push(`SameSite=${attrs.sameSite === "none" ? "None" : "Lax"}`);
  if (attrs.partitioned) parts.push("Partitioned");
  return parts.join("; ");
}

/** Läser alla cookies ur en `Cookie`-header. */
export function parseCookieHeader(header: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i < 0) continue;
    const name = part.slice(0, i).trim();
    if (!name || name in out) continue;
    const raw = part.slice(i + 1).trim().replace(/^"(.*)"$/, "$1");
    try {
      out[name] = decodeURIComponent(raw);
    } catch {
      out[name] = raw;
    }
  }
  return out;
}

export type PreviewState = {
  /** Preview-token (cookien `sitecms_preview`). */
  token: string;
  /** Panelens origin (cookien `sitecms_preview_origin`), eller null om den saknas/är ogiltig. */
  panelOrigin: string | null;
  /**
   * Språket som panelen förhandsgranskar (cookien `sitecms_preview_locale`).
   * Saknas = standardspråket. Additivt (sitecms 1.0): finns bara när cookien finns.
   */
  locale?: string;
};

/**
 * Förhandsgranskningens läge för ett anrop, från cookiesen som preview-routen
 * satte. null när sidan inte visas i förhandsgranskningen.
 */
export function readPreviewState(input: Request | Headers | string | null | undefined): PreviewState | null {
  const header =
    typeof input === "string" || input == null
      ? input
      : input instanceof Headers
        ? input.get("cookie")
        : input.headers.get("cookie");
  const cookies = parseCookieHeader(header);
  const token = cookies[PREVIEW_COOKIE]?.trim();
  if (!token || token.length > 512) return null;
  const locale = cleanPreviewLocale(cookies[PREVIEW_LOCALE_COOKIE]);
  return { token, panelOrigin: normalizeOrigin(cookies[PREVIEW_ORIGIN_COOKIE]), ...(locale ? { locale } : {}) };
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Headers för routens svar: aldrig cache, ingen referer (token står i URL:en). */
export const PREVIEW_NO_STORE_HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } as const;

/** Enkel felsida på svenska. Token ekas aldrig tillbaka. */
export function previewErrorPage(status: number, message: string): Response {
  const html = `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Förhandsgranskningen kunde inte startas</title>
<style>
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; box-sizing: border-box;
    font: 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; background: #f6f7f9; color: #171717; }
  main { max-width: 440px; background: #fff; border: 1px solid #e5e5e5; border-radius: 12px; padding: 24px; }
  h1 { font-size: 17px; margin: 0 0 8px; }
  p { margin: 0; color: #525252; }
  @media (prefers-color-scheme: dark) {
    body { background: #0a0a0a; color: #f5f5f5; }
    main { background: #171717; border-color: #262626; }
    p { color: #a3a3a3; }
  }
</style>
</head>
<body>
<main>
<h1>Förhandsgranskningen kunde inte startas</h1>
<p>${escapeHtml(message)}</p>
</main>
</body>
</html>
`;
  return new Response(html, { status, headers: { "Content-Type": "text/html; charset=utf-8", ...PREVIEW_NO_STORE_HEADERS } });
}

/** 307 till en (redan sanerad) sökväg. Relativ Location: rätt värd även bakom proxy. */
export function previewRedirect(path: string, setCookies: string[] = []): Response {
  const headers = new Headers({ Location: path, ...PREVIEW_NO_STORE_HEADERS });
  for (const cookie of setCookies) headers.append("Set-Cookie", cookie);
  return new Response(null, { status: 307, headers });
}

export type VerifyPreviewTokenOptions = {
  /** Bas-URL till sitecms. Default CMS_API_URL, annars "https://sitecms.se". */
  apiUrl?: string;
  /** Sajtens slug (valfri). Default CMS_SITE om apiKey inte anges. */
  site?: string;
  /** API-nyckel. Default CMS_API_KEY. */
  apiKey?: string;
  /** Egen fetch, t.ex. för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
  /**
   * Läs CMS_API_KEY, CMS_API_URL och CMS_SITE härifrån före `process.env`, vid
   * varje anrop (plattformar utan `process.env`). Uttryckliga värden går före.
   */
  env?: EnvSource;
};

export type PreviewTokenVerification =
  | { ok: true; panelOrigin: string; expiresAt: string | null }
  | { ok: false; status: 401 | 500; message: string };

/**
 * Verifierar en preview-token mot `{apiBase}/preview`. Utelämnade värden
 * läses från miljön som i `createSitecms`. Svarar med status och ett svenskt
 * meddelande vid fel (401 ogiltig/utgången/onåbar, 500 nyckel saknas) —
 * token tas aldrig med i meddelandet.
 */
export async function verifyPreviewToken(
  tokenInput: string | null | undefined,
  options: VerifyPreviewTokenOptions = {},
): Promise<PreviewTokenVerification> {
  const token = (tokenInput ?? "").trim();
  if (!token || token.length > 512) return { ok: false, status: 401, message: PREVIEW_MESSAGES.invalid };

  const explicitKey = options.apiKey !== undefined;
  const apiKey = (options.apiKey ?? envFrom(options.env, "CMS_API_KEY")).trim();
  if (!apiKey) return { ok: false, status: 500, message: PREVIEW_MESSAGES.noKey };
  const base = apiBase(
    options.apiUrl ?? envFrom(options.env, "CMS_API_URL"),
    options.site ?? (explicitKey ? "" : envFrom(options.env, "CMS_SITE")),
  );
  const doFetch = options.fetch ?? globalThis.fetch;

  let res: Response;
  try {
    res = await doFetch(`${base}/preview`, {
      headers: { "x-api-key": apiKey, [PREVIEW_HEADER]: token },
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: 401, message: PREVIEW_MESSAGES.unreachable };
  }
  if (!res.ok) return { ok: false, status: 401, message: res.status >= 500 ? PREVIEW_MESSAGES.unreachable : PREVIEW_MESSAGES.invalid };
  const body = (await res.json().catch(() => null)) as { ok?: unknown; panelOrigin?: unknown; expiresAt?: unknown } | null;
  const panelOrigin = normalizeOrigin(body?.panelOrigin);
  if (body?.ok !== true || !panelOrigin) return { ok: false, status: 401, message: PREVIEW_MESSAGES.invalid };
  return { ok: true, panelOrigin, expiresAt: typeof body.expiresAt === "string" ? body.expiresAt : null };
}

const WILDCARD_SOURCE = /^https:\/\/\*\.[a-z0-9-]+(\.[a-z0-9-]+)+(:\d{1,5})?$/i;

export type PreviewFrameHeadersOptions = {
  /** Läs CMS_API_URL härifrån före `process.env` (plattformar utan `process.env`). */
  env?: EnvSource;
};

/**
 * Panelens standard-origins vid anropet: origin för CMS_API_URL (ur `env`,
 * annars `process.env`; saknas den https://sitecms.se) plus https://www.sitecms.se.
 */
export function defaultPanelOrigins(options: PreviewFrameHeadersOptions = {}): string[] {
  const apiUrl = envFrom(options.env, "CMS_API_URL").replace(/\/+$/, "");
  return [normalizeOrigin(apiUrl) ?? DEFAULT_API_URL, "https://www.sitecms.se"];
}

/**
 * Headers som låter panelen bädda in sajten i en iframe (CSP `frame-ancestors`).
 * Default: `defaultPanelOrigins()` — origin för CMS_API_URL (annars
 * https://sitecms.se) plus https://www.sitecms.se, räknat vid anropet. Anropa
 * den i en middleware/hook (vid körning) när CMS_API_URL bara finns i
 * produktionsmiljön; i `next.config` räknas den vid bygget. Ta bort
 * `X-Frame-Options` på sajten — CSP `frame-ancestors` ersätter den.
 */
export function previewFrameHeaders(
  panelOrigins?: string[] | null,
  options: PreviewFrameHeadersOptions = {},
): { key: string; value: string }[] {
  const input = panelOrigins ?? defaultPanelOrigins(options);
  const sources: string[] = [];
  for (const raw of input) {
    const value = String(raw ?? "").trim().replace(/\/+$/, "");
    const source = WILDCARD_SOURCE.test(value) ? value.toLowerCase() : normalizeOrigin(value);
    if (!source) {
      console.warn(`sitecms: previewFrameHeaders hoppar över ${JSON.stringify(raw)} (inte en origin, t.ex. https://sitecms.se).`);
      continue;
    }
    if (!sources.includes(source)) sources.push(source);
  }
  return [{ key: "Content-Security-Policy", value: ["frame-ancestors", "'self'", ...sources].join(" ") }];
}
