/**
 * Valfri minnescache för läsanrop (bara GET utan förhandsgranskning), så att
 * en SSR-sajt inte behöver fråga sitecms vid varje sidvisning. Av som standard
 * (`cacheSeconds` 0 / `SITECMS_CACHE_SECONDS` osatt); revalidate-routen tömmer
 * den när kunden sparar. Cachen finns per process: på serverless-hosting med
 * flera instanser når webhooken bara en av dem — använd då ingen cache eller
 * en kort TTL.
 */

type Entry = { expires: number; status: number; statusText: string; contentType: string; body: string };

const KEY = Symbol.for("sitecms-astro.cache");
const MAX_ENTRIES = 500;

function store(): Map<string, Entry> {
  const g = globalThis as unknown as Record<symbol, Map<string, Entry> | undefined>;
  return (g[KEY] ??= new Map());
}

/** Tömmer minnescachen. Returnerar antalet poster som togs bort. */
export function clearCache(): number {
  const map = store();
  const n = map.size;
  map.clear();
  return n;
}

/** Antal poster i cachen (för tester och felsökning). */
export function cacheSize(): number {
  return store().size;
}

function headerValue(init: RequestInit | undefined, name: string): string | null {
  const h = init?.headers;
  if (!h) return null;
  if (typeof (h as Headers).get === "function") return (h as Headers).get(name);
  if (Array.isArray(h)) return h.find(([k]) => k.toLowerCase() === name)?.[1] ?? null;
  for (const [k, v] of Object.entries(h as Record<string, string>)) if (k.toLowerCase() === name) return v;
  return null;
}

/** Omsluter `fetch`: lyckade GET-svar sparas `ttlSeconds`. Förhandsgranskning (preview-headern) cachas aldrig. */
export function cachedFetch(inner: typeof fetch | undefined, ttlSeconds: number): typeof fetch {
  const call: typeof fetch = (input, init) => (inner ?? globalThis.fetch)(input, init);
  if (!(ttlSeconds > 0)) return call;
  return async (input, init) => {
    const method = (init?.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
    if (method !== "GET" || headerValue(init, "x-sitecms-preview")) return call(input, init);
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const key = `${headerValue(init, "x-api-key") ?? ""}\n${url}`;
    const map = store();
    const hit = map.get(key);
    const now = Date.now();
    if (hit && hit.expires > now) {
      return new Response(hit.body, { status: hit.status, statusText: hit.statusText, headers: { "content-type": hit.contentType } });
    }
    if (hit) map.delete(key);
    const res = await call(input, init);
    if (res.ok) {
      const body = await res.clone().text();
      if (map.size >= MAX_ENTRIES) map.delete(map.keys().next().value as string);
      map.set(key, {
        expires: now + ttlSeconds * 1000,
        status: res.status,
        statusText: res.statusText,
        contentType: res.headers.get("content-type") ?? "application/json",
        body,
      });
    }
    return res;
  };
}
