/**
 * Bindningen mot Nitro 2 (Nuxt 3/4): runtimeConfig, cachefunktioner och
 * lagring. Det enda ställe i paketet som importerar `nitropack/runtime`.
 */
import { defineCachedFunction, useRuntimeConfig, useStorage } from "nitropack/runtime";
import type { H3Event } from "h3";
import { resolveSitecmsConfig } from "./config.js";
import type { ResolvedSitecmsConfig, RuntimeSitecmsConfig } from "./config.js";
import type { ServerDeps } from "./handlers.js";

/** Inställningarna för ett anrop: privat `runtimeConfig.sitecms`, sedan miljövariablerna. */
export function sitecmsConfig(event?: H3Event): ResolvedSitecmsConfig {
  const runtime = useRuntimeConfig(event) as { sitecms?: RuntimeSitecmsConfig };
  return resolveSitecmsConfig(runtime.sitecms);
}

/**
 * Cachen som webhooken tömmer. Nitro lagrar allt under monteringen `cache`:
 * `cache:sitecms` (sitecms-nuxts eget innehåll), `cache:nitro:routes` (route
 * rules med `swr`/`cache`), `cache:nitro:handlers` (`defineCachedEventHandler`)
 * och `cache:nitro:functions` (`defineCachedFunction`).
 */
export const DEFAULT_PURGE_PREFIXES = ["cache:sitecms", "cache:nitro:routes", "cache:nitro:handlers", "cache:nitro:functions"] as const;

/**
 * Tömmer cachen under varje prefix. `storage.clear(prefix)` räcker inte:
 * unstorage rensar bara monteringar som ligger UNDER prefixet, och `cache`
 * är en monterad enhet ovanför det. Därför listas och raderas nycklarna.
 */
export async function purgeSitecmsCache(prefixes: readonly string[] = DEFAULT_PURGE_PREFIXES): Promise<void> {
  const storage = useStorage();
  for (const prefix of prefixes) {
    const keys = await storage.getKeys(prefix);
    await Promise.all(keys.map((key) => storage.removeItem(key)));
  }
}

/** Url-säker nyckel (inga tecken som filsystemsdrivrutiner eller Windows ogillar). */
function safeKey(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

type Runner = (event: H3Event, key: string, resolver: () => Promise<unknown>) => Promise<unknown>;
let runner: Runner | undefined;

function cachedRunner(maxAge: number): Runner {
  runner ??= defineCachedFunction(async (_event: H3Event, _key: string, resolver: () => Promise<unknown>) => resolver(), {
    group: "sitecms",
    name: "data",
    maxAge,
    // Strikt TTL: efter `maxAge` hämtas innehållet om innan svaret skickas.
    swr: false,
    getKey: (_event: H3Event, key: string) => safeKey(key),
  }) as Runner;
  return runner;
}

/** `ServerDeps` för Nitro. */
export const nitroDeps: ServerDeps = {
  config: sitecmsConfig,
  async cached<T>(event: H3Event, cacheKey: string, fn: () => Promise<T>, bypass: boolean): Promise<T> {
    const { cacheSeconds } = sitecmsConfig(event);
    if (bypass || cacheSeconds <= 0) return fn();
    return (await cachedRunner(cacheSeconds)(event, cacheKey, fn)) as T;
  },
  purge: () => purgeSitecmsCache(),
};
