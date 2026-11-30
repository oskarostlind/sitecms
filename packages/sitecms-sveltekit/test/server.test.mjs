// Handlers, hooken och klienten (sitecms-sveltekit/server) mot dist/ med Web Request/Response.
// Inget SvelteKit krävs: handlerna tar bara `{ request, locals, getClientAddress }`.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import {
  cleanIsrPaths,
  configureSitecms,
  createEvents,
  createPreview,
  createRevalidate,
  createSitecmsHandle,
  events,
  isPreview,
  preview,
  previewState,
  revalidate,
  revalidateIsrPaths,
  sitecms,
  sitecmsHandle,
  sitecmsLayoutData,
  triggerDeployHook,
} from "../dist/server.js";
import { resetEnvForTests } from "../dist/env.js";

const KEY = "sk_test_9f8e7d6c5b4a";
const TOKEN = "scp_hemligtoken_ABC123";
const API = "https://cms.example";

for (const name of [
  "CMS_API_KEY",
  "CMS_API_URL",
  "CMS_SITE",
  "CMS_REVALIDATE_SECRET",
  "SITECMS_DEPLOY_HOOK_URL",
  "SITECMS_ISR_BYPASS_TOKEN",
  "SITECMS_ISR_PATHS",
  "SITE_URL",
]) {
  delete process.env[name];
}
beforeEach(() => {
  resetEnvForTests();
});

/** Signerar oberoende av paketet (node:crypto), som sitecms gör. */
function sign(apiKey, timestamp, rawBody) {
  const keyHash = createHash("sha256").update(apiKey, "utf8").digest("hex");
  return createHmac("sha256", Buffer.from(keyHash, "utf8")).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}
const now = () => Math.floor(Date.now() / 1000);
function signedEvent(body, { key = KEY, ts = now(), url = "https://kund.se/api/sitecms/revalidate" } = {}) {
  return {
    request: new Request(url, {
      method: "POST",
      body,
      headers: {
        "content-type": "application/json",
        "x-sitecms-timestamp": String(ts),
        "x-sitecms-signature": `v1=${sign(key, ts, body)}`,
      },
    }),
    locals: {},
  };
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
// revalidate
// ---------------------------------------------------------------------------

test("revalidate: signerat anrop → 200, fel signatur → 401, ingen nyckel → 500", async () => {
  const handler = createRevalidate({ apiKey: KEY });
  const ok = await handler(signedEvent(JSON.stringify({ event: "content.updated" })));
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).revalidated, true);

  const bad = await handler(signedEvent(JSON.stringify({ event: "x" }), { key: "annan" }));
  assert.equal(bad.status, 401);
  assert.equal((await bad.json()).reason, "invalid-signature");

  const noKey = await createRevalidate({ apiKey: "" })(signedEvent("{}"));
  assert.equal(noKey.status, 500);
  assert.match((await noKey.json()).error, /CMS_API_KEY saknas/);
});

test("revalidate: nyckeln läses ur process.env och via configureSitecms({ env })", async () => {
  process.env.CMS_API_KEY = KEY;
  try {
    assert.equal((await revalidate(signedEvent("{}"))).status, 200);
  } finally {
    delete process.env.CMS_API_KEY;
  }
  resetEnvForTests();
  assert.equal((await revalidate(signedEvent("{}"))).status, 500);
  configureSitecms({ env: { CMS_API_KEY: KEY } });
  assert.equal((await revalidate(signedEvent("{}"))).status, 200);
});

test("revalidate: onRevalidate får bodyn (utan secret) och ett fel ger ett avvisat anrop", async () => {
  let seen;
  const handler = createRevalidate({
    apiKey: KEY,
    onRevalidate: (payload) => {
      seen = payload;
    },
  });
  await handler(signedEvent(JSON.stringify({ event: "content.updated", site: "kund" })));
  assert.deepEqual({ event: seen.event, site: seen.site }, { event: "content.updated", site: "kund" });

  const failing = createRevalidate({
    apiKey: KEY,
    onRevalidate: () => {
      throw new Error("cachen gick inte att tömma");
    },
  });
  await assert.rejects(() => failing(signedEvent("{}")), /cachen gick inte att tömma/);
});

test("revalidate: deploy hook anropas med POST, fel kastas utan att URL:en avslöjas", async () => {
  const secretUrl = "https://api.netlify.com/build_hooks/hemlig123";
  const okFetch = mockFetch(() => new Response("{}", { status: 200 }));
  const res = await createRevalidate({ apiKey: KEY, deployHookUrl: secretUrl, fetch: okFetch })(signedEvent("{}"));
  assert.equal(res.status, 200);
  assert.equal(okFetch.calls.length, 1);
  assert.equal(okFetch.calls[0].url, secretUrl);
  assert.equal(okFetch.calls[0].init.method, "POST");

  // Via miljövariabeln SITECMS_DEPLOY_HOOK_URL.
  const envFetch = mockFetch(() => new Response("{}", { status: 200 }));
  await createRevalidate({ apiKey: KEY, env: { SITECMS_DEPLOY_HOOK_URL: secretUrl }, fetch: envFetch })(signedEvent("{}"));
  assert.equal(envFetch.calls[0].url, secretUrl);

  const failFetch = mockFetch(() => new Response("nej", { status: 500 }));
  await assert.rejects(
    () => createRevalidate({ apiKey: KEY, deployHookUrl: secretUrl, fetch: failFetch })(signedEvent("{}")),
    (error) => /HTTP 500/.test(error.message) && !error.message.includes("hemlig123"),
  );
  const netFetch = mockFetch(() => {
    throw new TypeError("fetch failed: https://api.netlify.com/build_hooks/hemlig123");
  });
  await assert.rejects(
    () => triggerDeployHook(secretUrl, netFetch),
    (error) => /gick inte att nå/.test(error.message) && !error.message.includes("hemlig123"),
  );
  await assert.rejects(() => triggerDeployHook("ftp://x"), /http\(s\)/);
  await assert.rejects(() => triggerDeployHook("inte en url"), /giltig URL/);
});

test("revalidate: Vercel ISR — GET med x-prerender-revalidate per sökväg, fel kastas", async () => {
  const fetchMock = mockFetch(() => new Response("", { status: 200 }));
  await createRevalidate({
    apiKey: KEY,
    isr: { bypassToken: "t".repeat(32), paths: ["/", "/tjanster", "//evil.se", "/ok?x=1"] },
    fetch: fetchMock,
  })(signedEvent("{}", { url: "https://kund.se/api/sitecms/revalidate" }));
  assert.deepEqual(
    fetchMock.calls.map((c) => c.url).sort(),
    ["https://kund.se/", "https://kund.se/ok?x=1", "https://kund.se/tjanster"],
    "ursprunget är webhookens egen origin; //evil.se filtreras bort",
  );
  for (const call of fetchMock.calls) {
    assert.equal(call.init.method, "GET");
    assert.equal(call.headers.get("x-prerender-revalidate"), "t".repeat(32));
  }

  // Env: token, sökvägar och SITE_URL.
  const envFetch = mockFetch(() => new Response("", { status: 307 }));
  await createRevalidate({
    apiKey: KEY,
    env: { SITECMS_ISR_BYPASS_TOKEN: "x".repeat(32), SITECMS_ISR_PATHS: "/, /nyheter", SITE_URL: "https://www.kund.se" },
    fetch: envFetch,
  })(signedEvent("{}"));
  assert.deepEqual(envFetch.calls.map((c) => c.url).sort(), ["https://www.kund.se/", "https://www.kund.se/nyheter"]);

  // Utan sökvägar: "/".
  const defFetch = mockFetch(() => new Response("", { status: 200 }));
  await createRevalidate({ apiKey: KEY, env: { SITECMS_ISR_BYPASS_TOKEN: "x".repeat(32) }, fetch: defFetch })(signedEvent("{}"));
  assert.deepEqual(defFetch.calls.map((c) => c.url), ["https://kund.se/"]);

  // isr: false stänger av trots env.
  const offFetch = mockFetch(() => new Response("", { status: 200 }));
  await createRevalidate({ apiKey: KEY, isr: false, env: { SITECMS_ISR_BYPASS_TOKEN: "x".repeat(32) }, fetch: offFetch })(signedEvent("{}"));
  assert.equal(offFetch.calls.length, 0);

  const failFetch = mockFetch((url) => new Response("", { status: url.endsWith("/tjanster") ? 404 : 200 }));
  await assert.rejects(() => revalidateIsrPaths("https://kund.se", ["/", "/tjanster"], "t".repeat(32), failFetch), /\/tjanster/);
  assert.deepEqual(cleanIsrPaths(" /a , b,/\\x,/a,/b "), ["/a", "/b"]);
});

// ---------------------------------------------------------------------------
// events
// ---------------------------------------------------------------------------

function eventsRequest(body = { p: "/om-oss", r: "https://www.google.com/" }, headers = {}) {
  return new Request("https://kund.se/api/sitecms/events", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "text/plain;charset=UTF-8", "user-agent": "Mozilla/5.0 Test", ...headers },
  });
}

test("events: vidarebefordras med x-api-key och IP från getClientAddress, svarar 204", async () => {
  const fetchMock = mockFetch(() => new Response(null, { status: 204 }));
  const handler = createEvents({ fetch: fetchMock, env: { CMS_API_KEY: KEY, CMS_API_URL: API } });
  const res = await handler({ request: eventsRequest(), getClientAddress: () => "203.0.113.7" });
  assert.equal(res.status, 204);
  assert.equal(fetchMock.calls.length, 1);
  const call = fetchMock.calls[0];
  assert.equal(call.url, `${API}/api/v1/site/events`);
  assert.equal(call.headers.get("x-api-key"), KEY);
  const sent = JSON.parse(call.init.body).events[0];
  assert.equal(sent.p, "/om-oss");
  assert.equal(sent.ip, "203.0.113.7");
  assert.equal(sent.ua, "Mozilla/5.0 Test");
  assert.equal(sent.r, "https://www.google.com/");
});

test("events: getClientAddress som kastar (prerender/ okänd adapter) → x-forwarded-for; utan nyckel inget anrop", async () => {
  const fetchMock = mockFetch(() => new Response(null, { status: 204 }));
  const handler = createEvents({ fetch: fetchMock, env: { CMS_API_KEY: KEY, CMS_API_URL: API } });
  const res = await handler({
    request: eventsRequest(undefined, { "x-forwarded-for": "198.51.100.9, 10.0.0.1" }),
    getClientAddress: () => {
      throw new Error("Could not determine clientAddress");
    },
  });
  assert.equal(res.status, 204);
  assert.equal(JSON.parse(fetchMock.calls[0].init.body).events[0].ip, "198.51.100.9");

  const none = mockFetch(() => new Response(null, { status: 204 }));
  const res2 = await createEvents({ fetch: none, env: {} })({ request: eventsRequest() });
  assert.equal(res2.status, 204);
  assert.equal(none.calls.length, 0);

  // Standardexporten svarar 204 även med trasig body.
  const bad = await events({ request: new Request("https://kund.se/api/sitecms/events", { method: "POST", body: "inte json" }) });
  assert.equal(bad.status, 204);
});

test("events: sitecms som svarar fel ger ändå 204 till webbläsaren", async () => {
  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const fetchMock = mockFetch(() => new Response("{}", { status: 500 }));
    const res = await createEvents({ fetch: fetchMock, env: { CMS_API_KEY: KEY } })({ request: eventsRequest() });
    assert.equal(res.status, 204);
  } finally {
    console.warn = origWarn;
  }
});

// ---------------------------------------------------------------------------
// preview
// ---------------------------------------------------------------------------

function previewFetch() {
  return mockFetch((url) =>
    url.endsWith("/preview") ? json(200, { ok: true, panelOrigin: "https://sitecms.se", expiresAt: "2099-01-01T00:00:00Z" }) : json(404, {}),
  );
}

test("preview: giltig token → 307 med cookies, ogiltig → 401, aldrig token i svaret", async () => {
  const fetchMock = previewFetch();
  const handler = createPreview({ fetch: fetchMock, env: { CMS_API_KEY: KEY, CMS_API_URL: API } });
  const res = await handler({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=/om-oss`) });
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "/om-oss");
  const cookies = res.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.match(cookies[0], /^sitecms_preview=scp_hemligtoken_ABC123; Path=\/; Max-Age=7200; HttpOnly; Secure; SameSite=None; Partitioned$/);
  assert.match(cookies[1], /^sitecms_preview_origin=https%3A%2F%2Fsitecms\.se;/);
  assert.equal(fetchMock.calls[0].url, `${API}/api/v1/site/preview`);
  assert.equal(fetchMock.calls[0].headers.get("x-sitecms-preview"), TOKEN);

  const rejecting = createPreview({ fetch: mockFetch(() => json(401, { error: "nej" })), env: { CMS_API_KEY: KEY } });
  const denied = await rejecting({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`) });
  assert.equal(denied.status, 401);
  assert.doesNotMatch(await denied.text(), /scp_hemligtoken/);

  // Öppen redirect stoppas.
  const evil = await handler({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=//evil.se`) });
  assert.equal(evil.headers.get("location"), "/");
});

test("preview: ?disable=1 rensar cookies; Vercel ISR-bypass läggs som __prerender_bypass", async () => {
  const bypass = "b".repeat(32);
  const handler = createPreview({ fetch: previewFetch(), env: { CMS_API_KEY: KEY }, isrBypassToken: bypass });
  const start = await handler({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`) });
  const names = start.headers.getSetCookie().map((c) => c.split("=")[0]);
  assert.deepEqual(names, ["sitecms_preview", "sitecms_preview_origin", "__prerender_bypass"]);
  assert.match(start.headers.getSetCookie()[2], new RegExp(`^__prerender_bypass=${bypass}; Path=/; Max-Age=7200; HttpOnly; Secure; SameSite=None; Partitioned$`));

  const stop = await handler({ request: new Request("https://kund.se/api/sitecms/preview?disable=1&path=/") });
  assert.equal(stop.status, 307);
  const cleared = stop.headers.getSetCookie();
  assert.equal(cleared.length, 3);
  assert.ok(cleared.every((c) => /Max-Age=0/.test(c)));

  // Ingen bypass-cookie när token avvisas eller token saknas i konfigurationen.
  const rejected = await createPreview({ fetch: mockFetch(() => json(401, {})), env: { CMS_API_KEY: KEY }, isrBypassToken: bypass })({
    request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`),
  });
  assert.equal(rejected.headers.getSetCookie().length, 0);
  const noKey = await preview({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}`) });
  assert.equal(noKey.status, 500, "CMS_API_KEY saknas");
});

test("preview: lokalt http → lax-cookies utan Secure", async () => {
  const handler = createPreview({ fetch: previewFetch(), env: { CMS_API_KEY: KEY } });
  const res = await handler({ request: new Request(`http://localhost:5173/api/sitecms/preview?token=${TOKEN}`) });
  assert.equal(res.status, 307);
  assert.match(res.headers.getSetCookie()[0], /SameSite=Lax$/);
  assert.doesNotMatch(res.headers.getSetCookie()[0], /Secure|Partitioned/);
});

// ---------------------------------------------------------------------------
// sitecmsHandle
// ---------------------------------------------------------------------------

function html(headers = {}) {
  return new Response("<html></html>", { status: 200, headers: { "content-type": "text/html; charset=utf-8", ...headers } });
}
function hookEvent(cookie) {
  return { request: new Request("https://kund.se/", { headers: cookie ? { cookie } : {} }), locals: {} };
}
const PREVIEW_COOKIES = `sitecms_preview=${TOKEN}; sitecms_preview_origin=${encodeURIComponent("https://sitecms.se")}`;

test("sitecmsHandle: sätter locals och frame-ancestors på HTML (inte på JSON), tar bort X-Frame-Options", async () => {
  const event = hookEvent(PREVIEW_COOKIES);
  const res = await sitecmsHandle({ event, resolve: async () => html({ "x-frame-options": "SAMEORIGIN" }) });
  assert.deepEqual(event.locals.sitecmsPreview, { token: TOKEN, panelOrigin: "https://sitecms.se" });
  assert.equal(res.headers.get("content-security-policy"), "frame-ancestors 'self' https://sitecms.se https://www.sitecms.se");
  assert.equal(res.headers.get("x-frame-options"), null);

  const plain = hookEvent();
  const jsonRes = await sitecmsHandle({ event: plain, resolve: async () => json(200, {}) });
  assert.equal(plain.locals.sitecmsPreview, null);
  assert.equal(jsonRes.headers.get("content-security-policy"), null);
});

test("sitecmsHandle: panelens origin följer CMS_API_URL; egen CSP kompletteras, egen frame-ancestors lämnas", async () => {
  const handle = createSitecmsHandle({ env: { CMS_API_URL: "http://localhost:3000/" } });
  const res = await handle({ event: hookEvent(), resolve: async () => html() });
  assert.equal(res.headers.get("content-security-policy"), "frame-ancestors 'self' http://localhost:3000 https://www.sitecms.se");

  const merged = await sitecmsHandle({ event: hookEvent(), resolve: async () => html({ "content-security-policy": "default-src 'self'" }) });
  assert.equal(merged.headers.get("content-security-policy"), "default-src 'self'; frame-ancestors 'self' https://sitecms.se https://www.sitecms.se");

  const own = await sitecmsHandle({
    event: hookEvent(),
    resolve: async () => html({ "content-security-policy": "frame-ancestors 'none'", "x-frame-options": "DENY" }),
  });
  assert.equal(own.headers.get("content-security-policy"), "frame-ancestors 'none'");
  assert.equal(own.headers.get("x-frame-options"), "DENY");
});

test("sitecmsHandle: frameHeaders 'preview' och false; oföränderliga headers kopieras", async () => {
  const previewOnly = createSitecmsHandle({ frameHeaders: "preview", panelOrigins: ["https://panel.example"] });
  const normal = await previewOnly({ event: hookEvent(), resolve: async () => html() });
  assert.equal(normal.headers.get("content-security-policy"), null);
  const inPreview = await previewOnly({ event: hookEvent(PREVIEW_COOKIES), resolve: async () => html() });
  assert.equal(inPreview.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example");

  const off = createSitecmsHandle({ frameHeaders: false });
  assert.equal((await off({ event: hookEvent(PREVIEW_COOKIES), resolve: async () => html() })).headers.get("content-security-policy"), null);

  // Ett svar med oföränderliga headers (som fetch() ger) ska inte få handle att kasta.
  const frozen = await fetch("data:text/html,<p>hej</p>");
  assert.throws(() => frozen.headers.set("x", "1"), TypeError, "förutsättning: headers är oföränderliga");
  const copy = await createSitecmsHandle({ panelOrigins: ["https://panel.example"] })({ event: hookEvent(), resolve: async () => frozen });
  assert.equal(copy.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example");
});

test("sitecmsLayoutData skickar aldrig token till klienten; isPreview/previewState läser locals eller cookie", () => {
  const event = hookEvent(PREVIEW_COOKIES);
  assert.deepEqual(sitecmsLayoutData(event), { sitecmsPreview: { panelOrigin: "https://sitecms.se" } });
  assert.doesNotMatch(JSON.stringify(sitecmsLayoutData(event)), /scp_hemligtoken/);
  assert.deepEqual(sitecmsLayoutData(hookEvent()), { sitecmsPreview: null });
  // locals från hooken har företräde (null = hooken såg ingen preview).
  assert.equal(isPreview({ request: event.request, locals: { sitecmsPreview: null } }), false);
  assert.equal(previewState(event).token, TOKEN);
  assert.equal(isPreview({ request: event.request }), true);
});

// ---------------------------------------------------------------------------
// sitecms(event) — klienten
// ---------------------------------------------------------------------------

const CONTENT = { site: { name: "Kund", domain: null }, pages: [], services: [], seo: [] };

test("sitecms: läser nyckel och URL ur env, skickar locale, och preview-token ur requesten", async () => {
  const fetchMock = mockFetch(() => json(200, CONTENT));
  const cms = sitecms(hookEvent(), { env: { CMS_API_KEY: KEY, CMS_API_URL: API }, fetch: fetchMock, locale: "en" });
  await cms.getContent();
  assert.equal(fetchMock.calls[0].url, `${API}/api/v1/site/content?locale=en`);
  assert.equal(fetchMock.calls[0].headers.get("x-api-key"), KEY);
  assert.equal(fetchMock.calls[0].headers.get("x-sitecms-preview"), null);

  const previewMock = mockFetch(() => json(200, { ...CONTENT, preview: true }));
  const previewCms = sitecms(hookEvent(PREVIEW_COOKIES), { env: { CMS_API_KEY: KEY, CMS_API_URL: API }, fetch: previewMock });
  const content = await previewCms.getContent();
  assert.equal(content.preview, true);
  assert.equal(previewMock.calls[0].headers.get("x-sitecms-preview"), TOKEN);

  // Token via locals (satt av hooken) räcker, och previewToken: false stänger av.
  const viaLocals = mockFetch(() => json(200, CONTENT));
  const cms2 = sitecms(
    { request: new Request("https://kund.se/"), locals: { sitecmsPreview: { token: "scp_fran_locals", panelOrigin: null } } },
    { env: { CMS_API_KEY: KEY }, fetch: viaLocals },
  );
  await cms2.getContent();
  assert.equal(viaLocals.calls[0].headers.get("x-sitecms-preview"), "scp_fran_locals");
  const off = mockFetch(() => json(200, CONTENT));
  const cms3 = sitecms(hookEvent(PREVIEW_COOKIES), { env: { CMS_API_KEY: KEY }, fetch: off, previewToken: false });
  await cms3.getContent();
  assert.equal(off.calls[0].headers.get("x-sitecms-preview"), null);
});

test("sitecms: CMS_SITE används bara utan uttrycklig nyckel; saknad nyckel kastar", async () => {
  const fetchMock = mockFetch(() => json(200, CONTENT));
  await (sitecms(hookEvent(), { env: { CMS_API_KEY: KEY, CMS_SITE: "kund" }, fetch: fetchMock })).getContent();
  assert.match(fetchMock.calls[0].url, /\/api\/v1\/sites\/kund\/content$/);
  await (sitecms(hookEvent(), { env: { CMS_SITE: "kund" }, apiKey: KEY, fetch: fetchMock })).getContent();
  assert.match(fetchMock.calls[1].url, /\/api\/v1\/site\/content$/);
  assert.throws(() => sitecms(hookEvent(), { env: {} }), /CMS_API_KEY saknas.*configureSitecms\(\{ env \}\)/);
});

test("sitecms: env från process.env när inget annat anges", async () => {
  process.env.CMS_API_KEY = KEY;
  process.env.CMS_API_URL = API;
  try {
    const fetchMock = mockFetch(() => json(200, CONTENT));
    await (sitecms(hookEvent(), { fetch: fetchMock })).getContent();
    assert.equal(fetchMock.calls[0].url, `${API}/api/v1/site/content`);
  } finally {
    delete process.env.CMS_API_KEY;
    delete process.env.CMS_API_URL;
  }
});

test("env vid körning: configureSitecms efter att hooken/handlern skapats gäller nästa anrop; CMS_SITE via kärnan", async () => {
  // Hooken skapas före env finns (som vid import), env sätts sedan (hooks.server.ts) — origin följer med.
  const handle = createSitecmsHandle();
  const before = await handle({ event: hookEvent(), resolve: async () => html() });
  assert.equal(before.headers.get("content-security-policy"), "frame-ancestors 'self' https://sitecms.se https://www.sitecms.se");
  configureSitecms({ env: { CMS_API_URL: "https://panel.example", CMS_API_KEY: KEY, CMS_SITE: "kund" } });
  const after = await handle({ event: hookEvent(), resolve: async () => html() });
  assert.equal(after.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example https://www.sitecms.se");

  // events/preview: nyckel, adress och slug (CMS_SITE) räknas av sitecms-js ur samma env.
  const fetchMock = mockFetch((url) =>
    url.endsWith("/preview") ? json(200, { ok: true, panelOrigin: "https://panel.example", expiresAt: null }) : new Response(null, { status: 204 }),
  );
  await createEvents({ fetch: fetchMock })({ request: eventsRequest(), getClientAddress: () => "203.0.113.7" });
  assert.equal(fetchMock.calls[0].url, "https://panel.example/api/v1/sites/kund/events");
  assert.equal(fetchMock.calls[0].headers.get("x-api-key"), KEY);
  const res = await createPreview({ fetch: fetchMock })({ request: new Request(`https://kund.se/api/sitecms/preview?token=${TOKEN}&path=/`), locals: {} });
  assert.equal(res.status, 307);
  assert.equal(fetchMock.calls[1].url, "https://panel.example/api/v1/sites/kund/preview");
  // Uttrycklig apiKey på revalidate: signaturen kontrolleras mot den, inte mot env.
  const rev = await createRevalidate({ apiKey: "annan" })(signedEvent("{}"));
  assert.equal(rev.status, 401);
  assert.equal((await createRevalidate()(signedEvent("{}"))).status, 200);
});

test("SitecmsPreview: refreshAll när den finns (Kit 3), annars invalidateAll (Kit 2), annars omladdning", async () => {
  const { pickRefresh } = await import("../dist/refresh.js");
  const calls = [];
  const kit3 = { refreshAll: async () => calls.push("refreshAll"), invalidateAll: async () => calls.push("invalidateAll") };
  const kit2 = { invalidateAll: async () => calls.push("invalidateAll") };
  await pickRefresh(kit3)();
  await pickRefresh(kit2)();
  assert.deepEqual(calls, ["refreshAll", "invalidateAll"]);
  // En modul som kastar vid läsning eller saknar båda: omladdning (no-op utan location).
  const throwing = new Proxy({}, { get() { throw new Error("nej"); } });
  await pickRefresh(throwing)();
  await pickRefresh({})();
});
