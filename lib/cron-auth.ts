import { timingSafeEqual } from "node:crypto";

/**
 * Cron-skyddet (Vercel Cron skickar `Authorization: Bearer ${CRON_SECRET}`).
 * Konstanttidsjämförelse. Delas av /api/cron/daily och GET /api/cron/publish (POST verifieras med QStash-signatur).
 */
export function isCronAuthorized(header: string | null, secret: string): boolean {
  if (!header) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(header);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
