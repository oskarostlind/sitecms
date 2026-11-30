// Serverhandlers med Web Request/Response: riktiga h3-anrop över HTTP, Nitro ersatt av ServerDeps.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { createServer } from "node:http";
import { createApp, createRouter, defineEventHandler, toNodeListener } from "h3";
import {
  createDataHandlers,
  createEventsHandler,
  createPreviewHandler,
  createRevalidateHandler,
  createPreviewMiddleware,
  frameAncestors,
  previewMiddleware,
  triggerDeployHook,
} from "../dist/runtime/server/handlers.js";
import { resolveSitecmsConfig } from "../dist/runtime/server/config.js";

const KEY = "sk_test_nuxt";
const closers = [];
after(() => closers.forEach((close) => close()));

/** Fel som handlers kastat (h3:s JSON-svar utan Nitro innehåller inte `message`). */
const thrown = [];

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/** Server med h3-routern; `setup(router, app)` registrerar handlers. */
async function serve(setup) {
  const app = createApp({ onError: (error) => void thrown.push(error) });
  const router = createRouter();
  setup(router, app);
  app.use(router);
  const server = createServer(toNodeListener(app));
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  closers.push(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

function makeDeps({ config = {}, fetch } = {}) {
  const calls = { purge: 0, cached: [], fetch: [] };
  const deps = {
    config: () => ({ apiKey: KEY, apiUrl: "http://cms.test", revalidateSecret: "", deployHookUrl: "", cacheSeconds: 60, ...config }),
    async cached(_event, key, fn, bypass) {
      calls.cached.push({ key: JSON.parse(key), bypass });
      return fn();
    },
    async purge() {
      calls.purge++;
    },
    async fetch(url, init) {
      calls.fetch.push({ url: String(url), init });
      return fetch ? fetch(String(url), init) : json({});
    },
  };
  return { deps, calls };
}

function signed(body, key = KEY, timestamp = Math.floor(Date.now() / 1000)) {
  const hmacKey = createHash("sha256").update(key).digest("hex");
  const signature = createHmac("sha256", hmacKey).update(`${timestamp}.${body}`).digest("hex");
  return { "content-type": "application/json", "x-sitecms-timestamp": String(timestamp), "x-sitecms-signature": `v1=${signature}` };
}
const webhookBody = () => JSON.stringify({ event: "content.updated", site: "test", timestamp: Math.floor(Date.now() / 1000) });

// ---------------------------------------------------------------------------
// Inställningar
// ---------------------------------------------------------------------------

test("config: runtimeConfig går före miljön, miljön är reserv, ingen nyckel ger tom sträng", () => {
  const env = { CMS_API_KEY: "env-key", CMS_API_URL: "http://env.test", CMS_REVALIDATE_SECRET: "env-secret", SITECMS_DEPLOY_HOOK_URL: "http://hook.test/x" };
  assert.deepEqual(resolveSitecmsConfig({ apiKey: " rc-key ", apiUrl: "", cacheSeconds: 30.9 }, env), {
    apiKey: "rc-key",
    apiUrl: "http://env.test",
    revalidateSecret: "env-secret",
    deployHookUrl: "http://hook.test/x",
    cacheSeconds: 30,
    frameHeaders: false,
    panelOrigins: undefined,
  });
  const framed = resolveSitecmsConfig({ frameHeaders: true, panelOrigins: ["https://p.example"] }, env);
  assert.deepEqual([framed.frameHeaders, framed.panelOrigins], [true, ["https://p.example"]]);
  assert.equal(resolveSitecmsConfig({ panelOrigins: [] }, env).panelOrigins, undefined);
  assert.equal(resolveSitecmsConfig({}, env).apiKey, "env-key");
  const none = resolveSitecmsConfig(undefined, {});
  assert.equal(none.apiKey, "");
  assert.equal(none.apiUrl, undefined);
  assert.equal(none.cacheSeconds, 0);
});

// ---------------------------------------------------------------------------
// Revalidate
// ---------------------------------------------------------------------------

test("revalidate: giltig signatur tömmer cachen och svarar { revalidated: true }", async () => {
  const { deps, calls } = makeDeps();
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const body = webhookBody();
  const res = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body), body });
  assert.equal(res.status, 200);
  const data = await res.json();
  assert.equal(data.revalidated, true);
  assert.equal(calls.purge, 1);
  assert.equal(calls.fetch.length, 0, "ingen deploy hook utan SITECMS_DEPLOY_HOOK_URL");
});

test("revalidate: fel signatur, saknad signatur och gammal tidsstämpel ger 401 utan att cachen töms", async () => {
  const { deps, calls } = makeDeps();
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const body = webhookBody();
  const wrongKey = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body, "annan-nyckel"), body });
  assert.equal(wrongKey.status, 401);
  assert.equal((await wrongKey.json()).revalidated, false);
  const unsigned = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body });
  assert.equal(unsigned.status, 401);
  const old = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body, KEY, Math.floor(Date.now() / 1000) - 3600), body });
  assert.equal(old.status, 401);
  assert.equal((await old.json()).reason, "timestamp-out-of-range");
  assert.equal(calls.purge, 0);
});

test("revalidate: utan nyckel på servern ger 500 med svensk text", async () => {
  const { deps, calls } = makeDeps({ config: { apiKey: "" } });
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const body = webhookBody();
  const res = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body), body });
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /CMS_API_KEY saknas/);
  assert.equal(calls.purge, 0);
});

test("revalidate: äldre hemlighet i bodyn godkänns när revalidateSecret är satt", async () => {
  const { deps, calls } = makeDeps({ config: { apiKey: "", revalidateSecret: "gammal" } });
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const ok = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: "gammal" }) });
  assert.equal(ok.status, 200);
  const bad = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: "fel" }) });
  assert.equal(bad.status, 401);
  assert.equal(calls.purge, 1);
});

test("revalidate: deploy hooken anropas med POST efter att cachen tömts", async () => {
  const order = [];
  const { deps, calls } = makeDeps({
    config: { deployHookUrl: "https://api.netlify.com/build_hooks/hemlig" },
    fetch: async (url) => {
      order.push(`fetch ${url}`);
      return json({ ok: true });
    },
  });
  const purge = deps.purge;
  deps.purge = async () => {
    order.push("purge");
    return purge();
  };
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const body = webhookBody();
  const res = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body), body });
  assert.equal(res.status, 200);
  assert.deepEqual(order, ["purge", "fetch https://api.netlify.com/build_hooks/hemlig"]);
  assert.equal(calls.fetch[0].init.method, "POST");
});

test("revalidate: en deploy hook som svarar fel ger 500 utan att avslöja URL:en", async () => {
  const { deps, calls } = makeDeps({
    config: { deployHookUrl: "https://api.netlify.com/build_hooks/hemlig" },
    fetch: async () => json({}, 502),
  });
  const base = await serve((r) => r.post("/api/sitecms/revalidate", createRevalidateHandler(deps)));
  const body = webhookBody();
  const res = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: signed(body), body });
  assert.equal(res.status, 500);
  assert.equal(calls.purge, 1, "cachen är redan tömd");
  assert.doesNotMatch(await res.text(), /hemlig/);
  assert.match(thrown.at(-1).message, /svarade HTTP 502/);
  assert.doesNotMatch(thrown.at(-1).message, /hemlig/);
});

test("triggerDeployHook: ogiltig URL, nätverksfel och icke-2xx ger fel som inte innehåller hemligheten", async () => {
  await assert.rejects(() => triggerDeployHook("inte-en-url"), /ingen giltig URL/);
  await assert.rejects(
    () => triggerDeployHook("https://hook.test/hemlig", async () => Promise.reject(new Error("boom hemlig"))),
    (err) => /kunde inte nås/.test(err.message) && !/hemlig/.test(err.message),
  );
  await assert.rejects(
    () => triggerDeployHook("https://hook.test/hemlig", async () => json({}, 404)),
    (err) => /HTTP 404/.test(err.message) && !/hemlig/.test(err.message),
  );
  await triggerDeployHook("https://hook.test/hemlig", async () => new Response(null, { status: 204 }));
});

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

test("events: vidarebefordras med x-api-key, IP ur x-forwarded-for, user agent och land; svarar 204", async () => {
  const { deps, calls } = makeDeps({ fetch: async () => new Response(null, { status: 204 }) });
  const base = await serve((r) => r.post("/api/sitecms/events", createEventsHandler(deps)));
  const res = await fetch(`${base}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", "user-agent": "Mozilla/5.0 Test", "x-forwarded-for": "203.0.113.9, 10.0.0.2", "x-vercel-ip-country": "SE" },
    body: JSON.stringify({ p: "/om-oss", r: "https://www.google.com/", q: "utm_source=x" }),
  });
  assert.equal(res.status, 204);
  assert.equal(calls.fetch.length, 1);
  const call = calls.fetch[0];
  assert.equal(call.url, "http://cms.test/api/v1/site/events");
  assert.equal(call.init.method, "POST");
  assert.equal(call.init.headers["x-api-key"], KEY);
  assert.deepEqual(JSON.parse(call.init.body), {
    events: [{ p: "/om-oss", r: "https://www.google.com/", q: "utm_source=x", ua: "Mozilla/5.0 Test", ip: "203.0.113.9", c: "SE" }],
  });
});

test("events: utan nyckel, med trasig body eller för stor body skickas inget vidare men svaret är ändå 204", async () => {
  const none = makeDeps({ config: { apiKey: "" } });
  const base1 = await serve((r) => r.post("/e", createEventsHandler(none.deps)));
  const res1 = await fetch(`${base1}/e`, { method: "POST", body: JSON.stringify({ p: "/" }) });
  assert.equal(res1.status, 204);
  assert.equal(none.calls.fetch.length, 0);

  const ok = makeDeps();
  const base2 = await serve((r) => r.post("/e", createEventsHandler(ok.deps)));
  assert.equal((await fetch(`${base2}/e`, { method: "POST", body: "{inte json" })).status, 204);
  assert.equal((await fetch(`${base2}/e`, { method: "POST", body: JSON.stringify({ p: "x".repeat(5000) }) })).status, 204);
  assert.equal(ok.calls.fetch.length, 0);
});

test("events: ett fel från sitecms når aldrig webbläsaren", async () => {
  const { deps } = makeDeps({ fetch: async () => json({ error: "nej" }, 401) });
  const base = await serve((r) => r.post("/e", createEventsHandler(deps)));
  const res = await fetch(`${base}/e`, { method: "POST", body: JSON.stringify({ p: "/" }) });
  assert.equal(res.status, 204);
});

// ---------------------------------------------------------------------------
// Förhandsgranskning
// ---------------------------------------------------------------------------

test("preview: giltig token ger 307 med BÅDA cookiesen; ogiltig ger 401-sida utan token", async () => {
  const { deps, calls } = makeDeps({
    fetch: async (_url, init) =>
      init.headers["x-sitecms-preview"] === "tok-ok" ? json({ ok: true, panelOrigin: "https://sitecms.se", expiresAt: null }) : json({ error: "ogiltig" }, 401),
  });
  const base = await serve((r) => r.get("/api/sitecms/preview", createPreviewHandler(deps)));

  const ok = await fetch(`${base}/api/sitecms/preview?token=tok-ok&path=/priser`, { redirect: "manual" });
  assert.equal(ok.status, 307);
  assert.equal(ok.headers.get("location"), "/priser");
  const cookies = ok.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.ok(cookies.some((c) => c.startsWith("sitecms_preview=tok-ok;") && c.includes("HttpOnly")));
  assert.ok(cookies.some((c) => c.startsWith("sitecms_preview_origin=https%3A%2F%2Fsitecms.se;")));
  assert.equal(calls.fetch[0].url, "http://cms.test/api/v1/site/preview");
  assert.equal(calls.fetch[0].init.headers["x-api-key"], KEY);

  const bad = await fetch(`${base}/api/sitecms/preview?token=hemlig-fel`, { redirect: "manual" });
  assert.equal(bad.status, 401);
  assert.equal(bad.headers.getSetCookie().length, 0);
  assert.doesNotMatch(await bad.text(), /hemlig-fel/);
});

test("preview: ?disable=1 rensar cookiesen och path saneras mot öppen redirect", async () => {
  const { deps } = makeDeps();
  const base = await serve((r) => r.get("/api/sitecms/preview", createPreviewHandler(deps)));
  const res = await fetch(`${base}/api/sitecms/preview?disable=1&path=//evil.example`, { redirect: "manual" });
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "/");
  const cookies = res.headers.getSetCookie();
  assert.equal(cookies.length, 2);
  assert.ok(cookies.every((c) => /Max-Age=0/.test(c)));
});

test("preview: utan nyckel på servern ger 500-sida", async () => {
  const { deps } = makeDeps({ config: { apiKey: "" } });
  const base = await serve((r) => r.get("/p", createPreviewHandler(deps)));
  const res = await fetch(`${base}/p?token=x`, { redirect: "manual" });
  assert.equal(res.status, 500);
  assert.match(await res.text(), /CMS_API_KEY saknas/);
});

test("preview-middleware: med cookien blir svaret private/no-store och route rule-cachen hoppas över", async () => {
  const base = await serve((_router, app) => {
    app.use(
      defineEventHandler((event) => {
        event.context._nitro = { routeRules: { cache: { swr: true, maxAge: 3600 }, headers: { "x-test": "1" } } };
      }),
    );
    app.use(previewMiddleware);
    app.use(defineEventHandler((event) => ({ routeRules: event.context._nitro.routeRules })));
  });
  const withCookie = await fetch(`${base}/`, { headers: { cookie: "a=b; sitecms_preview=tok; sitecms_preview_origin=https%3A%2F%2Fsitecms.se" } });
  assert.match(withCookie.headers.get("cache-control"), /private, no-store/);
  const rules = (await withCookie.json()).routeRules;
  assert.equal(rules.cache, undefined);
  assert.deepEqual(rules.headers, { "x-test": "1" }, "övriga route rules bevaras");

  const without = await fetch(`${base}/`, { headers: { cookie: "a=b" } });
  assert.equal(without.headers.get("cache-control"), null);
  assert.deepEqual((await without.json()).routeRules.cache, { swr: true, maxAge: 3600 });

  const noHeader = await fetch(`${base}/`);
  assert.equal(noHeader.headers.get("cache-control"), null);
});

// ---------------------------------------------------------------------------
// Datarouterna
// ---------------------------------------------------------------------------

const CONTENT = { site: { name: "Test", domain: null }, pages: [], services: [], seo: [] };

function dataApp(deps) {
  const h = createDataHandlers(deps);
  return serve((r) => {
    r.get("/api/sitecms/data/content", h.content);
    r.get("/api/sitecms/data/posts", h.posts);
    r.get("/api/sitecms/data/posts/:slug", h.post);
    r.get("/api/sitecms/data/entries/:key", h.entries);
    r.get("/api/sitecms/data/entries/:key/:slug", h.entry);
  });
}

test("data/content: hämtar med nyckeln, skickar locale och cachar under nyckel med locale", async () => {
  const { deps, calls } = makeDeps({ fetch: async () => json(CONTENT) });
  const base = await dataApp(deps);
  const res = await fetch(`${base}/api/sitecms/data/content?locale=en`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), CONTENT);
  assert.equal(calls.fetch[0].url, "http://cms.test/api/v1/site/content?locale=en");
  assert.equal(calls.fetch[0].init.headers["x-api-key"], KEY);
  assert.deepEqual(calls.cached[0], { key: ["content", "en"], bypass: false });
  assert.equal(res.headers.get("cache-control"), null);

  await fetch(`${base}/api/sitecms/data/content`);
  assert.equal(calls.fetch[1].url, "http://cms.test/api/v1/site/content");
  assert.deepEqual(calls.cached[1].key, ["content", null]);
});

test("data/content: med preview-cookien skickas token till sitecms, cachen förbigås och svaret är private", async () => {
  const { deps, calls } = makeDeps({ fetch: async () => json({ ...CONTENT, preview: true }) });
  const base = await dataApp(deps);
  const res = await fetch(`${base}/api/sitecms/data/content`, { headers: { cookie: "sitecms_preview=tok-123" } });
  assert.equal(res.status, 200);
  assert.equal((await res.json()).preview, true);
  assert.equal(calls.fetch[0].init.headers["x-sitecms-preview"], "tok-123");
  assert.equal(calls.cached[0].bypass, true);
  assert.match(res.headers.get("cache-control"), /private, no-store/);
});

test("data/posts och data/posts/:slug: lista, ett inlägg och null för okänt inlägg", async () => {
  const post = { slug: "hej", title: "Hej", excerpt: null, coverImage: null, coverImageAlt: null, publishedAt: null, body: "x", bodyHtml: "<p>x</p>" };
  const { deps, calls } = makeDeps({
    fetch: async (url) => {
      if (url.endsWith("/posts")) return json({ posts: [post] });
      if (url.includes("/posts/hej")) return json({ post });
      return json({ error: "finns inte" }, 404);
    },
  });
  const base = await dataApp(deps);
  assert.deepEqual((await (await fetch(`${base}/api/sitecms/data/posts`)).json()).posts, [post]);
  assert.deepEqual((await (await fetch(`${base}/api/sitecms/data/posts/hej`)).json()).post, post);
  const missing = await fetch(`${base}/api/sitecms/data/posts/saknas`);
  assert.equal(missing.status, 200);
  assert.deepEqual(await missing.json(), { post: null });
  assert.deepEqual(calls.cached.map((c) => c.key[0]), ["posts", "post", "post"]);
});

test("data/entries: limit, offset och locale skickas vidare; okänd samling ger 404; en post eller null", async () => {
  // Serverns exakta form (Fas 2): { collection, entries, total, limit, offset } och { collection, entry }.
  const collection = { key: "medarbetare", label: "Medarbetare", singular: "Medarbetare", description: null, titleField: "namn", slug: true, sortable: false, fields: [] };
  const entry = { id: "1", slug: "anna", title: "Anna", sortOrder: 0, publishedAt: null, data: { namn: "Anna" } };
  const { deps, calls } = makeDeps({
    fetch: async (url) => {
      if (url.includes("/collections/medarbetare/anna")) return json({ collection, entry });
      if (url.includes("/collections/medarbetare/okand")) return json({ error: "nej" }, 404);
      if (url.includes("/collections/medarbetare")) return json({ collection, entries: [entry], total: 1, limit: 5, offset: 10 });
      return json({ error: "Samlingen finns inte." }, 404);
    },
  });
  const base = await dataApp(deps);
  const list = await fetch(`${base}/api/sitecms/data/entries/medarbetare?limit=5&offset=10&locale=en&limit=zz`);
  assert.equal(list.status, 200);
  assert.deepEqual((await list.json()).entries, [entry]);
  assert.equal(calls.fetch[0].url, "http://cms.test/api/v1/site/collections/medarbetare?limit=5&offset=10&locale=en");
  assert.deepEqual((await (await fetch(`${base}/api/sitecms/data/entries/medarbetare/anna`)).json()).entry, entry);
  assert.deepEqual(await (await fetch(`${base}/api/sitecms/data/entries/medarbetare/okand`)).json(), { entry: null });
  const noCollection = await fetch(`${base}/api/sitecms/data/entries/saknas`);
  assert.equal(noCollection.status, 404);
});

test("data: fel från sitecms blir 502 (401/5xx) eller 404; nyckeln saknas → 500; nyckeln finns aldrig i svaret", async () => {
  const unauthorized = makeDeps({ fetch: async () => json({ error: "Ogiltig API-nyckel." }, 401) });
  const base1 = await dataApp(unauthorized.deps);
  const res1 = await fetch(`${base1}/api/sitecms/data/content`);
  assert.equal(res1.status, 502);
  assert.doesNotMatch(await res1.text(), new RegExp(KEY));
  assert.doesNotMatch(thrown.at(-1).message, new RegExp(KEY));

  const down = makeDeps({ fetch: async () => Promise.reject(new Error("ECONNREFUSED")) });
  const base2 = await dataApp(down.deps);
  const res2 = await fetch(`${base2}/api/sitecms/data/posts`);
  assert.equal(res2.status, 502);
  assert.doesNotMatch(await res2.text(), /ECONNREFUSED/);
  assert.doesNotMatch(thrown.at(-1).message, /ECONNREFUSED/, "interna feltexter läcker inte (orsaken ligger i `cause`)");

  const none = makeDeps({ config: { apiKey: "" } });
  const base3 = await dataApp(none.deps);
  const res3 = await fetch(`${base3}/api/sitecms/data/content`);
  assert.equal(res3.status, 500);
  assert.match(thrown.at(-1).message, /CMS_API_KEY saknas/);
  assert.equal(none.calls.fetch.length, 0);
});

test("data/content: samtidiga anrop med olika preview-cookies delar klient men blandar aldrig ihop token", async () => {
  const { deps, calls } = makeDeps({
    fetch: async (_url, init) => {
      await new Promise((r) => setTimeout(r, Math.random() * 10));
      return json({ ...CONTENT, preview: Boolean(init.headers["x-sitecms-preview"]), token: init.headers["x-sitecms-preview"] ?? null });
    },
  });
  const base = await dataApp(deps);
  const tokens = ["tok-a", null, "tok-b", "tok-c", null];
  const bodies = await Promise.all(
    tokens.map(async (t) => (await fetch(`${base}/api/sitecms/data/content`, { headers: t ? { cookie: `sitecms_preview=${t}` } : {} })).json()),
  );
  assert.deepEqual(bodies.map((b) => b.token), tokens);
  assert.deepEqual(calls.cached.map((c) => c.bypass).sort(), [false, false, true, true, true]);
});

test("preview-middleware: frame-ancestors vid körning ur runtimeConfig/CMS_API_URL, bara när frameHeaders är på", async () => {
  let cfg = { frameHeaders: true, apiUrl: "https://panel.example", panelOrigins: undefined };
  const deps = { config: () => cfg };
  const base = await serve((_router, app) => {
    app.use(createPreviewMiddleware(deps));
    app.use(defineEventHandler(() => "ok"));
  });
  const a = await fetch(`${base}/`);
  assert.equal(a.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example https://www.sitecms.se");
  // Samma server, ny adress i runtimeConfig (t.ex. NUXT_SITECMS_API_URL) → ny header utan nytt bygge.
  cfg = { frameHeaders: true, apiUrl: undefined, panelOrigins: ["https://egen.example"] };
  const b = await fetch(`${base}/`, { headers: { cookie: "sitecms_preview=tok" } });
  assert.equal(b.headers.get("content-security-policy"), "frame-ancestors 'self' https://egen.example");
  assert.match(b.headers.get("cache-control"), /private, no-store/);
  cfg = { frameHeaders: false, apiUrl: "https://panel.example" };
  assert.equal((await fetch(`${base}/`)).headers.get("content-security-policy"), null);

  process.env.CMS_API_URL = "https://process.example";
  try {
    assert.equal(frameAncestors({ apiUrl: undefined, panelOrigins: undefined }).value, "frame-ancestors 'self' https://process.example https://www.sitecms.se");
  } finally {
    delete process.env.CMS_API_URL;
  }
});
