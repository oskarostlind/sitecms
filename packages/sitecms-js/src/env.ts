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
