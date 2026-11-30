/**
 * Modulens inställningar (`sitecms: { … }` i nuxt.config) och den privata
 * `runtimeConfig.sitecms` som de blir. Rena funktioner utan Nuxt-importer.
 */

export type SitecmsModuleOptions = {
  /**
   * Adress till sitecms. Default `CMS_API_URL` (läses vid körning), annars
   * `https://sitecms.se`. Ange den bara mot en egen/lokal sitecms.
   */
  apiUrl?: string;
  /**
   * Cookiefri besöksstatistik: klientplugin + `/api/sitecms/events`. Default true.
   * Inget skickas i förhandsgranskningen, på localhost eller från bottar.
   * Kräver en server (SSR/hybrid) — fungerar inte på helt statiska sajter.
   */
  analytics?: boolean;
  /**
   * Live-förhandsgranskning: `/api/sitecms/preview`, klientplugin och
   * `frame-ancestors`-headern. Default true. Kräver en server (SSR/hybrid).
   */
  preview?: boolean;
  /**
   * Origins som får bädda in sajten i förhandsgranskningen. Default: origin för
   * CMS_API_URL (annars https://sitecms.se) plus https://www.sitecms.se, räknat
   * vid körning. En egen lista ersätter defaulten.
   */
  panelOrigins?: string[];
  /**
   * Sätt `Content-Security-Policy: frame-ancestors …` på alla svar så att
   * panelen kan visa sajten i en iframe (servermiddleware, origin räknas vid
   * körning — inte vid bygget). Default true när `preview` är på.
   * Sätt false om du hanterar CSP själv (t.ex. med nuxt-security) och lägg då
   * till origins från `previewFrameHeaders()` där.
   */
  frameHeaders?: boolean;
  /**
   * Sekunder som innehållet från datarouterna (`useSitecmsContent()` m.fl.)
   * cachas i Nitro. Webhooken (`/api/sitecms/revalidate`) tömmer cachen direkt.
   * Default 60; 0 stänger av. Alltid 0 under `nuxt dev`.
   */
  cacheSeconds?: number;
};

export const DEFAULT_OPTIONS = {
  analytics: true,
  preview: true,
  frameHeaders: true,
  cacheSeconds: 60,
} as const;

export type NormalizedOptions = {
  apiUrl: string;
  analytics: boolean;
  preview: boolean;
  panelOrigins: string[] | undefined;
  frameHeaders: boolean;
  cacheSeconds: number;
};

/** Var bygget körs: `dev` = `nuxt dev`, `isStatic` = `nuxt generate`/statisk preset (inga serverrouter i resultatet). */
export type BuildContext = { dev: boolean; isStatic: boolean };

/** Fyller i defaults och stänger av det som kräver en server i statiska byggen. */
export function normalizeOptions(input: SitecmsModuleOptions | undefined, ctx: BuildContext): NormalizedOptions {
  const o = input ?? {};
  const seconds = Number(o.cacheSeconds ?? DEFAULT_OPTIONS.cacheSeconds);
  const preview = (o.preview ?? DEFAULT_OPTIONS.preview) && !ctx.isStatic;
  return {
    apiUrl: typeof o.apiUrl === "string" ? o.apiUrl.trim() : "",
    analytics: (o.analytics ?? DEFAULT_OPTIONS.analytics) && !ctx.isStatic,
    preview,
    panelOrigins: Array.isArray(o.panelOrigins) && o.panelOrigins.length ? o.panelOrigins.map(String) : undefined,
    frameHeaders: preview && (o.frameHeaders ?? DEFAULT_OPTIONS.frameHeaders),
    cacheSeconds: ctx.dev || !Number.isFinite(seconds) || seconds < 0 ? 0 : Math.floor(seconds),
  };
}

export type PrivateRuntimeConfig = {
  apiKey: string;
  apiUrl: string;
  revalidateSecret: string;
  deployHookUrl: string;
  cacheSeconds: number;
  /** Sätt `frame-ancestors` vid körning (servermiddlewaren), räknat från CMS_API_URL då. */
  frameHeaders: boolean;
  /** Egna origins för `frame-ancestors` (tom = sitecms-panelen ur CMS_API_URL). */
  panelOrigins: string[];
};

/**
 * Den PRIVATA `runtimeConfig.sitecms` (aldrig under `public`, alltså aldrig i
 * klientbunten). Hemligheterna är tomma platshållare: `NUXT_SITECMS_API_KEY`
 * m.fl. fyller i dem vid körning, och servern läser annars `CMS_API_KEY` ur
 * miljön. Värden som redan står i `runtimeConfig.sitecms` i nuxt.config behålls.
 */
export function buildRuntimeConfig(options: NormalizedOptions, existing?: Partial<PrivateRuntimeConfig> | null): PrivateRuntimeConfig {
  return {
    apiKey: "",
    apiUrl: options.apiUrl,
    revalidateSecret: "",
    deployHookUrl: "",
    cacheSeconds: options.cacheSeconds,
    frameHeaders: options.frameHeaders,
    panelOrigins: options.panelOrigins ?? [],
    ...(existing ?? {}),
  };
}
