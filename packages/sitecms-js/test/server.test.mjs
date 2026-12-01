// Webhook-verifiering och de generiska route-handlerna (sitecms-js/server) mot dist/.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { hashIp, verifyWebhook, verifyWebhookDetailed } from "../dist/index.js";
import {
  getPreviewLocale,
  getPreviewToken,
  handlePreview,
  handlePreviewStart,
  handlePreviewStop,
  handleRevalidateWebhook,
  readPreviewState,
} from "../dist/server.js";

const KEY = "sk_test_9f8e7d6c5b4a";
const TOKEN = "scp_hemligtoken_ABC123";
const API = "https://cms.example";

delete process.env.CMS_API_KEY;
delete process.env.CMS_REVALIDATE_SECRET;
delete process.env.CMS_SITE;
delete process.env.CMS_API_URL;

/** Signerar oberoende av paketet (node:crypto). */
function sign(apiKey, timestamp, rawBody) {
  const keyHash = createHash("sha256").update(apiKey, "utf8").digest("hex");
  return createHmac("sha256", Buffer.from(keyHash, "utf8")).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}
const now = () => Math.floor(Date.now() / 1000);
function signedRequest(body, { key = KEY, ts = now() } = {}) {
  return new Request("https://kund.se/api/sitecms/revalidate", {
    method: "POST",
    body,
    headers: { "x-sitecms-timestamp": String(ts), "x-sitecms-signature": `v1=${sign(key, ts, body)}` },
  });
}
const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });
function mockFetch(handler) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init, headers: new Headers(init.headers) });
    return handler(String(url), init);
  };
  fn.calls = calls;
  return fn;
}

// ---------------------------------------------------------------------------
// Webhook + hashIp
// ---------------------------------------------------------------------------

test("verifyWebhook: rätt signatur, fel nyckel, klockfel och legacy-hemlighet", async () => {
  const ts = now();
  const body = JSON.stringify({ event: "content.updated", timestamp: ts });
  const headers = (sig, t = ts) => new Headers({ "x-sitecms-timestamp": String(t), "x-sitecms-signature": sig });
  assert.equal(await verifyWebhook({ rawBody: body, headers: headers(`v1=${sign(KEY, ts, body)}`), apiKey: KEY }), true);
  assert.equal(await verifyWebhook({ rawBody: body, headers: headers(`v1=${sign("annan", ts, body)}`), apiKey: KEY }), false);
  const old = ts - 1000;
  const skew = await verifyWebhookDetailed({ rawBody: body, headers: headers(`v1=${sign(KEY, old, body)}`, old), apiKey: KEY });
  assert.equal(skew.ok, false);
  assert.equal(skew.reason, "timestamp-out-of-range");
  const legacy = JSON.stringify({ secret: "hemligt" });
  assert.equal(await verifyWebhook({ rawBody: legacy, headers: {}, apiKey: "", legacySecret: "hemligt" }), true);
  const none = await verifyWebhookDetailed({ rawBody: body, headers: {}, apiKey: "", legacySecret: "" });
  assert.equal(none.reason, "no-credentials");
});

test("hashIp: SHA-256 hex av salt:ip", async () => {
  assert.equal(await hashIp(" 1.2.3.4 ", "salt"), createHash("sha256").update("salt:1.2.3.4").digest("hex"));
});

// ---------------------------------------------------------------------------
// handleRevalidateWebhook
// ---------------------------------------------------------------------------

test("handleRevalidateWebhook: 500 utan nyckel, 401 vid fel signatur, 200 + onRevalidate utan secret", async () => {
  const none = await handleRevalidateWebhook(signedRequest("{}"));
  assert.equal(none.status, 500);
  assert.match((await none.json()).error, /CMS_API_KEY saknas/);

  let called = 0;
  const wrong = await handleRevalidateWebhook(signedRequest("{}", { key: "annan" }), { apiKey: KEY, onRevalidate: () => called++ });
  assert.equal(wrong.status, 401);
  assert.deepEqual(await wrong.json(), {
    revalidated: false,
    error: "Ogiltig signatur eller hemlighet (kontrollera CMS_API_KEY).",
    reason: "invalid-signature",
  });
  assert.equal(called, 0);

  const skewed = await handleRevalidateWebhook(signedRequest("{}", { ts: now() - 1000 }), { apiKey: KEY });
  assert.equal(skewed.status, 401);
  assert.match((await skewed.json()).error, /klocka/);

  const payloads = [];
  const body = JSON.stringify({ event: "content.updated", site: "kund", secret: "hemligt" });
  const ok = await handleRevalidateWebhook(signedRequest(body), {
    apiKey: KEY,
    onRevalidate: async (payload, verification) => payloads.push({ payload, method: verification.method }),
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get("content-type"), "application/json");
  const okBody = await ok.json();
  assert.equal(okBody.revalidated, true);
  assert.equal(typeof okBody.now, "number");
  assert.deepEqual(payloads, [{ payload: { event: "content.updated", site: "kund" }, method: "signature" }], "secret skickas aldrig vidare");

  // Legacy-hemlighet från miljön.
  process.env.CMS_REVALIDATE_SECRET = "hemligt";
  try {
    const legacy = await handleRevalidateWebhook(new Request("https://kund.se/x", { method: "POST", body }));
    assert.equal(legacy.status, 200);
  } finally {
    delete process.env.CMS_REVALIDATE_SECRET;
  }

  // Fel i onRevalidate skickas vidare (ramverket svarar 500).
  await assert.rejects(
    () => handleRevalidateWebhook(signedRequest("{}"), { apiKey: KEY, onRevalidate: () => Promise.reject(new Error("purge failed")) }),
    /purge failed/,
  );
});

// ---------------------------------------------------------------------------
// Förhandsgranskning
// ---------------------------------------------------------------------------

test("handlePreviewStart: verifierar token, sätter partitioned cookies och 307 till sanerad path", async () => {
  const fetch = mockFetch(() => json(200, { ok: true, expiresAt: "2026-12-01T00:00:00.000Z", panelOrigin: "https://sitecms.se" }));
  const res = await handlePreviewStart(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=/om-oss?x=1`), {
    apiKey: KEY,
    apiUrl: API,
    fetch,
  });
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "/om-oss?x=1");
  assert.match(res.headers.get("cache-control"), /no-store/);
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.equal(fetch.calls[0].url, `${API}/api/v1/site/preview`);
  assert.equal(fetch.calls[0].headers.get("x-sitecms-preview"), TOKEN);
  assert.deepEqual(res.headers.getSetCookie(), [
    `sitecms_preview=${TOKEN}; Path=/; Max-Age=7200; HttpOnly; Secure; SameSite=None; Partitioned`,
    "sitecms_preview_origin=https%3A%2F%2Fsitecms.se; Path=/; Max-Age=7200; HttpOnly; Secure; SameSite=None; Partitioned",
  ]);

  // http://localhost → Lax utan Secure/Partitioned; slug-route; öppen redirect stoppas.
  const local = await handlePreviewStart(new Request(`http://localhost:4321/api/sitecms/preview?token=${TOKEN}&path=//evil.se`), {
    apiKey: KEY,
    apiUrl: API,
    site: "kund",
    fetch,
  });
  assert.equal(local.headers.get("location"), "/");
  assert.equal(fetch.calls[1].url, `${API}/api/v1/sites/kund/preview`);
  for (const cookie of local.headers.getSetCookie()) {
    assert.match(cookie, /SameSite=Lax$/);
    assert.doesNotMatch(cookie, /Secure|Partitioned/);
  }
});

test("handlePreviewStart: fel → svensk HTML (401/500), token ekas inte, inga cookies", async () => {
  for (const [reply, status, re] of [
    [() => json(401, { code: "preview_invalid" }), 401, /gått ut eller är ogiltig/],
    [() => json(503, {}), 401, /gick inte att nå/],
    [() => Promise.reject(new TypeError("fetch failed")), 401, /gick inte att nå/],
    [() => json(200, { ok: true, panelOrigin: "https://sitecms.se/admin" }), 401, /gått ut eller är ogiltig/],
  ]) {
    const res = await handlePreviewStart(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`), {
      apiKey: KEY,
      apiUrl: API,
      fetch: mockFetch(reply),
    });
    assert.equal(res.status, status);
    assert.match(res.headers.get("content-type"), /^text\/html/);
    const html = await res.text();
    assert.match(html, re);
    assert.ok(!html.includes(TOKEN));
    assert.deepEqual(res.headers.getSetCookie(), []);
  }
  const fetch = mockFetch(() => json(200, {}));
  const noToken = await handlePreviewStart(new Request("https://kund.se/api/sitecms/preview?token=%20"), { apiKey: KEY, fetch });
  assert.equal(noToken.status, 401);
  const noKey = await handlePreviewStart(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`), { apiKey: "", fetch });
  assert.equal(noKey.status, 500);
  assert.match(await noKey.text(), /CMS_API_KEY saknas/);
  assert.equal(fetch.calls.length, 0);
});

test("handlePreviewStop/handlePreview: rensar cookies med samma attribut; dispatch på ?disable", async () => {
  const stop = handlePreviewStop(new Request("https://kund.se/api/sitecms/preview?disable=1&path=/om-oss"));
  assert.equal(stop.status, 307);
  assert.equal(stop.headers.get("location"), "/om-oss");
  const cookies = stop.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  for (const cookie of cookies) {
    assert.match(cookie, /^sitecms_preview(_origin)?=; Path=\/; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; HttpOnly; Secure; SameSite=None; Partitioned$/);
  }
  const fetch = mockFetch(() => json(500, {}));
  const viaDispatch = await handlePreview(new Request("https://kund.se/api/sitecms/preview?disable=1"), { apiKey: KEY, fetch });
  assert.equal(viaDispatch.status, 307);
  assert.equal(fetch.calls.length, 0);
});

test("readPreviewState/getPreviewToken: från Cookie-headern", () => {
  const cookie = `a=1; sitecms_preview=${TOKEN}; sitecms_preview_origin=https%3A%2F%2Fsitecms.se`;
  const request = new Request("https://kund.se/", { headers: { cookie } });
  assert.deepEqual(readPreviewState(request), { token: TOKEN, panelOrigin: "https://sitecms.se" });
  assert.equal(getPreviewToken(request), TOKEN);
  assert.equal(getPreviewToken(request.headers), TOKEN);
  assert.equal(getPreviewToken(cookie), TOKEN);
  assert.deepEqual(readPreviewState("sitecms_preview=x; sitecms_preview_origin=javascript:alert(1)"), { token: "x", panelOrigin: null });
  assert.equal(getPreviewToken(new Request("https://kund.se/")), null);
  assert.equal(getPreviewToken(null), null);
  assert.equal(getPreviewToken(`sitecms_preview=${"x".repeat(600)}`), null);
});

test("förhandsgranskning på valt språk: ?locale sätter sitecms_preview_locale; utan rensas ett gammalt", async () => {
  const fetch = mockFetch(() => json(200, { ok: true, panelOrigin: "https://sitecms.se" }));
  const res = await handlePreviewStart(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=/&locale=en-GB`), { apiKey: KEY, apiUrl: API, fetch });
  assert.equal(res.status, 307);
  const cookies = res.headers.getSetCookie();
  assert.equal(cookies.length, 3);
  assert.equal(cookies[2], "sitecms_preview_locale=en-GB; Path=/; Max-Age=7200; HttpOnly; Secure; SameSite=None; Partitioned");

  const bad = await handlePreviewStart(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&locale=%3Cscript%3E`), { apiKey: KEY, apiUrl: API, fetch });
  assert.equal(bad.headers.getSetCookie().length, 2, "skräp i locale ignoreras");

  const back = await handlePreviewStart(
    new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`, { headers: { cookie: "sitecms_preview_locale=en" } }),
    { apiKey: KEY, apiUrl: API, fetch },
  );
  assert.match(back.headers.getSetCookie()[2], /^sitecms_preview_locale=; Path=\/; Max-Age=0;/, "tillbaka till standardspråket");

  const stop = handlePreviewStop(new Request("https://kund.se/api/sitecms/preview?disable=1", { headers: { cookie: "sitecms_preview_locale=en" } }));
  assert.equal(stop.headers.getSetCookie().length, 3);

  const request = new Request("https://kund.se/", { headers: { cookie: `sitecms_preview=${TOKEN}; sitecms_preview_locale=en` } });
  assert.deepEqual(readPreviewState(request), { token: TOKEN, panelOrigin: null, locale: "en" });
  assert.equal(getPreviewLocale(request), "en");
  assert.equal(getPreviewLocale(new Request("https://kund.se/", { headers: { cookie: "sitecms_preview_locale=en" } })), null, "bara i förhandsgranskning");
});

test("env-option: handleRevalidateWebhook, handlePreview och verifyPreviewToken läser env vid anropet före process.env", async () => {
  const { verifyPreviewToken } = await import("../dist/preview.js");
  // Revalidate: nyckeln bara i env-källan (ingen process.env).
  const ok = await handleRevalidateWebhook(signedRequest("{}"), { env: { CMS_API_KEY: KEY } });
  assert.equal(ok.status, 200);
  const viaFn = await handleRevalidateWebhook(signedRequest("{}"), { env: (name) => (name === "CMS_API_KEY" ? KEY : undefined) });
  assert.equal(viaFn.status, 200);
  const legacy = await handleRevalidateWebhook(new Request("https://kund.se/x", { method: "POST", body: JSON.stringify({ secret: "s" }) }), {
    env: { CMS_REVALIDATE_SECRET: "s" },
  });
  assert.equal(legacy.status, 200);
  // Explicit apiKey går före env.
  const explicit = await handleRevalidateWebhook(signedRequest("{}"), { apiKey: "annan", env: { CMS_API_KEY: KEY } });
  assert.equal(explicit.status, 401);

  // Preview: nyckel, adress och slug ur env (CMS_SITE används när apiKey inte anges uttryckligen).
  const fetch = mockFetch(() => json(200, { ok: true, expiresAt: null, panelOrigin: "https://sitecms.se" }));
  const env = { CMS_API_KEY: KEY, CMS_API_URL: API, CMS_SITE: "kund" };
  const res = await handlePreview(new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=/`), { env, fetch });
  assert.equal(res.status, 307);
  assert.equal(fetch.calls[0].url, `${API}/api/v1/sites/kund/preview`);
  assert.equal(fetch.calls[0].headers.get("x-api-key"), KEY);
  const keyRoute = await verifyPreviewToken(TOKEN, { apiKey: KEY, env, fetch });
  assert.equal(keyRoute.ok, true);
  assert.equal(fetch.calls[1].url, `${API}/api/v1/site/preview`, "uttrycklig apiKey → CMS_SITE läses inte");
  const none = await verifyPreviewToken(TOKEN, { env: {}, fetch });
  assert.deepEqual([none.ok, none.status], [false, 500]);

  // Värdena läses vid varje anrop, inte när handlern skapas.
  const late = {};
  const lazy = (request) => handleRevalidateWebhook(request, { env: late });
  assert.equal((await lazy(signedRequest("{}"))).status, 500);
  late.CMS_API_KEY = KEY;
  assert.equal((await lazy(signedRequest("{}"))).status, 200);
});
