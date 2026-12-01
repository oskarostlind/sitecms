/**
 * Miljövariabler för sitecms-sveltekit (intern modul, ingår inte i det publika API:t).
 *
 * Paketet importerar inga av SvelteKits virtuella moduler (`$env/*`, `$app/env/*`):
 * de finns bara i en SvelteKit-app, `$env/*` är utfasade i SvelteKit 3 och
 * `$app/env/private` finns inte i SvelteKit 2. I stället:
 *
 *   1. `options.env` (skickas uttryckligen till ett anrop)
 *   2. `configureSitecms({ env })` (en gång i hooks.server.ts, se nedan)
 *   3. `process.env` (adapter-node, Vercel, Netlify och andra Node-körningar)
 *
 * Första källan som har värdet vinner, per variabel.
 *
 * Varför `configureSitecms`: SvelteKit läser `.env`/`.env.local` i dev och vid
 * bygget, men lägger dem inte i `process.env`, och i SvelteKit 3 innehåller
 * `$app/env/private` bara variabler som deklarerats i `src/env.ts`. Lokalt (och
 * vid bygget) får paketet därför nyckeln via appens egen env:
 *
 *   // SvelteKit 3                         // SvelteKit 2
 *   import * as env from "$app/env/private";   import { env } from "$env/dynamic/private";
 *   configureSitecms({ env });             configureSitecms({ env });
 *
 * `sitecms-sveltekit init` skriver det i hooks.server.
 */

/** Ett objekt med variablerna som egenskaper: `process.env`, `$env/dynamic/private`, eller `import * as env from "$app/env/private"`. */
export type EnvSource = object;

/** Variablerna paketet läser. */
export const ENV_NAMES = [
  "CMS_API_KEY",
  "CMS_API_URL",
  "CMS_SITE",
  "CMS_REVALIDATE_SECRET",
  "SITECMS_DEPLOY_HOOK_URL",
  "SITECMS_ISR_BYPASS_TOKEN",
  "SITECMS_ISR_PATHS",
  "SITE_URL",
] as const;

export type EnvName = (typeof ENV_NAMES)[number];

let configured: EnvSource | null = null;

/**
 * Ange var variablerna ska läsas, en gång vid uppstart (hooks.server.ts). Behövs för
 * `.env.local` i dev och vid bygget; i produktion räcker `process.env`.
 *
 *   import * as env from "$app/env/private";      // SvelteKit 3 (variablerna deklarerade i src/env.ts)
 *   import { env } from "$env/dynamic/private";   // SvelteKit 2
 *   configureSitecms({ env });
 */
export function configureSitecms(options: { env?: EnvSource | null } = {}): void {
  configured = options.env ?? null;
}

function processEnv(): EnvSource {
  try {
    return typeof process !== "undefined" && process.env ? process.env : {};
  } catch {
    return {};
  }
}

function pick(source: EnvSource | null | undefined, name: string): string {
  try {
    const value = (source as Record<string, unknown> | null | undefined)?.[name];
    return typeof value === "string" ? value.trim() : "";
  } catch {
    // En källa som kastar vid läsning (t.ex. en proxy) räknas som att variabeln saknas.
    return "";
  }
}

export type ResolvedEnv = Record<EnvName, string>;

/** Alla variabler som paketet använder, trimmade (tom sträng när de saknas). */
export function resolveEnv(explicit?: EnvSource | null): ResolvedEnv {
  const sources: (EnvSource | null | undefined)[] = [explicit, configured, processEnv()];
  const out = {} as ResolvedEnv;
  for (const name of ENV_NAMES) {
    let value = "";
    for (const source of sources) {
      value = pick(source, name);
      if (value) break;
    }
    out[name] = value;
  }
  return out;
}

/** Bara för tester: glöm konfigurerad env. */
export function resetEnvForTests(): void {
  configured = null;
}
