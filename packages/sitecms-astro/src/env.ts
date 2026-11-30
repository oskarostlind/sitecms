/** Interna hjälpare för miljövariabler. Ingår inte i det publika API:t. */

/** Trimmat värde från `process.env`, eller tom sträng (även när `process` saknas, t.ex. i Workers). */
export function readEnv(name: string): string {
  try {
    return (typeof process !== "undefined" && process.env?.[name]?.trim()) || "";
  } catch {
    return "";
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
