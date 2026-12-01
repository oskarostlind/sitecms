/** Interna hjälpare för miljövariabler. Ingår inte i det publika API:t. */
import type { EnvSource } from "sitecms-js";

/** Trimmat värde ur `source` (objekt eller funktion), eller tom sträng. */
function fromSource(source: EnvSource | null | undefined, name: string): string {
  if (!source) return "";
  try {
    const value = typeof source === "function" ? source(name) : (source as Record<string, unknown>)[name];
    return typeof value === "string" ? value.trim() : "";
  } catch {
    return "";
  }
}

/**
 * Trimmat värde vid anropet: först ur `source` (t.ex. `locals.runtime.env` på Cloudflare), sedan
 * ur `process.env`; tom sträng när det saknas (även när `process` saknas, t.ex. i Workers).
 */
export function readEnv(name: string, source?: EnvSource | null): string {
  const value = fromSource(source, name);
  if (value) return value;
  try {
    return (typeof process !== "undefined" && process.env?.[name]?.trim()) || "";
  } catch {
    return "";
  }
}

/**
 * Plattformens env för ett anrop, om adaptern lägger den i `locals`: `locals.runtime.env`
 * (@astrojs/cloudflare med Astro 5). Annars undefined — då räcker `process.env` (Node, Vercel,
 * Netlify och Cloudflare med `nodejs_compat`).
 */
export function runtimeEnv(locals: unknown): EnvSource | undefined {
  try {
    const env = (locals as { runtime?: { env?: unknown } } | null | undefined)?.runtime?.env;
    return env && typeof env === "object" ? env : undefined;
  } catch {
    return undefined;
  }
}

/** Heltal ≥ 0 ur en miljövariabel, annars `fallback`. */
export function readEnvNumber(name: string, fallback = 0): number {
  const n = Number(readEnv(name));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
}

/** Variablerna som integrationen läser in ur .env-filer (och som runtime läser ur `process.env`). */
export const ENV_NAMES = [
  "CMS_API_KEY",
  "CMS_API_URL",
  "CMS_SITE",
  "CMS_REVALIDATE_SECRET",
  "CMS_IP_SALT",
  "SITECMS_DEPLOY_HOOK_URL",
  "SITECMS_CACHE_SECONDS",
  "SITE_URL",
] as const;
