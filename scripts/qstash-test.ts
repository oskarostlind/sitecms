/**
 * npm run test:qstash — lib/qstash.ts (händelsestyrd schemalagd publicering)
 * utan nätverk: klienten byts ut, och där den riktiga SDK:n körs är global
 * fetch ersatt med en fångare. Signaturerna byggs lokalt (HS256 som QStash).
 */
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import {
  ceilToMinute,
  PUBLISH_WAKE_PATH,
  QSTASH_MAX_DELAY_MS,
  schedulePublishWake,
  verifyQstashSignature,
  wakeTime,
  WAKE_MARGIN_MS,
  type WakePublisher,
} from "../lib/qstash";

const ENV_KEYS = ["QSTASH_TOKEN", "QSTASH_URL", "APP_URL", "QSTASH_CURRENT_SIGNING_KEY", "QSTASH_NEXT_SIGNING_KEY", "QSTASH_DEV"] as const;

function setEnv(values: Partial<Record<(typeof ENV_KEYS)[number], string>>): void {
  for (const key of ENV_KEYS) delete process.env[key];
  Object.assign(process.env, values);
}

type Captured = Parameters<WakePublisher["publishJSON"]>[0];
function capturing(): { publisher: WakePublisher; calls: Captured[] } {
  const calls: Captured[] = [];
  return { calls, publisher: { publishJSON: async (req) => void calls.push(req) } };
}

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

/** En QStash-liknande signatur: HS256-JWT med iss "Upstash", sub = URL, body = sha256(body). */
function sign(key: string, url: string, body: string, nowSec = Math.floor(Date.now() / 1000)): string {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({
      iss: "Upstash",
      sub: url,
      exp: nowSec + 300,
      nbf: nowSec,
      iat: nowSec,
      jti: "jwt_test",
      body: createHash("sha256").update(body).digest("base64url"),
    }),
  );
  const sig = createHmac("sha256", key).update(`${header}.${payload}`).digest("base64url");
  return `${header}.${payload}.${sig}`;
}

async function main(): Promise<void> {
  const realFetch = globalThis.fetch;
  const originalError = console.error;
  let fetchCalls = 0;
  // Inget test får nå nätverket.
  globalThis.fetch = (async () => {
    fetchCalls += 1;
    throw new Error("nätverk i test");
  }) as typeof fetch;

  try {
    const now = new Date("2026-12-01T10:00:00.000Z");
    const at = new Date("2026-12-01T12:30:20.000Z");

    // --- Rena hjälpare ---------------------------------------------------
    assert.equal(ceilToMinute(new Date("2026-12-01T12:30:00.000Z")).toISOString(), "2026-12-01T12:30:00.000Z");
    assert.equal(ceilToMinute(at).toISOString(), "2026-12-01T12:31:00.000Z");
    assert.equal(wakeTime(at).getTime(), new Date("2026-12-01T12:31:00.000Z").getTime() + WAKE_MARGIN_MS);
    assert.ok(WAKE_MARGIN_MS >= 1000);

    // --- "skipped" utan konfiguration (inget nätverk) -------------------
    {
      const { publisher, calls } = capturing();
      setEnv({ APP_URL: "https://sitecms.se" });
      assert.equal(await schedulePublishWake(at, { now, publisher }), "skipped", "utan QSTASH_TOKEN");
      setEnv({ QSTASH_TOKEN: "tok" });
      assert.equal(await schedulePublishWake(at, { now, publisher }), "skipped", "utan APP_URL");
      setEnv({ QSTASH_TOKEN: "  ", APP_URL: "https://sitecms.se" });
      assert.equal(await schedulePublishWake(at, { now, publisher }), "skipped", "tom token");
      setEnv({});
      assert.equal(await schedulePublishWake(at, { now }), "skipped", "standardklienten utan env");
      assert.equal(calls.length, 0);
      assert.equal(fetchCalls, 0);
    }

    // --- "skipped" längre fram än 7 dagar ---------------------------------
    {
      const { publisher, calls } = capturing();
      setEnv({ QSTASH_TOKEN: "tok", APP_URL: "https://sitecms.se" });
      const far = new Date(now.getTime() + QSTASH_MAX_DELAY_MS + 60_000);
      assert.equal(await schedulePublishWake(far, { now, publisher }), "skipped");
      assert.equal(calls.length, 0);
      // Precis innanför gränsen (inkl. marginal) köas.
      const edge = new Date(now.getTime() + QSTASH_MAX_DELAY_MS - 60_000);
      assert.equal(await schedulePublishWake(edge, { now, publisher }), "queued");
      assert.equal(calls.length, 1);
    }

    // --- Rätt URL, tid och deduplicering vid köning -----------------------
    {
      const { publisher, calls } = capturing();
      setEnv({ QSTASH_TOKEN: "tok", APP_URL: "https://sitecms.se/" });
      assert.equal(await schedulePublishWake(at, { now, publisher }), "queued");
      const req = calls[0];
      assert.equal(req.url, `https://sitecms.se${PUBLISH_WAKE_PATH}`, "APP_URL utan avslutande snedstreck");
      assert.equal(req.method, "POST");
      const expectedSec = Math.ceil((new Date("2026-12-01T12:31:00.000Z").getTime() + WAKE_MARGIN_MS) / 1000);
      assert.equal(req.notBefore, expectedSec, "notBefore i unix-sekunder efter minuten + marginal");
      assert.ok(req.notBefore! * 1000 > at.getTime(), "levereras efter scheduled_at");
      const minute = Math.floor(new Date("2026-12-01T12:31:00.000Z").getTime() / 60_000);
      assert.equal(req.deduplicationId, `publish-${minute}`);
      assert.doesNotMatch(req.deduplicationId, /[:\s]/, "QStash avvisar ':' och mellanslag");

      // Två utkast samma minut → samma deduplicerings-id och samma tid.
      await schedulePublishWake(new Date("2026-12-01T12:30:50.000Z"), { now, publisher });
      assert.equal(calls[1].deduplicationId, req.deduplicationId);
      assert.equal(calls[1].notBefore, req.notBefore);

      // Dagliga cronens egen deduplicering.
      await schedulePublishWake(at, { now, publisher, dedupSuffix: "daily20261201" });
      assert.equal(calls[2].deduplicationId, `publish-${minute}-daily20261201`);

      // Redan passerad tid → levereras direkt (ingen notBefore).
      const past = new Date(now.getTime() - 10 * 60_000);
      assert.equal(await schedulePublishWake(past, { now, publisher }), "queued");
      assert.equal(calls[3].notBefore, undefined);
      assert.equal(fetchCalls, 0);
    }

    // --- Den riktiga SDK:n: HTTP-anropets form (fetch fångas) -------------
    {
      setEnv({ QSTASH_TOKEN: "tok", APP_URL: "https://sitecms.se", QSTASH_URL: "https://qstash-eu-central-1.upstash.io" });
      const seen: { url: string; headers: Headers; body: string }[] = [];
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        seen.push({ url: String(input), headers: new Headers(init?.headers), body: String(init?.body ?? "") });
        return new Response(JSON.stringify({ messageId: "msg_test" }), { status: 201, headers: { "content-type": "application/json" } });
      }) as typeof fetch;
      assert.equal(await schedulePublishWake(at, { now }), "queued");
      assert.equal(seen.length, 1);
      const sent = seen[0];
      assert.ok(sent.url.startsWith("https://qstash-eu-central-1.upstash.io/v2/publish/"), `QSTASH_URL respekteras: ${sent.url}`);
      assert.ok(sent.url.endsWith(`https://sitecms.se${PUBLISH_WAKE_PATH}`), sent.url);
      assert.equal(sent.headers.get("authorization"), "Bearer tok");
      assert.equal(sent.headers.get("upstash-method"), "POST");
      assert.equal(sent.headers.get("upstash-not-before"), String(Math.ceil(wakeTime(at).getTime() / 1000)));
      assert.match(sent.headers.get("upstash-deduplication-id") ?? "", /^publish-\d+$/);
      assert.deepEqual(JSON.parse(sent.body), { reason: "scheduled", at: wakeTime(at).toISOString() });
    }

    // --- "failed" när klienten kastar (och vid HTTP-fel från SDK:n) -------
    {
      const logged: unknown[] = [];
      console.error = (...args: unknown[]) => void logged.push(args);
      setEnv({ QSTASH_TOKEN: "tok", APP_URL: "https://sitecms.se" });
      const throwing: WakePublisher = {
        publishJSON: async () => {
          throw new Error("QStash nere");
        },
      };
      assert.equal(await schedulePublishWake(at, { now, publisher: throwing }), "failed");
      const sync: WakePublisher = {
        publishJSON: () => {
          throw new Error("synkront fel");
        },
      };
      assert.equal(await schedulePublishWake(at, { now, publisher: sync }), "failed");

      globalThis.fetch = (async () => new Response("unauthorized", { status: 401 })) as typeof fetch;
      assert.equal(await schedulePublishWake(at, { now }), "failed", "SDK:n med 401 från QStash");
      assert.equal(await schedulePublishWake(new Date("ogiltigt"), { now }), "skipped");
      console.error = originalError;
      assert.ok(logged.length >= 3, "felen loggas");
    }

    // --- Signaturverifiering ----------------------------------------------
    {
      const url = `https://sitecms.se${PUBLISH_WAKE_PATH}`;
      const body = JSON.stringify({ reason: "scheduled", at: "2026-12-01T12:31:05.000Z" });
      const req = (signature?: string) =>
        new Request(url, { method: "POST", body, headers: signature ? { "Upstash-Signature": signature } : {} });

      setEnv({ APP_URL: "https://sitecms.se" });
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body)), body), false, "utan nycklar");
      setEnv({ APP_URL: "https://sitecms.se", QSTASH_CURRENT_SIGNING_KEY: "cur" });
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body)), body), false, "bara en nyckel");

      setEnv({ APP_URL: "https://sitecms.se", QSTASH_CURRENT_SIGNING_KEY: "cur", QSTASH_NEXT_SIGNING_KEY: "next" });
      assert.equal(await verifyQstashSignature(req(), body), false, "saknad signatur");
      assert.equal(await verifyQstashSignature(req("skräp"), body), false, "trasig signatur");
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body)), body), true, "aktuell nyckel");
      assert.equal(await verifyQstashSignature(req(sign("next", url, body)), body), true, "nästa nyckel (rotation)");
      assert.equal(await verifyQstashSignature(req(sign("annan", url, body)), body), false, "fel nyckel");
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body)), body + " "), false, "ändrad body");
      assert.equal(
        await verifyQstashSignature(req(sign("cur", "https://sitecms.se/api/cron/daily", body)), body),
        false,
        "signatur för en annan adress",
      );
      const old = Math.floor(Date.now() / 1000) - 3600;
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body, old)), body), false, "utgången signatur");
      // QSTASH_DEV får aldrig slå på SDK:ns dev-nycklar.
      process.env.QSTASH_DEV = "true";
      assert.equal(await verifyQstashSignature(req(sign("cur", url, body)), body), true, "devMode: false gäller");
    }
  } finally {
    globalThis.fetch = realFetch;
    console.error = originalError;
    setEnv({});
  }

  console.log("qstash: alla tester gick igenom");
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
