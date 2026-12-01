/**
 * Förfrågningens kontext för `getContent()`: middlewaren (`sitecms-astro/middleware`)
 * kör resten av anropet i en AsyncLocalStorage så att `getContent()` hittar
 * förhandsgranskningens token utan att sidan skickar in `Astro`. Finns inte
 * `node:async_hooks` (vissa edge-runtimes) går det bra: skicka då
 * `getContent({ request: Astro })` explicit.
 */

export type RequestStore = {
  request: Request;
  /** Förhandsgranskningens token ur cookien, eller null. */
  token: string | null;
};

type AlsLike = { run<R>(store: RequestStore, fn: () => R): R; getStore(): RequestStore | undefined };

const KEY = Symbol.for("sitecms-astro.als");

async function createStorage(): Promise<AlsLike | null> {
  const g = globalThis as unknown as Record<symbol, AlsLike | undefined>;
  if (g[KEY]) return g[KEY]!;
  try {
    const mod = await import("node:async_hooks");
    const als = new mod.AsyncLocalStorage<RequestStore>() as AlsLike;
    g[KEY] = als;
    return als;
  } catch {
    return null;
  }
}

const storage = await createStorage();

/** true om kontexten går att bära mellan middleware och sida i den här runtimen. */
export const contextAvailable = storage !== null;

/** Kör `fn` med förfrågan som aktuell kontext. */
export function runWithRequest<T>(store: RequestStore, fn: () => T): T {
  return storage ? storage.run(store, fn) : fn();
}

/** Aktuell förfrågan (när middlewaren kör), annars undefined. */
export function currentRequest(): RequestStore | undefined {
  return storage?.getStore();
}
