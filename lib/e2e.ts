import { isIP } from "node:net";
import { assertPublicTarget, type TargetCheck } from "@/lib/webhook-http";

/**
 * Testläge för e2e-harnessen (docs/RELEASE-1.0.md, Fas 0, `npm run e2e`).
 *
 * Allt testspecifikt i panelen går genom den här modulen och är avstängt om
 * inte ALLA villkor nedan är uppfyllda. De är valda så att det är omöjligt att
 * råka slå på läget i produktion:
 *
 *   1. SITECMS_E2E=1 — uttryckligt, och sätts bara av e2e/run.mjs.
 *   2. DATABASE_DRIVER=pg — produktion pratar med Neon över HTTP och sätter
 *      aldrig den här variabeln (se lib/db/index.ts).
 *   3. DATABASE_URL pekar på loopback (localhost, 127.0.0.1, ::1 eller en
 *      unix-socket) — en Neon-adress kan aldrig uppfylla det.
 *   4. Ingen Vercel-miljö: VERCEL, VERCEL_ENV och VERCEL_URL får inte finnas.
 *
 * NODE_ENV används medvetet inte: `next start` (som harnessen kör, för att testa
 * den riktiga produktionsbygget) har NODE_ENV=production.
 *
 * Det testläget ger:
 *   - mejl skrivs som JSON-filer till SITECMS_E2E_OUTBOX i stället för att
 *     skickas (så testerna kan läsa ut inbjudningslänkar) — lib/mail.ts,
 *   - betalningslåsning kan slås på utan Stripe-nycklar med
 *     SITECMS_E2E_BILLING=1 — lib/billing/stripe.ts,
 *   - webhooken till kundsajten får gå till loopback (127.0.0.1/localhost),
 *     eftersom kundsajt-fixturen körs lokalt — lib/webhook-send.ts.
 */

function isLoopbackDatabase(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    // Unix-socket: postgres:///db?host=/tmp
    const socketHost = parsed.searchParams.get("host");
    if (socketHost) return socketHost.startsWith("/");
    const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return false;
  }
}

export function e2eEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.SITECMS_E2E !== "1") return false;
  if (env.DATABASE_DRIVER !== "pg") return false;
  if (env.VERCEL || env.VERCEL_ENV || env.VERCEL_URL) return false;
  return isLoopbackDatabase(env.DATABASE_URL);
}

/** Katalogen mejlen skrivs till i testläge, eller null (= skicka som vanligt). */
export function e2eOutboxDir(env: NodeJS.ProcessEnv = process.env): string | null {
  if (!e2eEnabled(env)) return null;
  return env.SITECMS_E2E_OUTBOX?.trim() || null;
}

/** Slår på betalningslåsning utan Stripe-nycklar (bara i testläge). */
export function e2eBillingEnforced(env: NodeJS.ProcessEnv = process.env): boolean {
  return e2eEnabled(env) && env.SITECMS_E2E_BILLING === "1";
}

/**
 * Webhook-målkontroll för testläge: loopback-adresser (kundsajt-fixturen på
 * 127.0.0.1) släpps igenom, allt annat går genom den vanliga SSRF-kontrollen.
 */
export const e2eWebhookTargetCheck: TargetCheck = async (url, signal) => {
  const host = url.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (host === "localhost" || (isIP(host) && (host === "::1" || host.startsWith("127.")))) return;
  await assertPublicTarget(url, { signal });
};
