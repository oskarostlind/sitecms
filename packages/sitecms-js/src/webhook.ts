/**
 * Verifiering av sitecms webhook (x-sitecms-signature), revalidate-hemligheten
 * och `hashIp`. Web Crypto — fungerar i Node 18+, Deno, Bun och Edge.
 */
import { env, subtleCrypto, toHex } from "./env.js";

/**
 * Saltad SHA-256 (hex) av avsändarens IP för `ipHash` — så att alla sajter
 * hashar på samma sätt och sitecms kan rate-limita utan att se IP-adressen.
 * Saltet är en hemlighet per sajt (t.ex. miljövariabeln `CMS_IP_SALT`); byt
 * salt och gamla hashar blir värdelösa.
 *
 *   const ipHash = await hashIp(ip, process.env.CMS_IP_SALT!);
 */
export async function hashIp(ip: string, salt: string): Promise<string> {
  const value = `${String(salt ?? "")}:${String(ip ?? "").trim()}`;
  const digest = await subtleCrypto().digest("SHA-256", new TextEncoder().encode(value));
  return toHex(digest);
}

/** Jämför revalidate-hemligheten i konstant tid via SHA-256 (Web Crypto). */
export async function verifyRevalidateSecret(received: unknown, expected: string | undefined): Promise<boolean> {
  if (typeof received !== "string" || !received || !expected) return false;
  const enc = new TextEncoder();
  const subtle = subtleCrypto();
  const [a, b] = await Promise.all([
    subtle.digest("SHA-256", enc.encode(received)),
    subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  const va = new Uint8Array(a);
  const vb = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

/** Max avvikelse mellan x-sitecms-timestamp och klockan, i sekunder. */
export const WEBHOOK_TOLERANCE_SECONDS = 300;

export type WebhookHeaders = Headers | Record<string, string | string[] | undefined | null>;

export type VerifyWebhookOptions = {
  /** Exakt den body som togs emot (läs `await request.text()` en gång). */
  rawBody: string | Uint8Array | ArrayBuffer;
  /** Request-headers: ett `Headers`-objekt eller ett vanligt objekt (t.ex. från Express/Node). */
  headers: WebhookHeaders;
  /** Sajtens API-nyckel. Default process.env.CMS_API_KEY. Tom sträng = kontrollera inte signaturen. */
  apiKey?: string;
  /**
   * Äldre revalidate-hemlighet: godkänn även om JSON-bodyns `secret` matchar.
   * Default process.env.CMS_REVALIDATE_SECRET. Tom sträng = stäng av.
   */
  legacySecret?: string;
  /** Default 300 sekunder. */
  toleranceSeconds?: number;
};

function readHeader(headers: WebhookHeaders, name: string): string | null {
  if (typeof (headers as Headers).get === "function") return (headers as Headers).get(name);
  const record = headers as Record<string, string | string[] | undefined | null>;
  for (const [key, value] of Object.entries(record)) {
    if (key.toLowerCase() !== name) continue;
    if (value == null) return null;
    return Array.isArray(value) ? value.join(",") : String(value);
  }
  return null;
}

function toBytes(raw: string | Uint8Array | ArrayBuffer): Uint8Array {
  if (typeof raw === "string") return new TextEncoder().encode(raw);
  return raw instanceof Uint8Array ? raw : new Uint8Array(raw);
}

/** Jämför två strängar i konstant tid (relativt längden). */
function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) | 0) ^ (b.charCodeAt(i) | 0);
  return diff === 0;
}

/** Varför ett webhook-anrop inte godkändes (se `verifyWebhookDetailed`). */
export type WebhookFailureReason =
  /** Varken API-nyckel eller legacy-hemlighet finns att kontrollera mot. */
  | "no-credentials"
  /** Ingen `x-sitecms-signature` (och ingen matchande legacy-hemlighet). */
  | "missing-signature"
  /** `x-sitecms-timestamp` saknas eller är inte ett heltal. */
  | "invalid-timestamp"
  /** Signaturen stämmer men tidsstämpeln ligger utanför toleransen — klockfel eller gammalt anrop. */
  | "timestamp-out-of-range"
  /** Signaturen stämmer inte (fel nyckel eller ändrad body), och ingen legacy-hemlighet matchade. */
  | "invalid-signature";

export type WebhookVerification =
  | { ok: true; method: "signature" | "secret" }
  | {
      ok: false;
      reason: WebhookFailureReason;
      /** Kort förklaring på svenska, lämplig att skicka tillbaka i felsvaret. */
      message: string;
      /** Vid "timestamp-out-of-range": mottagarens klocka minus tidsstämpeln, i sekunder. */
      skewSeconds?: number;
    };

function formatTolerance(seconds: number): string {
  return seconds % 60 === 0 ? `±${seconds / 60} min` : `±${seconds} s`;
}

/**
 * Som `verifyWebhook`, men returnerar även orsaken när anropet inte godkänns.
 *
 *   const result = await verifyWebhookDetailed({ rawBody, headers: request.headers });
 *   if (!result.ok) return Response.json({ error: result.message }, { status: 401 });
 */
export async function verifyWebhookDetailed(options: VerifyWebhookOptions): Promise<WebhookVerification> {
  const apiKey = (options.apiKey ?? env("CMS_API_KEY")).trim();
  const legacySecret = (options.legacySecret ?? env("CMS_REVALIDATE_SECRET")).trim();
  const tolerance = options.toleranceSeconds ?? WEBHOOK_TOLERANCE_SECONDS;
  const raw = toBytes(options.rawBody);

  let failure: Exclude<WebhookVerification, { ok: true }> | null = null;

  if (apiKey) {
    const signature = readHeader(options.headers, "x-sitecms-signature");
    const timestamp = readHeader(options.headers, "x-sitecms-timestamp")?.trim() ?? "";
    const nowSeconds = Math.floor(Date.now() / 1000);
    if (!signature) {
      failure = { ok: false, reason: "missing-signature", message: "Anropet saknar signatur (x-sitecms-signature)." };
    } else if (!/^\d{1,15}$/.test(timestamp)) {
      failure = { ok: false, reason: "invalid-timestamp", message: "Anropet saknar giltig tidsstämpel (x-sitecms-timestamp)." };
    } else {
      // Signaturen kontrolleras även när tidsstämpeln ligger utanför fönstret,
      // så att ett klockfel kan skiljas från fel nyckel. Godkänns ändå inte.
      const skew = nowSeconds - Number(timestamp);
      const subtle = subtleCrypto();
      const enc = new TextEncoder();
      const keyHash = toHex(await subtle.digest("SHA-256", enc.encode(apiKey)));
      const hmacKey = await subtle.importKey("raw", enc.encode(keyHash), { name: "HMAC", hash: "SHA-256" }, false, [
        "sign",
      ]);
      const prefix = enc.encode(`${timestamp}.`);
      const message = new Uint8Array(prefix.length + raw.length);
      message.set(prefix, 0);
      message.set(raw, prefix.length);
      const expected = toHex(await subtle.sign("HMAC", hmacKey, message));

      let match = false;
      for (const part of signature.split(",")) {
        const entry = part.trim();
        if (!entry.startsWith("v1=")) continue;
        // Gå igenom alla poster utan att avbryta tidigt.
        if (safeEqual(entry.slice(3).trim().toLowerCase(), expected)) match = true;
      }
      if (match && Math.abs(skew) <= tolerance) return { ok: true, method: "signature" };
      failure = match
        ? {
            ok: false,
            reason: "timestamp-out-of-range",
            skewSeconds: skew,
            message:
              `Signaturen stämmer, men tidsstämpeln ligger utanför ${formatTolerance(tolerance)} ` +
              `(kundsajtens klocka avviker ${Math.abs(skew)} s från sitecms) — kontrollera serverns klocka.`,
          }
        : { ok: false, reason: "invalid-signature", message: "Ogiltig signatur (kontrollera CMS_API_KEY)." };
    }
  }

  if (legacySecret) {
    let body: unknown = null;
    try {
      body = JSON.parse(new TextDecoder().decode(raw));
    } catch {
      body = null;
    }
    const secret = body && typeof body === "object" ? (body as { secret?: unknown }).secret : undefined;
    if (await verifyRevalidateSecret(secret, legacySecret)) return { ok: true, method: "secret" };
    failure ??= { ok: false, reason: "invalid-signature", message: "Fel hemlighet (kontrollera CMS_REVALIDATE_SECRET)." };
  }

  return (
    failure ?? {
      ok: false,
      reason: "no-credentials",
      message: "Varken CMS_API_KEY eller CMS_REVALIDATE_SECRET är satt på kundsajten.",
    }
  );
}

/**
 * Verifierar ett webhook-anrop från sitecms. Godkänt om något av följande gäller:
 * - `x-sitecms-signature` innehåller en `v1=`-signatur som stämmer:
 *   HMAC-SHA256 med nyckeln sha256hex(apiKey) över `${timestamp}.${rawBody}`,
 *   och `x-sitecms-timestamp` ligger inom ±toleranceSeconds från nu.
 * - `legacySecret` är satt och JSON-bodyns `secret` matchar (äldre sajter).
 *
 *   const rawBody = await request.text();
 *   if (!(await verifyWebhook({ rawBody, headers: request.headers }))) return new Response(null, { status: 401 });
 */
export async function verifyWebhook(options: VerifyWebhookOptions): Promise<boolean> {
  return (await verifyWebhookDetailed(options)).ok;
}
