// Trafikpixeln: handleEvents (server) och startAnalytics (vanilla-klient med en minimal fejk-DOM).
import { test } from "node:test";
import assert from "node:assert/strict";
import { ANALYTICS_ROUTE_PATH, handleEvents, isBotUserAgent, shouldTrack, utmQuery } from "../dist/analytics.js";
import { startAnalytics, shouldTrack as shouldTrackClient } from "../dist/analytics-client.js";

const KEY = "sk_test_analytics";
const API = "https://cms.example";
const UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1";

delete process.env.CMS_API_KEY;
delete process.env.CMS_SITE;
delete process.env.CMS_API_URL;

function mockFetch(handler = () => new Response(null, { status: 204 })) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init, headers: new Headers(init.headers), body: init.body ? JSON.parse(init.body) : null });
    return handler(String(url), init);
  };
  fn.calls = calls;
  return fn;
}

function browserRequest(payload, headers = {}) {
  return new Request("https://kund.se/api/sitecms/events", {
    method: "POST",
    headers: { "user-agent": UA, "x-forwarded-for": "1.2.3.4, 10.0.0.1", "x-vercel-ip-country": "SE", host: "kund.se", ...headers },
    body: typeof payload === "string" ? payload : JSON.stringify(payload),
  });
}

test("handleEvents: vidarebefordrar { events: [{ p, r, q, ua, ip, c }] } och svarar 204", async () => {
  const fetch = mockFetch();
  const res = await handleEvents(browserRequest({ p: "/om-oss", r: "https://www.google.com/", q: "?utm_source=x" }), {
    apiKey: KEY,
    apiUrl: API,
    fetch,
  });
  assert.equal(res.status, 204);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  const [call] = fetch.calls;
  assert.equal(call.url, `${API}/api/v1/site/events`);
  assert.equal(call.init.cache, "no-store");
  assert.equal(call.headers.get("x-api-key"), KEY);
  assert.ok(call.init.signal instanceof AbortSignal);
  assert.deepEqual(call.body, {
    events: [{ p: "/om-oss", r: "https://www.google.com/", q: "utm_source=x", ua: UA, ip: "1.2.3.4", c: "SE" }],
  });
  assert.equal(ANALYTICS_ROUTE_PATH, "/api/sitecms/events");
});

test("handleEvents: ip/ua/country från ramverket vinner; egen referer tas bort; slug-route", async () => {
  const fetch = mockFetch();
  await handleEvents(browserRequest({ p: "/", r: "https://kund.se/x" }), {
    apiKey: KEY,
    apiUrl: API,
    site: "kund",
    fetch,
    ip: "9.9.9.9",
    ua: "Astro-test",
    country: "NO",
  });
  assert.equal(fetch.calls[0].url, `${API}/api/v1/sites/kund/events`);
  assert.deepEqual(fetch.calls[0].body, { events: [{ p: "/", ua: "Astro-test", ip: "9.9.9.9", c: "NO" }] });
});

test("handleEvents: ingen nyckel, ogiltig eller för stor body → 204 utan anrop; fel från sitecms → 204", async () => {
  const fetch = mockFetch();
  assert.equal((await handleEvents(browserRequest({ p: "/" }), { fetch })).status, 204);
  for (const body of ["x", "", "[]", JSON.stringify({ p: "" }), JSON.stringify({ p: "/", r: "x".repeat(3000) })]) {
    assert.equal((await handleEvents(browserRequest(body), { apiKey: KEY, fetch })).status, 204);
  }
  assert.equal(fetch.calls.length, 0);

  const original = console.warn;
  const warnings = [];
  console.warn = (m) => warnings.push(m);
  try {
    const failing = mockFetch(() => new Response("{}", { status: 500 }));
    for (let i = 0; i < 2; i++) assert.equal((await handleEvents(browserRequest({ p: "/" }), { apiKey: KEY, apiUrl: API, fetch: failing })).status, 204);
  } finally {
    console.warn = original;
  }
  assert.equal(warnings.length, 1);
  assert.doesNotMatch(warnings[0], new RegExp(KEY));
});

test("regler: shouldTrack, utmQuery, isBotUserAgent", () => {
  assert.equal(shouldTrack, shouldTrackClient);
  assert.equal(shouldTrack("/", null, "kund.se", false), true);
  assert.equal(shouldTrack("/", "/", "kund.se", false), false);
  assert.equal(shouldTrack("/", null, "localhost", false), false);
  assert.equal(shouldTrack("/", null, "kund.se", true), false);
  assert.equal(utmQuery("?a=1&utm_source=x"), "a=1&utm_source=x");
  assert.equal(utmQuery("?a=1"), "");
  for (const ua of [
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "facebookexternalhit/1.1",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
    "Mozilla/5.0 (compatible; bingbot/2.0)",
    "curl/8.0",
  ]) {
    assert.equal(isBotUserAgent(ua), true, ua);
  }
  assert.equal(isBotUserAgent(UA), false);
  assert.equal(isBotUserAgent(""), false);
});

// ---------------------------------------------------------------------------
// startAnalytics med en minimal fejk-DOM
// ---------------------------------------------------------------------------

function fakeBrowser({ hostname = "kund.se", pathname = "/", search = "", referrer = "https://google.com/", ua = UA, webdriver = false, previewAttr = false } = {}) {
  const sent = [];
  const listeners = {};
  const location = { hostname, pathname, search };
  const history = {
    pushState(_s, _t, url) {
      location.pathname = url;
    },
    replaceState(_s, _t, url) {
      location.pathname = url;
    },
  };
  globalThis.window = {
    location,
    history,
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
  };
  globalThis.document = {
    referrer,
    documentElement: { hasAttribute: (name) => previewAttr && name === "data-sitecms-preview" },
  };
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      userAgent: ua,
      webdriver,
      sendBeacon: (url, blob) => {
        sent.push({ url, blob });
        return true;
      },
    },
  });
  return {
    sent,
    listeners,
    history,
    location,
    async payloads() {
      return Promise.all(sent.map(async (s) => ({ url: s.url, body: JSON.parse(await s.blob.text()) })));
    },
    cleanup() {
      delete globalThis.window;
      delete globalThis.document;
      Object.defineProperty(globalThis, "navigator", { configurable: true, value: undefined });
    },
  };
}

const tick = () => new Promise((r) => setTimeout(r, 5));

test("startAnalytics: första visningen med referer, pushState → ny visning utan referer, dubbletter skippas", async () => {
  const b = fakeBrowser({ search: "?utm_source=nyhetsbrev" });
  try {
    const ctl = startAnalytics({ endpoint: "/api/egen" });
    b.history.pushState({}, "", "/om-oss");
    await tick();
    b.history.replaceState({}, "", "/om-oss");
    await tick();
    ctl.track("/kontakt");
    ctl.stop();
    b.history.pushState({}, "", "/efter-stop");
    await tick();
    assert.deepEqual(await b.payloads(), [
      { url: "/api/egen", body: { p: "/", r: "https://google.com/", q: "utm_source=nyhetsbrev" } },
      { url: "/api/egen", body: { p: "/om-oss", q: "utm_source=nyhetsbrev" } },
      { url: "/api/egen", body: { p: "/kontakt", q: "utm_source=nyhetsbrev" } },
    ]);
  } finally {
    b.cleanup();
  }
});

test("startAnalytics: inget i förhandsgranskning, localhost, webdriver, bottar eller med disabled", async () => {
  for (const opts of [{ previewAttr: true }, { hostname: "localhost" }, { webdriver: true }, { ua: "Googlebot/2.1" }]) {
    const b = fakeBrowser(opts);
    try {
      startAnalytics({ history: false });
      assert.equal(b.sent.length, 0, JSON.stringify(opts));
    } finally {
      b.cleanup();
    }
  }
  const b = fakeBrowser();
  try {
    startAnalytics({ disabled: true, history: false });
    assert.equal(b.sent.length, 0);
  } finally {
    b.cleanup();
  }
  // Utanför webbläsaren: no-op.
  const ctl = startAnalytics();
  ctl.track("/");
  ctl.stop();
});

test("handleEvents: tar emot både application/json och text/plain (äldre klienter, sitecms-next)", async () => {
  for (const contentType of ["application/json", "text/plain;charset=UTF-8", "application/json; charset=utf-8", ""]) {
    const fetch = mockFetch();
    const headers = contentType ? { "content-type": contentType } : {};
    const res = await handleEvents(browserRequest({ p: "/om-oss" }, headers), { apiKey: KEY, apiUrl: API, fetch });
    assert.equal(res.status, 204, contentType);
    assert.equal(fetch.calls.length, 1, contentType);
    assert.equal(fetch.calls[0].body.events[0].p, "/om-oss");
    // Vidare till sitecms alltid som JSON.
    assert.equal(fetch.calls[0].headers.get("content-type"), "application/json");
  }
});

test("handleEvents: env-option läses vid anropet före process.env (objekt eller funktion); explicit apiKey ignorerar CMS_SITE", async () => {
  process.env.CMS_API_KEY = "sk_fran_process";
  process.env.CMS_API_URL = "https://process.example";
  try {
    const fetch = mockFetch();
    await handleEvents(browserRequest({ p: "/" }), { env: { CMS_API_KEY: "sk_fran_env", CMS_SITE: "kund" }, fetch });
    assert.equal(fetch.calls[0].headers.get("x-api-key"), "sk_fran_env");
    // CMS_API_URL saknas i env → process.env, per variabel.
    assert.equal(fetch.calls[0].url, "https://process.example/api/v1/sites/kund/events");

    const fn = mockFetch();
    const seen = [];
    await handleEvents(browserRequest({ p: "/" }), {
      env: (name) => (seen.push(name), name === "CMS_API_URL" ? API : undefined),
      fetch: fn,
    });
    assert.equal(fn.calls[0].headers.get("x-api-key"), "sk_fran_process");
    assert.equal(fn.calls[0].url, `${API}/api/v1/site/events`);
    assert.ok(seen.includes("CMS_API_KEY") && seen.includes("CMS_SITE"));

    const explicit = mockFetch();
    await handleEvents(browserRequest({ p: "/" }), { apiKey: KEY, env: { CMS_SITE: "kund", CMS_API_URL: API }, fetch: explicit });
    assert.equal(explicit.calls[0].url, `${API}/api/v1/site/events`, "uttrycklig nyckel → nyckel-routen");

    // En env-källa som kastar räknas som tom.
    const throwing = mockFetch();
    await handleEvents(browserRequest({ p: "/" }), { env: () => { throw new Error("nej"); }, fetch: throwing });
    assert.equal(throwing.calls[0].headers.get("x-api-key"), "sk_fran_process");
  } finally {
    delete process.env.CMS_API_KEY;
    delete process.env.CMS_API_URL;
  }
});

test("startAnalytics/sendPageview: application/json som standard, contentType-option ger text/plain", async () => {
  const b = fakeBrowser();
  try {
    startAnalytics({ history: false });
    assert.equal(b.sent.length, 1);
    assert.equal(b.sent[0].blob.type, "application/json");
  } finally {
    b.cleanup();
  }
  const legacy = fakeBrowser();
  try {
    startAnalytics({ history: false, contentType: "text/plain;charset=UTF-8" });
    assert.equal(legacy.sent[0].blob.type, "text/plain;charset=utf-8");
  } finally {
    legacy.cleanup();
  }
  // Utan sendBeacon (eller när den kastar): fetch keepalive med samma typ.
  const { sendPageview } = await import("../dist/analytics-client.js");
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => (calls.push({ url, init }), new Response(null, { status: 204 }));
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { sendBeacon: () => { throw new TypeError("blob-typ"); } },
  });
  try {
    sendPageview("/api/sitecms/events", { p: "/" });
    sendPageview("/api/sitecms/events", { p: "/x" }, { contentType: "text/plain;charset=UTF-8" });
    assert.equal(calls[0].init.headers["content-type"], "application/json");
    assert.equal(calls[0].init.keepalive, true);
    assert.equal(calls[1].init.headers["content-type"], "text/plain;charset=UTF-8");
  } finally {
    globalThis.fetch = original;
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: undefined });
  }
});
