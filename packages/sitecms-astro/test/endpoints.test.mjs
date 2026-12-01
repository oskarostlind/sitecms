// Endpoint-handlers med Web Request/Response: revalidate, events, preview.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import {
  STATIC_WITHOUT_HOOK_MESSAGE,
  createEventsEndpoint,
  createPreviewEndpoint,
  createRevalidateEndpoint,
  isPrivateAddress,
  pickClientIp,
  revalidateMethodNotAllowed,
  triggerDeployHook,
  validDeployHook,
} from "../dist/endpoints.js";
import { cacheSize, clearCache } from "../dist/cache.js";
import { createSitecms } from "../dist/index.js";

/** Lägger ett svar i kärnans läscache (som en sida med cacheSeconds gör). */
async function fillCache() {
  const cms = createSitecms({ apiKey: "k", apiUrl: "https://x.test", fetch: async () => Response.json({ posts: [] }), cacheSeconds: 60 });
  await cms.getPosts();
}

const KEY = "sk_test_endpoints";

/** Signerar oberoende av paketet (node:crypto), enligt webhook-kontraktet. */
function sign(apiKey, timestamp, rawBody) {
  const keyHash = createHash("sha256").update(apiKey, "utf8").digest("hex");
  return createHmac("sha256", Buffer.from(keyHash, "utf8")).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}
const now = () => Math.floor(Date.now() / 1000);

function webhook(apiKey = KEY, { ts = now(), extra = {} } = {}) {
  const body = JSON.stringify({ event: "content.updated", site: "kund", timestamp: ts, ...extra });
  return new Request("https://kund.se/api/sitecms/revalidate", {
    method: "POST",
    headers: { "content-type": "application/json", "x-sitecms-timestamp": String(ts), "x-sitecms-signature": `v1=${sign(apiKey, ts, body)}` },
    body,
  });
}

beforeEach(() => {
  for (const name of ["CMS_API_KEY", "CMS_API_URL", "CMS_SITE", "CMS_REVALIDATE_SECRET", "SITECMS_DEPLOY_HOOK_URL"]) delete process.env[name];
  clearCache();
});

// --- revalidate -----------------------------------------------------------

test("revalidate: giltig signatur → 200 med cacheCleared och deployHook", async () => {
  // Fyll cachen så att något finns att tömma.
  await fillCache();
  assert.equal(cacheSize(), 1);

  const POST = createRevalidateEndpoint({ apiKey: KEY });
  const res = await POST({ request: webhook() });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.revalidated, true);
  assert.equal(typeof json.now, "number");
  assert.equal(json.cacheCleared, 1);
  assert.equal(json.deployHook, "not-configured");
  assert.equal(cacheSize(), 0);
});

test("revalidate: nyckeln läses ur CMS_API_KEY när den inte anges", async () => {
  process.env.CMS_API_KEY = KEY;
  const res = await createRevalidateEndpoint()({ request: webhook() });
  assert.equal(res.status, 200);
});

test("revalidate: fel nyckel, saknad signatur och gammal tidsstämpel → 401 utan att röra cachen", async () => {
  await fillCache();
  const POST = createRevalidateEndpoint({ apiKey: KEY });

  const wrong = await POST({ request: webhook("annan-nyckel") });
  assert.equal(wrong.status, 401);
  assert.equal((await wrong.json()).revalidated, false);

  const unsigned = await POST({ request: new Request("https://kund.se/", { method: "POST", body: "{}" }) });
  assert.equal(unsigned.status, 401);

  const old = await POST({ request: webhook(KEY, { ts: now() - 3600 }) });
  assert.equal(old.status, 401);
  assert.match((await old.json()).error, /klocka/);

  assert.equal(cacheSize(), 1, "overifierade anrop tömmer inte cachen");
});

test("revalidate: ingen nyckel alls → 500 med förklaring", async () => {
  const res = await createRevalidateEndpoint()({ request: webhook() });
  assert.equal(res.status, 500);
  assert.match((await res.json()).error, /CMS_API_KEY saknas/);
});

test("revalidate: äldre CMS_REVALIDATE_SECRET i bodyn godkänns och hemligheten når inte onRevalidate", async () => {
  let seen;
  const POST = createRevalidateEndpoint({
    apiKey: "",
    legacySecret: "gammal-hemlighet",
    onRevalidate: (payload) => {
      seen = payload;
    },
  });
  const res = await POST({
    request: new Request("https://kund.se/", { method: "POST", body: JSON.stringify({ secret: "gammal-hemlighet", event: "content.updated" }) }),
  });
  assert.equal(res.status, 200);
  assert.deepEqual(seen, { event: "content.updated" });
});

test("revalidate: deploy hook anropas med POST när den är satt (option eller env)", async () => {
  const calls = [];
  const fetchMock = async (url, init) => {
    calls.push({ url: String(url), method: init.method, ua: init.headers["user-agent"] });
    return new Response("{}", { status: 201 });
  };
  const viaOption = await createRevalidateEndpoint({ apiKey: KEY, deployHookUrl: "https://api.netlify.com/build_hooks/abc123", fetch: fetchMock })({ request: webhook() });
  assert.equal(viaOption.status, 200);
  assert.equal((await viaOption.json()).deployHook, "triggered");
  assert.deepEqual(calls, [{ url: "https://api.netlify.com/build_hooks/abc123", method: "POST", ua: "sitecms-astro" }]);

  process.env.SITECMS_DEPLOY_HOOK_URL = "https://api.vercel.com/v1/integrations/deploy/prj_1/hook";
  const original = globalThis.fetch;
  globalThis.fetch = fetchMock;
  try {
    const viaEnv = await createRevalidateEndpoint({ apiKey: KEY })({ request: webhook() });
    assert.equal(viaEnv.status, 200);
  } finally {
    globalThis.fetch = original;
  }
  assert.equal(calls[1].url, "https://api.vercel.com/v1/integrations/deploy/prj_1/hook");
});

test("revalidate: deploy hook som svarar fel → 502 utan att läcka URL:en (inte heller i loggen)", async (t) => {
  const logged = [];
  t.mock.method(console, "error", (...args) => logged.push(args.join(" ")));
  const secret = "https://api.vercel.com/v1/integrations/deploy/prj_1/hemlig-token";
  const res = await createRevalidateEndpoint({ apiKey: KEY, deployHookUrl: secret, fetch: async () => new Response("nej", { status: 404 }) })({ request: webhook() });
  assert.equal(res.status, 502);
  const json = await res.json();
  assert.equal(json.revalidated, false);
  assert.equal(json.deployHook, "failed");
  assert.match(json.error, /api\.vercel\.com.*HTTP 404/);
  assert.ok(!JSON.stringify(json).includes("hemlig-token"));

  const unreachable = await createRevalidateEndpoint({
    apiKey: KEY,
    deployHookUrl: secret,
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
  })({ request: webhook() });
  assert.equal(unreachable.status, 502);
  assert.match((await unreachable.json()).error, /gick inte att nå/);
  assert.equal(logged.length, 2);
  assert.match(logged[0], /revalidate svarade 502: Deploy hooken \(api\.vercel\.com\) svarade HTTP 404/);
  assert.ok(!logged.join("\n").includes("hemlig-token"), "hookens URL hamnar aldrig i loggen");
});

test("revalidate: ogiltig deploy hook (http mot extern värd, inloggning i URL) nekas", async () => {
  for (const hook of ["http://example.com/hook", "https://user:pw@example.com/hook", "inte-en-url"]) {
    const res = await createRevalidateEndpoint({ apiKey: KEY, deployHookUrl: hook, fetch: async () => assert.fail("ska inte anropas") })({ request: webhook() });
    assert.equal(res.status, 502, hook);
    assert.match((await res.json()).error, /ingen giltig https-adress/);
  }
  assert.equal(validDeployHook("http://localhost:8787/h")?.hostname, "localhost");
  assert.equal(validDeployHook("http://example.com/h"), null);
});

test("revalidate: statisk sajt utan deploy hook → 500 med tydlig förklaring (även i serverloggen); med hook → ok", async (t) => {
  const logged = [];
  t.mock.method(console, "error", (...args) => logged.push(args.join(" ")));
  const POST = createRevalidateEndpoint({ apiKey: KEY, staticOutput: true });
  const res = await POST({ request: webhook() });
  assert.equal(res.status, 500);
  // Panelens felrad visar bara "Svarade HTTP 500 … kolla dess loggar" — förklaringen ska stå där.
  assert.equal(logged.length, 1, "en rad i serverloggen");
  assert.match(logged[0], /^sitecms: revalidate svarade 500: Sajten är statisk/);
  const json = await res.json();
  assert.equal(json.revalidated, false);
  assert.equal(json.error, STATIC_WITHOUT_HOOK_MESSAGE);
  assert.match(json.error, /SITECMS_DEPLOY_HOOK_URL/);
  assert.equal(json.deployHook, "not-configured");

  // Fel signatur får aldrig förklaringen (den ligger bakom verifieringen).
  const unauth = await POST({ request: webhook("annan") });
  assert.equal(unauth.status, 401);
  assert.doesNotMatch(await unauth.text(), /deploy hook/i);
  assert.equal(logged.length, 1, "fel signatur loggar inte förklaringen");

  const withHook = await createRevalidateEndpoint({ apiKey: KEY, staticOutput: true, deployHookUrl: "https://hooks.example.test/x", fetch: async () => new Response(null, { status: 200 }) })({ request: webhook() });
  assert.equal(withHook.status, 200);
});

test("revalidate: onRevalidate körs efter cachen och deploy hooken", async () => {
  const order = [];
  const POST = createRevalidateEndpoint({
    apiKey: KEY,
    deployHookUrl: "https://hooks.example.test/x",
    fetch: async () => {
      order.push("hook");
      return new Response(null, { status: 200 });
    },
    onRevalidate: () => {
      order.push("egen");
    },
  });
  assert.equal((await POST({ request: webhook() })).status, 200);
  assert.deepEqual(order, ["hook", "egen"]);
});

test("revalidate: GET ger 405 med Allow: POST", async () => {
  const res = revalidateMethodNotAllowed();
  assert.equal(res.status, 405);
  assert.equal(res.headers.get("allow"), "POST");
});

test("triggerDeployHook: tidsgräns och svar utan kropp", async () => {
  const slow = await triggerDeployHook("https://hooks.example.test/x", {
    timeoutMs: 20,
    // AbortSignal.timeout håller inte händelseloopen vid liv (en riktig fetch gör det), så en timer gör det här.
    fetch: (_url, init) =>
      new Promise((_resolve, reject) => {
        const keepAlive = setInterval(() => {}, 1000);
        init.signal.addEventListener("abort", () => {
          clearInterval(keepAlive);
          reject(init.signal.reason);
        });
      }),
  });
  assert.equal(slow.ok, false);
  assert.match(slow.message, /gick inte att nå/);
  const ok = await triggerDeployHook("https://hooks.example.test/x", { fetch: async () => new Response(null, { status: 204 }) });
  assert.deepEqual(ok, { ok: true, status: 204 });
});

// --- events ---------------------------------------------------------------

function eventRequest(payload, headers = {}) {
  return new Request("https://kund.se/api/sitecms/events", {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", "user-agent": "Mozilla/5.0 Chrome/130", ...headers },
    body: JSON.stringify(payload),
  });
}
function recorder() {
  const sent = [];
  const fn = async (url, init) => {
    sent.push({ url: String(url), key: init.headers["x-api-key"], event: JSON.parse(init.body).events[0], method: init.method });
    return new Response(null, { status: 204 });
  };
  return { sent, fn };
}

test("events: vidarebefordras till sitecms med x-api-key, clientAddress som ip", async () => {
  const { sent, fn } = recorder();
  const POST = createEventsEndpoint({ apiKey: KEY, apiUrl: "https://cms.example.test", fetch: fn });
  const res = await POST({ request: eventRequest({ p: "/om-oss", r: "https://www.google.com/", q: "?utm_source=x" }, { "x-vercel-ip-country": "SE" }), clientAddress: "198.51.100.7" });
  assert.equal(res.status, 204);
  assert.equal(sent.length, 1);
  assert.equal(sent[0].url, "https://cms.example.test/api/v1/site/events");
  assert.equal(sent[0].method, "POST");
  assert.equal(sent[0].key, KEY);
  assert.deepEqual(sent[0].event, { p: "/om-oss", r: "https://www.google.com/", q: "utm_source=x", ua: "Mozilla/5.0 Chrome/130", ip: "198.51.100.7", c: "SE" });
});

test("events: lokal clientAddress + proxy-header → proxyns x-forwarded-for; utan proxy → clientAddress", async () => {
  const { sent, fn } = recorder();
  const POST = createEventsEndpoint({ apiKey: KEY, fetch: fn });
  await POST({ request: eventRequest({ p: "/" }, { "x-forwarded-for": "203.0.113.9, 10.0.0.2" }), clientAddress: "127.0.0.1" });
  await POST({ request: eventRequest({ p: "/" }), clientAddress: "127.0.0.1" });
  await POST({ request: eventRequest({ p: "/" }, { "x-forwarded-for": "203.0.113.9" }), clientAddress: "198.51.100.7" });
  assert.deepEqual(
    sent.map((s) => s.event.ip),
    ["203.0.113.9", "127.0.0.1", "198.51.100.7"],
  );
});

test("events: clientAddress som kastar (förrenderat/adapter utan stöd) → ip från headers", async () => {
  const { sent, fn } = recorder();
  const POST = createEventsEndpoint({ apiKey: KEY, fetch: fn });
  const context = {
    request: eventRequest({ p: "/" }, { "x-real-ip": "203.0.113.50" }),
    get clientAddress() {
      throw new Error("Astro.clientAddress finns inte");
    },
  };
  const res = await POST(context);
  assert.equal(res.status, 204);
  assert.equal(sent[0].event.ip, "203.0.113.50");
});

test("events: alltid 204 — utan nyckel, ogiltig body och när sitecms svarar fel", async () => {
  const { sent, fn } = recorder();
  assert.equal((await createEventsEndpoint({ apiKey: "", fetch: fn })({ request: eventRequest({ p: "/" }) })).status, 204);
  assert.equal((await createEventsEndpoint({ apiKey: KEY, fetch: fn })({ request: new Request("https://kund.se/", { method: "POST", body: "inte json" }) })).status, 204);
  assert.equal((await createEventsEndpoint({ apiKey: KEY, fetch: fn })({ request: eventRequest({ saknar: "p" }) })).status, 204);
  assert.equal(sent.length, 0, "inget skickas vidare");
  const failing = createEventsEndpoint({ apiKey: KEY, fetch: async () => new Response("fel", { status: 500 }) });
  assert.equal((await failing({ request: eventRequest({ p: "/" }) })).status, 204);
});

test("pickClientIp / isPrivateAddress", () => {
  for (const a of ["127.0.0.1", "10.1.2.3", "192.168.1.5", "172.16.0.1", "172.31.255.1", "::1", "::ffff:127.0.0.1", "fd12::1", "fe80::1", "169.254.1.1"]) {
    assert.equal(isPrivateAddress(a), true, a);
  }
  for (const a of ["198.51.100.7", "172.32.0.1", "8.8.8.8", "2001:db8::1"]) assert.equal(isPrivateAddress(a), false, a);
  assert.equal(pickClientIp(new Headers(), undefined), undefined);
  assert.equal(pickClientIp(new Headers(), " 198.51.100.7 "), "198.51.100.7");
  assert.equal(pickClientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }), "10.0.0.1"), undefined);
  assert.equal(pickClientIp(new Headers({ "x-forwarded-for": "1.2.3.4" }), "198.51.100.7"), "198.51.100.7");
});

// --- preview --------------------------------------------------------------

function previewRoute(token = "pv_token", extra = "", url = "https://kund.se") {
  return { request: new Request(`${url}/api/sitecms/preview?token=${token}${extra}`) };
}
function panelFetch(status = 200, panelOrigin = "https://sitecms.se") {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url: String(url), key: init.headers["x-api-key"], token: init.headers["x-sitecms-preview"] });
    return status === 200 ? Response.json({ ok: true, panelOrigin, expiresAt: null }) : Response.json({ error: "Ogiltig" }, { status });
  };
  return { calls, fn };
}

test("preview: giltig token → 307, riktiga cookies (HttpOnly) plus läsbar panel-cookie", async () => {
  const { calls, fn } = panelFetch();
  const GET = createPreviewEndpoint({ apiKey: KEY, fetch: fn });
  const res = await GET(previewRoute("pv_token", "&path=/om-oss%3Fa%3D1"));
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "/om-oss?a=1");
  assert.equal(res.headers.get("referrer-policy"), "no-referrer");
  assert.deepEqual(calls, [{ url: "https://sitecms.se/api/v1/site/preview", key: KEY, token: "pv_token" }]);
  const cookies = res.headers.getSetCookie();
  const byName = Object.fromEntries(cookies.map((c) => [c.split("=")[0], c]));
  assert.ok(byName.sitecms_preview && byName.sitecms_preview_origin && byName.sitecms_preview_panel);
  assert.match(byName.sitecms_preview, /HttpOnly/);
  assert.match(byName.sitecms_preview_origin, /HttpOnly/);
  assert.doesNotMatch(byName.sitecms_preview_panel, /HttpOnly/);
  assert.match(byName.sitecms_preview_panel, /^sitecms_preview_panel=https%3A%2F%2Fsitecms\.se;/);
  // I produktion (inte localhost): Secure, SameSite=None, Partitioned på alla tre.
  for (const c of [byName.sitecms_preview, byName.sitecms_preview_panel]) assert.match(c, /Secure; SameSite=None; Partitioned/);
  assert.match(byName.sitecms_preview_panel, /Max-Age=7200/);
});

test("preview: på http://localhost används lax-cookies utan Secure/Partitioned", async () => {
  const { fn } = panelFetch();
  const GET = createPreviewEndpoint({ apiKey: KEY, fetch: fn });
  const res = await GET(previewRoute("pv_token", "", "http://localhost:4321"));
  assert.equal(res.status, 307);
  for (const c of res.headers.getSetCookie()) {
    assert.match(c, /SameSite=Lax/);
    assert.doesNotMatch(c, /Secure|Partitioned/);
  }
});

test("preview: ogiltig token → 401 svensk felsida utan token, inga cookies", async () => {
  const { fn } = panelFetch(401);
  const res = await createPreviewEndpoint({ apiKey: KEY, fetch: fn })(previewRoute("hemlig_pv"));
  assert.equal(res.status, 401);
  const html = await res.text();
  assert.match(html, /Förhandsgranskningen kunde inte startas/);
  assert.ok(!html.includes("hemlig_pv"));
  assert.equal(res.headers.getSetCookie().length, 0);
});

test("preview: saknad nyckel → 500; sitecms onåbart → 401 med förklaring", async () => {
  const noKey = await createPreviewEndpoint({ apiKey: "" })(previewRoute());
  assert.equal(noKey.status, 500);
  assert.match(await noKey.text(), /CMS_API_KEY saknas/);
  const down = await createPreviewEndpoint({
    apiKey: KEY,
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
  })(previewRoute());
  assert.equal(down.status, 401);
  assert.match(await down.text(), /gick inte att nå/);
});

test("preview: ?disable=1 rensar alla tre cookies och går vidare till path", async () => {
  const res = await createPreviewEndpoint({ apiKey: KEY })({ request: new Request("https://kund.se/api/sitecms/preview?disable=1&path=/blogg") });
  assert.equal(res.status, 307);
  assert.equal(res.headers.get("location"), "/blogg");
  const cookies = res.headers.getSetCookie();
  for (const name of ["sitecms_preview", "sitecms_preview_origin", "sitecms_preview_panel"]) {
    const c = cookies.find((x) => x.startsWith(`${name}=`));
    assert.ok(c, name);
    assert.match(c, /Max-Age=0/);
  }
});

test("preview: path som pekar utanför sajten blir /", async () => {
  const { fn } = panelFetch();
  const GET = createPreviewEndpoint({ apiKey: KEY, fetch: fn });
  for (const evil of ["//evil.se", "https://evil.se/", "/\\evil.se"]) {
    const res = await GET(previewRoute("pv_token", `&path=${encodeURIComponent(evil)}`));
    assert.equal(res.headers.get("location"), "/", evil);
  }
});

// --- env vid körning (Cloudflare och andra plattformar utan process.env) ----

test("env: revalidate, events och preview läser locals.runtime.env (eller env-option) vid anropet", async () => {
  const runtime = { CMS_API_KEY: KEY, CMS_API_URL: "https://cms.example.test" };
  const locals = { runtime: { env: runtime } };

  // revalidate: nyckel och deploy hook ur plattformens env.
  const hookCalls = [];
  const hookFetch = async (url) => (hookCalls.push(String(url)), new Response("{}", { status: 200 }));
  runtime.SITECMS_DEPLOY_HOOK_URL = "https://api.netlify.com/build_hooks/cf";
  const rev = await createRevalidateEndpoint({ fetch: hookFetch })({ request: webhook(), locals });
  assert.equal(rev.status, 200);
  assert.equal((await rev.json()).deployHook, "triggered");
  assert.deepEqual(hookCalls, ["https://api.netlify.com/build_hooks/cf"]);
  delete runtime.SITECMS_DEPLOY_HOOK_URL;
  // Utan env → ingen nyckel → 500.
  assert.equal((await createRevalidateEndpoint()({ request: webhook(), locals: {} })).status, 500);
  // env-option vinner över locals.
  assert.equal((await createRevalidateEndpoint({ env: { CMS_API_KEY: "annan" } })({ request: webhook(), locals })).status, 401);

  // events: nyckel och adress ur env; body som application/json (kärnans klient) eller text/plain.
  const { sent, fn } = recorder();
  const POST = createEventsEndpoint({ fetch: fn });
  for (const ct of ["application/json", "text/plain;charset=UTF-8"]) {
    const res = await POST({ request: eventRequest({ p: "/" }, { "content-type": ct }), clientAddress: "198.51.100.7", locals });
    assert.equal(res.status, 204);
  }
  assert.equal(sent.length, 2);
  assert.equal(sent[0].url, "https://cms.example.test/api/v1/site/events");
  assert.equal(sent[0].key, KEY);

  // preview: nyckel och adress ur env.
  const { calls, fn: pf } = panelFetch();
  const res = await createPreviewEndpoint({ fetch: pf })({ ...previewRoute("pv_token"), locals });
  assert.equal(res.status, 307);
  assert.deepEqual(calls, [{ url: "https://cms.example.test/api/v1/site/preview", key: KEY, token: "pv_token" }]);
});
