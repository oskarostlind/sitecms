/**
 * Serverns inställningar: privat `runtimeConfig.sitecms` med miljövariablerna
 * som reserv. Ren funktion utan Nitro-importer så att den går att testa.
 *
 * Nyckeln läses medvetet vid KÖRNING, inte vid bygget: `CMS_API_KEY` bakas
 * aldrig in i serverpaketet, än mindre i klientbunten. `runtimeConfig` kan
 * också sättas med `NUXT_SITECMS_API_KEY` (det är så Nitro når miljön på
 * Cloudflare och liknande, där `process.env` saknas).
 */

/** Det som ligger i den privata `runtimeConfig.sitecms` (alla fält valfria). */
export type RuntimeSitecmsConfig = {
  apiKey?: string;
  apiUrl?: string;
  revalidateSecret?: string;
  deployHookUrl?: string;
  cacheSeconds?: number;
  frameHeaders?: boolean;
  panelOrigins?: string[];
};

/** Färdiga värden: `runtimeConfig` först, sedan miljövariabeln. */
export type ResolvedSitecmsConfig = {
  /** Tom sträng om nyckeln saknas. */
  apiKey: string;
  /** undefined → sitecms-js använder CMS_API_URL, annars https://sitecms.se. */
  apiUrl: string | undefined;
  /** Äldre revalidate-hemlighet (tom sträng = av). */
  revalidateSecret: string;
  /** Deploy hook att anropa efter att cachen tömts (tom sträng = ingen). */
  deployHookUrl: string;
  /** Sekunder som innehållet cachas i Nitro (0 = ingen cache). */
  cacheSeconds: number;
  /** Sätt `frame-ancestors` på svaren (förhandsgranskningen är på). */
  frameHeaders: boolean;
  /** Egna origins för `frame-ancestors`, annars undefined (sitecms-panelen ur `apiUrl`). */
  panelOrigins: string[] | undefined;
};

export type EnvLike = Record<string, string | undefined>;

function processEnv(): EnvLike {
  try {
    return typeof process !== "undefined" && process.env ? process.env : {};
  } catch {
    return {};
  }
}

const clean = (value: unknown): string => (typeof value === "string" ? value.trim() : "");

/** Löser upp inställningarna för ett anrop. `env` är `process.env` om inget annat anges. */
export function resolveSitecmsConfig(raw: RuntimeSitecmsConfig | undefined | null, env: EnvLike = processEnv()): ResolvedSitecmsConfig {
  const cfg = raw ?? {};
  const seconds = Number(cfg.cacheSeconds);
  return {
    apiKey: clean(cfg.apiKey) || clean(env.CMS_API_KEY),
    apiUrl: clean(cfg.apiUrl) || clean(env.CMS_API_URL) || undefined,
    revalidateSecret: clean(cfg.revalidateSecret) || clean(env.CMS_REVALIDATE_SECRET),
    deployHookUrl: clean(cfg.deployHookUrl) || clean(env.SITECMS_DEPLOY_HOOK_URL),
    cacheSeconds: Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0,
    frameHeaders: cfg.frameHeaders === true,
    panelOrigins: Array.isArray(cfg.panelOrigins) && cfg.panelOrigins.length ? cfg.panelOrigins.map(String) : undefined,
  };
}

/** Texten när nyckeln saknas (visas i serverloggen och som 500 från datarouterna). */
export const MISSING_KEY_MESSAGE =
  "sitecms-nuxt: CMS_API_KEY saknas på servern. Lägg in den som miljövariabel (.env lokalt, hos webbhotellet i produktion) och starta om. Nyckeln finns under Integration för sajten i sitecms-panelen.";
