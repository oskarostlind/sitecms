/**
 * Interna hjälpare för miljövariabler och varningar. Ingår inte i det publika
 * API:t. Fungerar i Node, Edge-runtimes och webbläsare (där `process` saknas).
 */

/** Trimmat värde från `process.env`, eller tom sträng (även när `process` saknas). */
export function env(name: string): string {
  try {
    return (typeof process !== "undefined" && process.env?.[name]?.trim()) || "";
  } catch {
    return "";
  }
}

/**
 * Var en handler läser sina variabler när `process.env` inte räcker
 * (Cloudflare Workers, Deno Deploy, ramverkens egna env-moduler): ett objekt
 * med variablerna som egenskaper (`$env/dynamic/private`, `locals.runtime.env`,
 * `useRuntimeConfig()` …) eller en funktion `(name) => värde`.
 */
export type EnvSource = object | ((name: string) => string | null | undefined);

/** Trimmat värde ur `source`, eller tom sträng. En källa som kastar räknas som tom. */
function pickFrom(source: EnvSource | null | undefined, name: string): string {
  if (!source) return "";
  try {
    const value = typeof source === "function" ? source(name) : (source as Record<string, unknown>)[name];
    return typeof value === "string" ? value.trim() : "";
  } catch {
    return "";
  }
}

/**
 * Variabeln vid anropet: först ur `source` (om den har ett icke-tomt värde),
 * annars ur `process.env`. Läses varje gång — aldrig vid bygget.
 */
export function envFrom(source: EnvSource | null | undefined, name: string): string {
  return pickFrom(source, name) || env(name);
}

/** true utanför produktion. Läser exakt `process.env.NODE_ENV` så att bundlers kan ersätta uttrycket. */
export function isDev(): boolean {
  try {
    return process.env.NODE_ENV !== "production";
  } catch {
    return false;
  }
}

const warned = new Set<string>();

/** console.warn högst en gång per meddelande (och process). */
export function warnOnce(message: string): void {
  if (warned.has(message)) return;
  warned.add(message);
  if (warned.size > 50) warned.clear();
  console.warn(message);
}

/** Web Crypto (`globalThis.crypto.subtle`), finns i Node 18+, Deno, Bun, Edge och webbläsare. */
export function subtleCrypto(): SubtleCrypto {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("sitecms: Web Crypto (globalThis.crypto.subtle) saknas. Använd Node 20+ eller en Edge-runtime.");
  }
  return subtle;
}

export function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}
