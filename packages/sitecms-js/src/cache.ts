/**
 * Valfri läscache i minnet för klienten (`createSitecms({ cache: { ttlSeconds } })`).
 * Av som standard. Sparar bara lyckade läsanrop (aldrig förhandsgranskning,
 * offertanrop eller `health`), som text så att varje anrop får ett eget objekt.
 *
 * En gemensam lagring per process (även om paketet råkar laddas två gånger):
 * `clearCache()` — t.ex. från revalidate-webhooken — tömmer den för alla
 * klienter. På serverless med flera instanser når webhooken bara en instans:
 * använd då ingen cache eller en kort TTL.
 */

export type CacheOptions = {
  /** Sekunder som ett svar sparas. 0 eller mindre = ingen cache. */
  ttlSeconds: number;
  /** Max antal sparade svar (äldst kastas först). Default 500. */
  maxEntries?: number;
};

type Stored = { expires: number; body: string };

const STORE_KEY = Symbol.for("sitecms-js.cache");
const DEFAULT_MAX_ENTRIES = 500;

function store(): Map<string, Stored> {
  const g = globalThis as unknown as Record<symbol, Map<string, Stored> | undefined>;
  return (g[STORE_KEY] ??= new Map());
}

/**
 * Tömmer läscachen. Utan `prefix` för alla klienter i processen; med `prefix`
 * bara nycklar som börjar så (används av `cms.clearCache()`). Returnerar antalet
 * borttagna svar.
 */
export function clearCache(prefix?: string): number {
  const map = store();
  if (prefix === undefined) {
    const n = map.size;
    map.clear();
    return n;
  }
  let n = 0;
  for (const key of [...map.keys()]) {
    if (key.startsWith(prefix)) {
      map.delete(key);
      n++;
    }
  }
  return n;
}

/** Antal sparade svar (för tester och felsökning). */
export function cacheSize(): number {
  return store().size;
}

/** Giltiga inställningar, eller null när cachen är av. */
export function cacheSettings(input: CacheOptions | false | null | undefined): Required<CacheOptions> | null {
  if (!input) return null;
  const ttl = Number(input.ttlSeconds);
  if (!Number.isFinite(ttl) || ttl <= 0) return null;
  const max = Number(input.maxEntries);
  return { ttlSeconds: ttl, maxEntries: Number.isFinite(max) && max > 0 ? Math.floor(max) : DEFAULT_MAX_ENTRIES };
}

export function cacheGet(key: string): string | null {
  const map = store();
  const hit = map.get(key);
  if (!hit) return null;
  if (hit.expires > Date.now()) return hit.body;
  map.delete(key);
  return null;
}

export function cacheSet(key: string, body: string, settings: Required<CacheOptions>): void {
  const map = store();
  map.delete(key);
  while (map.size >= settings.maxEntries) map.delete(map.keys().next().value as string);
  map.set(key, { expires: Date.now() + settings.ttlSeconds * 1000, body });
}
