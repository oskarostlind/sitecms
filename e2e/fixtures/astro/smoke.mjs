#!/usr/bin/env node
// Rökprov för sitecms-astro: bygger fixturen (Astro SSR + node-adaptern), startar den mot en liten
// mock av sitecms API och kontrollerar att innehåll, revalidate, trafikpixel och förhandsgranskning
// fungerar hela vägen — och att API-nyckeln aldrig syns i HTML eller klientskript.
//
//   node smoke.mjs            (från e2e/fixtures/astro, efter `npm ci` i packages/)
//   node smoke.mjs --browser  dessutom: förhandsgranskningen i en riktig webbläsare (iframe, postMessage,
//                             direkt textbyte). Kräver playwright-core och Chrome/Chromium (CHROME_PATH
//                             eller en vanlig sökväg); hoppas annars över.
//
// Kräver Node >=22.23.4 (Astro 7) och nätverk mot npm-registret första gången (npm install i fixturen).
import { spawn, spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const FIXTURE = dirname(fileURLToPath(import.meta.url));
const PKG = process.env.SITECMS_ASTRO_PKG ?? resolve(FIXTURE, "../../../packages/sitecms-astro");
const KEY = `sk_smoke_${randomBytes(12).toString("hex")}`;
const PREVIEW_TOKEN = `pv_${randomBytes(8).toString("hex")}`;
// Panelens origin = mockens (som i produktion, där CMS_API_URL och panelen delar origin). Sätts när mocken lyssnar.
let panelOrigin = "https://panel.example.test";

// ---------------------------------------------------------------------------
// Mock av sitecms API
// ---------------------------------------------------------------------------

const state = {
  heroTitle: "Välkommen till Kundens sajt",
  panelFrameSrc: "about:blank",
  /** Alla anrop mot mocken, för kontroller. */
  requests: [],
};

const POSTS = [
  { slug: "forsta-nyheten", title: "Första nyheten", excerpt: "Kort om den första.", coverImage: null, coverImageAlt: null, publishedAt: "2026-11-01T08:00:00.000Z" },
  { slug: "andra-nyheten", title: "Andra nyheten", excerpt: null, coverImage: null, coverImageAlt: null, publishedAt: "2026-10-20T08:00:00.000Z" },
];

function content(preview) {
  const block = (key, type, value, extra = {}) => ({ key, type, value, alt: null, html: null, ...extra });
  return {
    site: { name: "Kundens sajt", domain: "kund.example" },
    pages: [
      {
        slug: "home",
        title: "Startsida",
        blocks: [
          block("hero.title", "text", preview ? "Förhandsgranskad rubrik" : state.heroTitle),
          block("hero.image", "image", "https://img.example/hero.jpg", { alt: "Maskin på arbetsplats" }),
          block("intro.body", "richtext", "Intro **fet**", { html: "<p>Intro <strong>fet</strong></p>" }),
          block("footer.text", "text", preview ? "Fotnot (förhandsgranskning)" : "Fotnot: Kundens sajt AB"),
        ],
      },
    ],
    services: [
      { title: "Dränering", description: "Dränering runt hus", price: "från 950 kr/h" },
      { title: "Markarbete", description: null, price: null },
    ],
    seo: [{ pageSlug: "home", title: "Kundens sajt — start", description: "Mark och dränering i Norrbotten", ogImage: null }],
    ...(preview ? { preview: true } : {}),
  };
}

const mock = createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const url = new URL(req.url, "http://mock");
    if (url.pathname === "/__panel") {
      // Stand-in för sitecms-panelen (bara för --browser): bäddar in sajten i en iframe och loggar meddelanden.
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return res.end(`<!doctype html><iframe id="site" width="900" height="600" src="${state.panelFrameSrc}"></iframe>
<script>window.log = []; addEventListener("message", (e) => window.log.push({ origin: e.origin, data: e.data }));</script>`);
    }
    const record = { method: req.method, path: url.pathname, key: req.headers["x-api-key"], preview: req.headers["x-sitecms-preview"], headers: req.headers, body: raw };
    state.requests.push(record);
    const send = (status, body) => {
      if (body === undefined) {
        res.writeHead(status);
        return res.end();
      }
      res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(body));
    };
    const m = url.pathname.match(/^\/api\/v1\/site\/(.+)$/);
    if (!m) return send(404, { error: "Hittades inte." });
    if (req.headers["x-api-key"] !== KEY) return send(401, { error: "Ogiltig API-nyckel." });
    const route = m[1];
    if (route === "health") return send(200, { ok: true, site: { name: "Kundens sajt", slug: "kund" }, pages: 1, lastSchemaSyncAt: null });
    if (route === "content") return send(200, content(req.headers["x-sitecms-preview"] === PREVIEW_TOKEN));
    if (route === "posts") return send(200, { posts: POSTS });
    if (route.startsWith("posts/")) {
      const post = POSTS.find((p) => p.slug === decodeURIComponent(route.slice(6)));
      return post ? send(200, { post: { ...post, body: "Brödtext", bodyHtml: "<p>Brödtext för inlägget.</p>" } }) : send(404, { error: "Inlägget finns inte." });
    }
    if (route === "preview") {
      return req.headers["x-sitecms-preview"] === PREVIEW_TOKEN
        ? send(200, { ok: true, panelOrigin, expiresAt: new Date(Date.now() + 7200_000).toISOString() })
        : send(401, { error: "Ogiltig token." });
    }
    if (route === "events" && req.method === "POST") return send(204);
    return send(404, { error: "Hittades inte." });
  });
});

// ---------------------------------------------------------------------------
// Hjälpare
// ---------------------------------------------------------------------------

let passed = 0;
const failures = [];
function check(name, condition, detail = "") {
  if (condition) {
    passed++;
    console.log(`✔ ${name}`);
  } else {
    failures.push(name);
    console.log(`✖ ${name}${detail ? `\n    ${String(detail).split("\n").join("\n    ")}` : ""}`);
  }
}

function freePort() {
  return new Promise((ok, fail) => {
    const s = createNetServer();
    s.once("error", fail);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });
}

function sign(apiKey, timestamp, rawBody) {
  const keyHash = createHash("sha256").update(apiKey, "utf8").digest("hex");
  return createHmac("sha256", Buffer.from(keyHash, "utf8")).update(`${timestamp}.${rawBody}`, "utf8").digest("hex");
}

function run(cmd, args, options) {
  const r = spawnSync(cmd, args, { encoding: "utf8", ...options });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} avslutades med ${r.status}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
}

const eventsReceived = () => state.requests.filter((r) => r.method === "POST" && r.path.endsWith("/events"));
const contentCalls = () => state.requests.filter((r) => r.path.endsWith("/content"));

// ---------------------------------------------------------------------------
// Körning
// ---------------------------------------------------------------------------

let app = null;
let appLog = "";

async function main() {
  await new Promise((r) => mock.listen(0, "127.0.0.1", r));
  const mockUrl = `http://127.0.0.1:${mock.address().port}`;
  panelOrigin = mockUrl;

  // Paketet och fixturens beroenden.
  if (!existsSync(join(PKG, "dist", "index.js"))) {
    console.log("Bygger packages/sitecms-astro …");
    run("npm", ["run", "build"], { cwd: PKG });
  }
  if (!existsSync(join(FIXTURE, "node_modules", "astro"))) {
    console.log("npm install i fixturen …");
    run("npm", ["install", "--no-audit", "--no-fund"], { cwd: FIXTURE });
  }

  const env = {
    ...process.env,
    ASTRO_TELEMETRY_DISABLED: "1",
    CMS_API_URL: mockUrl,
    CMS_API_KEY: KEY,
    // Minnescachen på: bevisar att revalidate-routen faktiskt tömmer den.
    SITECMS_CACHE_SECONDS: "3600",
  };
  delete env.CMS_SITE;
  delete env.SITECMS_DEPLOY_HOOK_URL;

  console.log("Bygger fixturen (astro build) …");
  run("npx", ["astro", "build"], { cwd: FIXTURE, env });
  check("astro build lyckas (output: server, node-adaptern)", existsSync(join(FIXTURE, "dist", "server", "entry.mjs")));

  const port = await freePort();
  app = spawn(process.execPath, [join(FIXTURE, "dist", "server", "entry.mjs")], {
    cwd: FIXTURE,
    env: { ...env, HOST: "127.0.0.1", PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  app.stdout.on("data", (d) => (appLog += d));
  app.stderr.on("data", (d) => (appLog += d));
  const base = `http://127.0.0.1:${port}`;
  const started = Date.now();
  for (;;) {
    if (app.exitCode !== null) throw new Error(`Appen avslutades direkt (${app.exitCode}):\n${appLog}`);
    try {
      await fetch(`${base}/`, { signal: AbortSignal.timeout(2000) });
      break;
    } catch {
      if (Date.now() - started > 30_000) throw new Error(`Appen svarade inte inom 30 s:\n${appLog}`);
      await new Promise((r) => setTimeout(r, 150));
    }
  }
  console.log(`Appen kör på ${base}, mocken på ${mockUrl}\n`);

  // 1. Startsidan: block, editable, tjänster, inlägg, SEO
  const home = await fetch(`${base}/`);
  const html = await home.text();
  check("GET / → 200", home.status === 200, home.status);
  check("blockvärdet för hero.title renderas", html.includes("Välkommen till Kundens sajt"));
  check("editable() ger data-sitecms på rubriken", html.includes('data-sitecms="home:hero.title"'));
  check("bildblock (src + alt) renderas", html.includes("https://img.example/hero.jpg") && html.includes("Maskin på arbetsplats"));
  check("richtext-blocket renderas som HTML", html.includes("<p>Intro <strong>fet</strong></p>"));
  check("tjänsterna renderas", html.includes("Dränering") && html.includes("från 950 kr/h") && html.includes("Markarbete"));
  check("inläggen renderas", html.includes("Första nyheten") && html.includes('href="/blogg/forsta-nyheten"'));
  check("SEO-titeln hamnar i <title>", html.includes("<title>Kundens sajt — start</title>"));
  check("komponent utan argument (kontext) renderar fotnoten", html.includes("Fotnot: Kundens sajt AB") && html.includes('data-sitecms="home:footer.text"'));
  check("API-nyckeln finns inte i HTML:en", !html.includes(KEY));
  const scriptSrcs = [...html.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map((m) => m[1]);
  check("klientskriptet (statistik + förhandsgranskning) är injicerat på sidan", scriptSrcs.length > 0, html.slice(0, 600));
  let clientCode = "";
  for (const src of scriptSrcs) clientCode += await (await fetch(new URL(src, base))).text();
  check("klientskriptet pekar på /api/sitecms/events", clientCode.includes("/api/sitecms/events"));
  check("API-nyckeln finns inte i klientskripten", !clientCode.includes(KEY));

  // 2. Blogg
  const list = await (await fetch(`${base}/blogg`)).text();
  check("/blogg listar inläggen", list.includes("Första nyheten") && list.includes("Andra nyheten") && list.includes("Kort om den första."));
  const post = await fetch(`${base}/blogg/forsta-nyheten`);
  const postHtml = await post.text();
  check("/blogg/[slug] renderar inlägget", post.status === 200 && postHtml.includes("<p>Brödtext för inlägget.</p>"));
  check("okänt inlägg → 404", (await fetch(`${base}/blogg/finns-inte`)).status === 404);
  check("API-nyckeln finns inte i inläggssidan", !postHtml.includes(KEY) && !list.includes(KEY));

  const comp = await (await fetch(`${base}/komponent`)).text();
  check('<SitecmsAnalytics /> renderar sin markör med endpoint', comp.includes('<template data-sitecms-analytics data-endpoint="/api/sitecms/events" data-history="true">'));
  let compCode = "";
  for (const src of [...comp.matchAll(/<script[^>]*type="module"[^>]*src="([^"]+)"/g)].map((m) => m[1])) compCode += await (await fetch(new URL(src, base))).text();
  check("komponentens skript startar statistiken (och nyckeln finns inte i det)", compCode.includes("data-sitecms-analytics") && !compCode.includes(KEY) && !comp.includes(KEY));

  // 3. Revalidate: cachen, ändrat mock-värde, signatur
  state.heroTitle = "Ny rubrik efter ändring";
  const cached = await (await fetch(`${base}/`)).text();
  check("minnescachen: ändringen syns inte före revalidate", cached.includes("Välkommen till Kundens sajt") && !cached.includes("Ny rubrik efter ändring"));

  const revalidateUrl = `${base}/api/sitecms/revalidate`;
  const body = JSON.stringify({ event: "content.updated", site: "kund", timestamp: Math.floor(Date.now() / 1000) });
  const ts = Math.floor(Date.now() / 1000);
  const badRes = await fetch(revalidateUrl, {
    method: "POST",
    headers: { "content-type": "application/json", "x-sitecms-timestamp": String(ts), "x-sitecms-signature": `v1=${sign("fel-nyckel", ts, body)}` },
    body,
  });
  check("revalidate med fel signatur → 401", badRes.status === 401, badRes.status);
  const stillCached = await (await fetch(`${base}/`)).text();
  check("fel signatur tömmer inte cachen", stillCached.includes("Välkommen till Kundens sajt"));
  const noSig = await fetch(revalidateUrl, { method: "POST", headers: { "content-type": "application/json" }, body });
  check("revalidate utan signatur → 401", noSig.status === 401, noSig.status);
  const getRes = await fetch(revalidateUrl);
  check("GET på revalidate → 405 med Allow: POST", getRes.status === 405 && getRes.headers.get("allow") === "POST", getRes.status);

  const okRes = await fetch(revalidateUrl, {
    method: "POST",
    headers: { "content-type": "application/json", "x-sitecms-timestamp": String(ts), "x-sitecms-signature": `v1=${sign(KEY, ts, body)}` },
    body,
  });
  const okJson = await okRes.json().catch(() => null);
  check("revalidate med rätt signatur → 200 { revalidated: true }", okRes.status === 200 && okJson?.revalidated === true, JSON.stringify(okJson));
  check("revalidate svarar att cachen tömdes", okJson?.cacheCleared > 0 && okJson?.deployHook === "not-configured", JSON.stringify(okJson));
  const fresh = await (await fetch(`${base}/`)).text();
  check("ändrat mock-värde syns efter revalidate", fresh.includes("Ny rubrik efter ändring") && !fresh.includes("Välkommen till Kundens sajt"));

  // 4. Trafikpixeln: vidarebefordras med x-api-key
  const beforeEvents = eventsReceived().length;
  const ev = await fetch(`${base}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", "user-agent": "Mozilla/5.0 (smoke) Chrome/130", "x-forwarded-for": "203.0.113.9, 10.0.0.1", "x-vercel-ip-country": "SE" },
    body: JSON.stringify({ p: "/blogg", r: "https://www.google.com/", q: "utm_source=nyhetsbrev" }),
  });
  check("events → 204", ev.status === 204, ev.status);
  const forwarded = eventsReceived().at(-1);
  check("eventet vidarebefordras till sitecms", eventsReceived().length === beforeEvents + 1);
  check("eventet bär x-api-key", forwarded?.key === KEY, forwarded?.key);
  const sent = (() => {
    try {
      return JSON.parse(forwarded?.body ?? "").events?.[0];
    } catch {
      return null;
    }
  })();
  check("eventets innehåll: sida, referrer, utm, user agent, land", sent?.p === "/blogg" && sent?.r === "https://www.google.com/" && sent?.q === "utm_source=nyhetsbrev" && /Chrome/.test(sent?.ua ?? "") && sent?.c === "SE", JSON.stringify(sent));
  check("besökarens IP kommer ur proxyns x-forwarded-for (clientAddress är lokal)", sent?.ip === "203.0.113.9", JSON.stringify(sent));
  const direct = await fetch(`${base}/api/sitecms/events`, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ p: "/" }) });
  const directEvent = JSON.parse(eventsReceived().at(-1)?.body ?? "{}").events?.[0];
  check("utan proxy används Astros clientAddress", direct.status === 204 && directEvent?.ip === "127.0.0.1", JSON.stringify(directEvent));
  const junk = await fetch(`${base}/api/sitecms/events`, { method: "POST", headers: { "content-type": "text/plain" }, body: "inte json" });
  check("ogiltig body → 204 och inget skickas vidare", junk.status === 204 && eventsReceived().length === beforeEvents + 2);
  // Klienten (sitecms-js/analytics-client) skickar application/json: Astros origin-kontroll gäller bara
  // formulärtyper, så en Origin som inte matchar (bakom en proxy) stoppar inte pixeln.
  const asJson = await fetch(`${base}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://kund.example", "user-agent": "Mozilla/5.0 (smoke) Chrome/130" },
    body: JSON.stringify({ p: "/json" }),
  });
  const jsonEvent = JSON.parse(eventsReceived().at(-1)?.body ?? "{}").events?.[0];
  check("application/json med annan Origin (som bakom en proxy) → 204 och vidare till sitecms", asJson.status === 204 && jsonEvent?.p === "/json", `${asJson.status} ${JSON.stringify(jsonEvent)}`);

  // 5. Förhandsgranskning: preview-routen, cookies, token vidare till sitecms, frame-ancestors
  const bad = await fetch(`${base}/api/sitecms/preview?token=fel&path=/`, { redirect: "manual" });
  const badHtml = await bad.text();
  check("preview med fel token → 401 med svensk felsida", bad.status === 401 && badHtml.includes("Förhandsgranskningen kunde inte startas") && !badHtml.includes("fel&"));
  const start = await fetch(`${base}/api/sitecms/preview?token=${PREVIEW_TOKEN}&path=/`, { redirect: "manual" });
  const cookies = start.headers.getSetCookie();
  check("preview med giltig token → 307 till /", start.status === 307 && start.headers.get("location") === "/", `${start.status} ${start.headers.get("location")}`);
  const cookieNames = cookies.map((c) => c.split("=")[0]);
  check("cookies: sitecms_preview, sitecms_preview_origin och sitecms_preview_panel", ["sitecms_preview", "sitecms_preview_origin", "sitecms_preview_panel"].every((n) => cookieNames.includes(n)), cookies.join("\n"));
  check("sitecms_preview är HttpOnly, panel-cookien läsbar för skriptet", /HttpOnly/i.test(cookies.find((c) => c.startsWith("sitecms_preview="))) && !/HttpOnly/i.test(cookies.find((c) => c.startsWith("sitecms_preview_panel="))));
  check("panel-cookien bär panelens origin", decodeURIComponent(cookies.find((c) => c.startsWith("sitecms_preview_panel=")).split(";")[0].split("=")[1]) === panelOrigin);
  const cookieHeader = cookies.map((c) => c.split(";")[0]).join("; ");

  const callsBefore = contentCalls().length;
  const pv = await fetch(`${base}/`, { headers: { cookie: cookieHeader } });
  const pvHtml = await pv.text();
  check("förhandsgranskad sida visar osparad rubrik (explicit request: Astro)", pv.status === 200 && pvHtml.includes("Förhandsgranskad rubrik"));
  check("förhandsgranskad sida visar osparad fotnot (kontext utan argument)", pvHtml.includes("Fotnot (förhandsgranskning)"));
  const previewCalls = contentCalls().slice(callsBefore).filter((r) => r.preview === PREVIEW_TOKEN);
  check("token skickades vidare till sitecms som x-sitecms-preview, med x-api-key", previewCalls.length >= 1 && previewCalls.every((r) => r.key === KEY), JSON.stringify(contentCalls().slice(callsBefore).map((r) => r.preview)));
  const csp = pv.headers.get("content-security-policy") ?? "";
  // Standard: origin för CMS_API_URL (här mocken) plus https://www.sitecms.se.
  check("frame-ancestors släpper in panelen (och 'self')", csp.startsWith(`frame-ancestors 'self' ${mockUrl}`) && csp.includes("https://www.sitecms.se"), csp);
  check("förhandsgranskningen cachas inte", /no-store/.test(pv.headers.get("cache-control") ?? ""));
  check("API-nyckeln och token finns inte i förhandsgranskningens HTML", !pvHtml.includes(KEY) && !pvHtml.includes(PREVIEW_TOKEN));
  const normal = await fetch(`${base}/`);
  const normalCsp = normal.headers.get("content-security-policy");
  check("utan preview-cookie: sparat innehåll och ingen frame-ancestors", (await normal.text()).includes("Ny rubrik efter ändring") && !normalCsp);

  const stop = await fetch(`${base}/api/sitecms/preview?disable=1&path=/blogg`, { redirect: "manual" });
  const stopCookies = stop.headers.getSetCookie();
  check("?disable=1 → 307 och rensade cookies", stop.status === 307 && stop.headers.get("location") === "/blogg" && ["sitecms_preview=", "sitecms_preview_origin=", "sitecms_preview_panel="].every((n) => stopCookies.some((c) => c.startsWith(n) && /Max-Age=0/i.test(c))), stopCookies.join("\n"));

  if (process.argv.includes("--browser")) await browserChecks({ base, mockUrl });

  console.log(`\n${passed} kontroller godkända, ${failures.length} underkända.`);
}

/** Förhandsgranskningen i en riktig webbläsare: panelen (mocken) bäddar in sajten, sajten säger "ready" och byter text direkt. */
async function browserChecks({ base, mockUrl }) {
  console.log("\nWebbläsarkontroller (--browser)");
  let playwright;
  try {
    playwright = await import("playwright-core");
  } catch {
    console.log("• hoppar över: playwright-core finns inte (kör npm ci i repots rot)");
    return;
  }
  const candidates = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
  const executablePath = candidates.find((p) => existsSync(p));
  let browser;
  try {
    browser = await playwright.chromium.launch({ executablePath, headless: true });
  } catch (err) {
    console.log(`• hoppar över: ingen webbläsare gick att starta (${String(err.message).split("\n")[0]})`);
    return;
  }
  try {
    state.panelFrameSrc = `${base}/api/sitecms/preview?token=${PREVIEW_TOKEN}&path=/`;
    const page = await browser.newPage();
    await page.goto(`${mockUrl}/__panel`);
    const ready = await page
      .waitForFunction(() => window.log.find((m) => m.data?.source === "sitecms-preview" && m.data.type === "ready"), null, { timeout: 15_000 })
      .then((h) => h.jsonValue())
      .catch(() => null);
    check("sajten i iframen skickar ready till panelen (rätt origin, protokoll v1)", ready?.origin === base && ready.data.v === 1, JSON.stringify(ready));
    const fields = ready?.data.fields?.map((f) => `${f.page}:${f.key}`) ?? [];
    check("ready listar de editable()-markerade fälten", ["home:hero.title", "home:hero.image", "home:intro.body", "home:footer.text"].every((f) => fields.includes(f)), fields.join(", "));
    const frame = page.frames().find((f) => f.url().startsWith(base));
    check("sidan visar förhandsgranskningens rubrik i iframen", (await frame.textContent("h1")) === "Förhandsgranskad rubrik");
    check("sidan är markerad som förhandsgranskning (data-sitecms-preview)", await frame.evaluate(() => document.documentElement.hasAttribute("data-sitecms-preview")));
    await page.evaluate((origin) => {
      document.getElementById("site").contentWindow.postMessage({ source: "sitecms", v: 1, type: "patch", page: "home", key: "hero.title", kind: "text", value: "Skrivs just nu" }, origin);
    }, base);
    const patched = await frame.waitForFunction(() => document.querySelector("h1")?.textContent === "Skrivs just nu", null, { timeout: 5000 }).then(() => true, () => false);
    check("panelens patch byter texten direkt, utan omladdning", patched);
    check("ingen statistik skickades från förhandsgranskningen", eventsReceived().every((r) => !r.body.includes("Skrivs just nu")));
    await page.close();
  } finally {
    await browser.close();
  }

  // Statistiken: kräver en värd som inte är localhost, ett vanligt user agent och ingen webdriver-flagga
  // (annars skickar pixeln medvetet ingenting). kund.test pekas mot 127.0.0.1 i webbläsaren och behandlas som
  // säker origin, som en https-sajt (då skickar webbläsaren Sec-Fetch-Site, som Astros origin-kontroll litar på).
  const site = new URL(base);
  const origin = `http://kund.test:${site.port}`;
  const analyticsBrowser = await playwright.chromium.launch({
    executablePath,
    headless: true,
    args: ["--host-resolver-rules=MAP kund.test 127.0.0.1", `--unsafely-treat-insecure-origin-as-secure=${origin}`],
  });
  try {
    const context = await analyticsBrowser.newContext({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" });
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
    const page = await context.newPage();
    const baseline = eventsReceived().length;
    const seen = () => eventsReceived().slice(baseline).map((r) => ({ ...JSON.parse(r.body).events[0], key: r.key }));
    const waitFor = async (path) => {
      for (let i = 0; i < 60 && !seen().some((e) => e.p === path); i++) await new Promise((r) => setTimeout(r, 100));
      return seen().filter((e) => e.p === path);
    };
    await page.goto(`${origin}/blogg?utm_source=nyhetsbrev`);
    const blogg = await waitFor("/blogg");
    check("det injicerade skriptet skickar en sidvisning till /api/sitecms/events", blogg.length === 1, JSON.stringify(seen()));
    check("sidvisningen vidarebefordras med x-api-key, utm-parametrar och user agent", blogg[0]?.key === KEY && blogg[0].q === "utm_source=nyhetsbrev" && /Chrome\/130/.test(blogg[0].ua ?? ""), JSON.stringify(blogg[0]));
    await page.goto(`${origin}/komponent`);
    await waitFor("/komponent");
    await new Promise((r) => setTimeout(r, 500));
    check("<SitecmsAnalytics /> + automatisk injicering ger ändå en enda sidvisning", seen().filter((e) => e.p === "/komponent").length === 1, JSON.stringify(seen()));
    await page.close();
  } finally {
    await analyticsBrowser.close();
  }
}

let exitCode = 0;
try {
  await main();
  if (failures.length) exitCode = 1;
} catch (err) {
  console.error(`\n✖ ${err instanceof Error ? err.stack ?? err.message : String(err)}`);
  exitCode = 1;
} finally {
  if (app && app.exitCode === null) app.kill("SIGTERM");
  mock.close();
  mock.closeAllConnections?.();
  if (exitCode && appLog.trim()) console.error(`\n--- appens logg ---\n${appLog.trim()}`);
}
process.exit(exitCode);
