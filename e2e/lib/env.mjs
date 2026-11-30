/**
 * Gemensamma sökvägar, portar och miljön för processerna som harnessen startar.
 */
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const E2E_DIR = join(ROOT, "e2e");
export const FIXTURE_DIR = join(E2E_DIR, "fixtures", "next");
export const PACKAGE_DIR = join(ROOT, "packages", "sitecms-next");
export const RUN_DIR = join(ROOT, ".tmp", "e2e");
export const LOG_DIR = join(RUN_DIR, "logs");
export const OUTBOX_DIR = join(RUN_DIR, "outbox");
export const ARTIFACT_DIR = join(RUN_DIR, "artifacts");
export const FIXTURES_FILE = join(RUN_DIR, "fixtures.json");

/**
 * Panelen och kundsajten ligger på olika värdnamn (cookies gäller per värd, inte
 * per port — se sitecms-next README, "Lokalt mot en lokal sitecms").
 */
export const PANEL_HOST = "localhost";
export const SITE_HOST = "127.0.0.1";

/** Ledig TCP-port (lyssnar på port 0 och släpper den direkt). */
export function freePort() {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolvePort(port));
    });
  });
}

export function randomSecret(bytes = 18) {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Variabler som aldrig får läcka in i panelen/kundsajten/seed-skripten från
 * utvecklarens skal eller .env.local (Next läser .env.local själv, men skriver
 * aldrig över en variabel som redan finns — även tom): produktionsdatabas,
 * Stripe, mejl, blob, Google m.m. De töms uttryckligen.
 */
const BLANKED = [
  "DATABASE_URL_UNPOOLED",
  "POSTGRES_URL",
  "POSTGRES_URL_NON_POOLING",
  "NEON_DATABASE_URL",
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_AUTOMATIC_TAX",
  "STRIPE_PORTAL_CONFIGURATION",
  "RESEND_API_KEY",
  "MAIL_FROM",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "BLOB_READ_WRITE_TOKEN",
  "CRON_SECRET",
  "STATS_TOKEN",
  "PAGESPEED_API_KEY",
  "CANONICAL_HOST",
  "CMS_API_KEY",
  "CMS_API_KEY_ANNAN",
  "CMS_API_URL",
  "CMS_URL",
  "CMS_SITE",
  "CMS_REVALIDATE_SECRET",
  "CMS_IP_SALT",
  "CMS_SITE_URL",
  "SITE_URL",
  "NEXT_PUBLIC_SITE_URL",
  "APP_URL",
  "AUTH_URL",
  "NEXTAUTH_URL",
];

/** Bas-miljö för barnprocesser: skalets miljö minus allt känsligt, plus `extra`. */
export function cleanEnv(extra = {}) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (/^(VERCEL|NETLIFY|CF_PAGES|RENDER)/.test(key)) delete env[key];
  }
  for (const key of BLANKED) env[key] = "";
  delete env.DATABASE_URL;
  delete env.DATABASE_DRIVER;
  delete env.SITECMS_E2E;
  delete env.NODE_ENV;
  env.NEXT_TELEMETRY_DISABLED = "1";
  env.DOTENV_CONFIG_QUIET = "true";
  return { ...env, ...extra };
}
