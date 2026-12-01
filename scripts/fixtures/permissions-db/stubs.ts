/**
 * Testmiljö för scripts/permissions-db-test.ts: kör panelens server actions
 * direkt i Node, utan Next-servern.
 *
 * Måste importeras FÖRST. Byter (via Node:s CJS-resolver) ut
 * - lib/auth.ts      → ./auth-stub.ts  (inloggad användare = globalThis.__permTestUser)
 * - next/cache       → ./next-cache-stub.ts (revalidatePath/Tag gör inget)
 * - next/headers     → ./next-headers-stub.ts (host = localhost, inga cookies)
 * `redirect()` från next/navigation används som den är: den kastar ett fel
 * med digest "NEXT_REDIRECT;…" som testet läser.
 */
import Module from "node:module";
import { join } from "node:path";

type Resolver = (request: string, parent: unknown, ...rest: unknown[]) => string;
const mod = Module as unknown as { _resolveFilename: Resolver };
const original = mod._resolveFilename;
const here = __dirname;

const replacements: Record<string, string> = {
  "next/cache": join(here, "next-cache-stub.ts"),
  "next/headers": join(here, "next-headers-stub.ts"),
};

mod._resolveFilename = function (request: string, parent: unknown, ...rest: unknown[]) {
  if (replacements[request]) return replacements[request];
  const resolved = original.call(this, request, parent, ...rest);
  if (/[\\/]lib[\\/]auth\.ts$/.test(resolved)) return join(here, "auth-stub.ts");
  return resolved;
};

// Inget nätverk i testet (PageSpeed, webhooks, mejl): fetch svarar med fel direkt.
globalThis.fetch = (async () => {
  throw new Error("nätverk avstängt i permissions-db-test");
}) as typeof fetch;
