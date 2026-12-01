/**
 * Händelsestyrd schemalagd publicering via Upstash QStash (docs/RELEASE-1.0.md fas 1).
 *
 * Bara serverkod (token och signeringsnycklar läses ur env). Paketet
 * `server-only` används inte i repot, och filen importeras av tsx-testerna.
 *
 * När ett utkast schemaläggs beställer vi en fördröjd leverans hos QStash som
 * anropar `POST /api/cron/publish` strax efter `scheduled_at`. Då frågas
 * databasen bara när något faktiskt ska publiceras, i stället för var 5:e
 * minut dygnet runt (som höll Neon vaken).
 *
 * Ingen avbeställning behövs vid avbokning/ombokning: en gammal leverans
 * hittar inget förfallet och avslutar. Leveranser till samma minut slås ihop
 * med ett deduplicerings-id (`publish-<unix-minut>`).
 *
 * Utan `QSTASH_TOKEN` eller `APP_URL` (lokalt, test, preview) görs inget
 * nätverksanrop; då gäller lat publicering + dagliga cronen som förut.
 */
import { Client, Receiver } from "@upstash/qstash";

/** Gratisplanens längsta fördröjning. Längre fram tar dagliga cronen det (se scheduledWakeTimes). */
export const QSTASH_MAX_DELAY_MS = 7 * 24 * 60 * 60 * 1000;

/** Marginal efter den schemalagda minuten, så att `scheduled_at <= now` säkert gäller vid leverans. */
export const WAKE_MARGIN_MS = 5_000;

/** Sökvägen QStash levererar till. */
export const PUBLISH_WAKE_PATH = "/api/cron/publish";

export type WakeResult = "queued" | "skipped" | "failed";

/** Det vi behöver av QStash-klienten (bytbart i tester). */
export type WakePublisher = {
  publishJSON(request: {
    url: string;
    method: "POST";
    body: unknown;
    notBefore?: number;
    deduplicationId: string;
    retries?: number;
  }): Promise<unknown>;
};

/** Leveransadressen, `${APP_URL}/api/cron/publish`, eller null när APP_URL saknas. */
export function publishWakeUrl(): string | null {
  const base = process.env.APP_URL?.trim().replace(/\/+$/, "");
  return base ? `${base}${PUBLISH_WAKE_PATH}` : null;
}

/** Avrundar uppåt till hel minut (en exakt hel minut lämnas orörd). */
export function ceilToMinute(at: Date): Date {
  const minute = 60_000;
  return new Date(Math.ceil(at.getTime() / minute) * minute);
}

/**
 * Leveranstiden för ett utkast schemalagt till `at`: slutet av minuten + marginal.
 * Alla utkast inom samma minut täcks av samma leverans (samma deduplicerings-id).
 */
export function wakeTime(at: Date): Date {
  return new Date(ceilToMinute(at).getTime() + WAKE_MARGIN_MS);
}

function defaultPublisher(token: string): WakePublisher {
  // QSTASH_URL kan sättas av Vercel-integrationen (regionspecifik); annars SDK:ns standard.
  const baseUrl = process.env.QSTASH_URL?.trim() || undefined;
  const client = new Client({
    token,
    ...(baseUrl ? { baseUrl } : {}),
    // Aldrig SDK:ns lokala dev-server av misstag (QSTASH_DEV).
    devMode: false,
    // Panelen väntar på anropet: få och korta omförsök.
    retry: { retries: 2, backoff: (n) => 100 * (n + 1) },
  });
  return { publishJSON: (request) => client.publishJSON(request) };
}

/**
 * Beställer en väckning av `/api/cron/publish` vid `at` (+ marginal).
 *
 * - "skipped": QStash är inte konfigurerat, eller `at` ligger längre fram än
 *   QSTASH_MAX_DELAY_MS (dagliga cronen beställer den när den kommer närmare).
 * - "queued": meddelandet är lagt (eller var redan lagt för samma minut).
 * - "failed": QStash svarade med fel; loggas. Kastar aldrig — schemaläggningen
 *   i panelen får aldrig misslyckas på grund av QStash.
 *
 * `dedupSuffix` ger en egen deduplicering (dagliga cronen, så att en tappad
 * leverans kan beställas om). `publisher`/`now` byts ut i tester.
 */
export async function schedulePublishWake(
  at: Date,
  options: { now?: Date; dedupSuffix?: string; publisher?: WakePublisher } = {},
): Promise<WakeResult> {
  try {
    const token = process.env.QSTASH_TOKEN?.trim();
    const url = publishWakeUrl();
    if (!token || !url) return "skipped";
    if (Number.isNaN(at.getTime())) return "skipped";

    const now = options.now ?? new Date();
    const target = wakeTime(at);
    if (target.getTime() - now.getTime() > QSTASH_MAX_DELAY_MS) return "skipped";

    const minute = Math.floor(ceilToMinute(at).getTime() / 60_000);
    const deduplicationId = `publish-${minute}${options.dedupSuffix ? `-${options.dedupSuffix}` : ""}`;
    const publisher = options.publisher ?? defaultPublisher(token);
    await publisher.publishJSON({
      url,
      method: "POST",
      body: { reason: "scheduled", at: target.toISOString() },
      // Har tiden redan passerat levereras det direkt (ingen notBefore).
      ...(target.getTime() > now.getTime() ? { notBefore: Math.ceil(target.getTime() / 1000) } : {}),
      deduplicationId,
      retries: 3,
    });
    return "queued";
  } catch (err) {
    console.error("qstash: kunde inte beställa väckning för schemalagd publicering", err instanceof Error ? err.message : err);
    return "failed";
  }
}

/**
 * Verifierar `Upstash-Signature` på en leverans. Saknas signeringsnycklarna,
 * signaturen eller stämmer den inte → false (kastar aldrig).
 *
 * Med APP_URL satt kontrolleras även att signaturen gäller just
 * `${APP_URL}/api/cron/publish` (samma adress som publiceringen använder).
 * En signatur kan spelas upp igen inom 5 minuter; det är ofarligt här
 * eftersom en körning bara publicerar det som redan är förfallet.
 */
export async function verifyQstashSignature(request: Request, rawBody: string): Promise<boolean> {
  const currentSigningKey = process.env.QSTASH_CURRENT_SIGNING_KEY?.trim();
  const nextSigningKey = process.env.QSTASH_NEXT_SIGNING_KEY?.trim();
  if (!currentSigningKey || !nextSigningKey) return false;
  const signature = request.headers.get("upstash-signature");
  if (!signature) return false;
  try {
    const receiver = new Receiver({ currentSigningKey, nextSigningKey, devMode: false });
    return await receiver.verify({
      signature,
      body: rawBody,
      url: publishWakeUrl() ?? undefined,
      clockTolerance: 5,
      upstashRegion: request.headers.get("upstash-region") ?? undefined,
    });
  } catch {
    return false;
  }
}
