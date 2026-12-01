#!/usr/bin/env node
// Rökprov för sitecms-nuxt: bygger fixturen, startar den mot en liten mock av
// sitecms API och kontrollerar innehåll, cachetömning, events, förhandsgranskning
// och att API-nyckeln aldrig hamnar i HTML eller klientbunt.
//
//   node smoke.mjs            (från e2e/fixtures/nuxt, eller npm run smoke)
//   SMOKE_SKIP_BUILD=1 node smoke.mjs     återanvänd .output från förra bygget
//   SMOKE_KEEP_LOGS=1 node smoke.mjs      skriv alltid ut server- och byggloggen
import { spawn, spawnSync } from "node:child_process";
import { createHmac, createHash, randomBytes } from "node:crypto";
import { createServer } from "node:http";
import { createServer as createNetServer, connect } from "node:net";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGES = resolve(HERE, "../../../packages");
const OUTPUT = join(HERE, ".output");

// En nyckel som går att känna igen i alla filer. Finns i miljön redan vid bygget,
// så att ett läckage till klientbunten eller serverpaketet skulle synas.
const API_KEY = `sk_smoke_${randomBytes(12).toString("hex")}`;
const DEPLOY_HOOK_SECRET = randomBytes(8).toString("hex");
const SITE = { name: "Smoke AB", slug: "smoke" };

// ---------------------------------------------------------------------------
// Resultat
// ---------------------------------------------------------------------------

const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "  ok   " : "  FEL  "} ${name}${!ok && detail ? `\n         ${String(detail).split("\n").join("\n         ")}` : ""}`);
}

// ---------------------------------------------------------------------------
// Mock av sitecms API
// ---------------------------------------------------------------------------

const mock = {
  heroTitle: "Hej från mocken",
  draftTitle: "Osparad rubrik",
  posts: [{ slug: "hej", title: "Första inlägget", excerpt: "Ett utdrag", coverImage: null, coverImageAlt: null, publishedAt: "2026-01-02T00:00:00.000Z" }],
  requests: [],
  events: [],
  hookCalls: 0,
  contentCalls() {
    return this.requests.filter((r) => r.path === "/content").length;
  },
};

function contentBody(title, preview) {
  return {
    site: { name: SITE.name, domain: null },
    pages: [
      {
        slug: "home",
        title: "Startsida",
        blocks: [
          { key: "hero.title", type: "text", value: title, alt: null, html: null },
          { key: "hero.image", type: "image", value: "https://example.com/hero.jpg", alt: "Hjältebild", html: null },
          { key: "intro.body", type: "richtext", value: "**Fet** ingress", alt: null, html: "<p><strong>Fet</strong> ingress</p>" },
        ],
      },
    ],
    services: [{ title: "Takläggning", description: null, price: "från 950 kr/h" }],
    seo: [{ pageSlug: "home", title: "Smoke AB – start", description: "Beskrivning", ogImage: null }],
    ...(preview ? { preview: true } : {}),
  };
}

function startMock() {
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://mock");
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const send = (status, data) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(data === undefined ? undefined : JSON.stringify(data));
      };
      if (url.pathname === `/deploy-hook/${DEPLOY_HOOK_SECRET}`) {
        mock.hookCalls++;
        return send(200, { ok: true });
      }
      const m = url.pathname.match(/^\/api\/v1\/site(\/.*)$/);
      if (!m) return send(404, { error: "Hittades inte." });
      const path = m[1];
      const entry = {
        method: req.method,
        path,
        key: req.headers["x-api-key"],
        preview: req.headers["x-sitecms-preview"],
        body: raw ? safeJson(raw) : null,
      };
      mock.requests.push(entry);
      if (entry.key !== API_KEY) return send(401, { error: "Ogiltig API-nyckel." });

      if (path === "/health") return send(200, { ok: true, site: SITE, pages: 1, lastSchemaSyncAt: null });
      if (path === "/content") {
        const previewing = entry.preview === "tok-ok";
        return send(200, contentBody(previewing ? mock.draftTitle : mock.heroTitle, previewing));
      }
      if (path === "/posts") return send(200, { posts: mock.posts });
      const post = path.match(/^\/posts\/([^/]+)$/);
      if (post) {
        const found = mock.posts.find((p) => p.slug === decodeURIComponent(post[1]));
        return found ? send(200, { post: { ...found, body: "Text", bodyHtml: "<p>Text i inlägget</p>" } }) : send(404, { error: "Inlägget finns inte." });
      }
      if (path === "/preview") {
        return entry.preview === "tok-ok"
          ? send(200, { ok: true, panelOrigin: "https://sitecms.se", expiresAt: null })
          : send(401, { error: "Ogiltig token." });
      }
      if (path === "/events" && req.method === "POST") {
        mock.events.push(entry);
        res.writeHead(204);
        return res.end();
      }
      return send(404, { error: "Hittades inte." });
    });
  });
  return new Promise((ok) => server.listen(0, "127.0.0.1", () => ok(server)));
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Hjälpare
// ---------------------------------------------------------------------------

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

function waitForPort(port, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((ok, fail) => {
    const attempt = () => {
      const socket = connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        ok();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) fail(new Error(`Servern svarade inte på port ${port} inom ${timeoutMs / 1000} s.`));
        else setTimeout(attempt, 150);
      });
    };
    attempt();
  });
}

function run(cmd, args, options) {
  const r = spawnSync(cmd, args, { encoding: "utf8", stdio: "pipe", shell: process.platform === "win32", ...options });
  return { code: r.status ?? 1, out: `${r.stdout ?? ""}${r.stderr ?? ""}` };
}

/** Som `run`, men blockerar inte händelseslingan (mocken i samma process måste kunna svara under bygget). */
function runAsync(cmd, args, options) {
  return new Promise((ok) => {
    const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32", ...options });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (code) => ok({ code: code ?? 1, out }));
  });
}

/** Alla filer under en katalog (rekursivt). */
function walk(dir) {
  const files = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

/** Filer under `dir` vars innehåll innehåller `needle`. */
function filesContaining(dir, needle) {
  return walk(dir).filter((file) => readFileSync(file).includes(needle));
}

/** Signerar en webhook som sitecms gör: HMAC-SHA256(sha256hex(nyckel), `${ts}.${body}`). */
function signedWebhook(body, key = API_KEY, timestamp = Math.floor(Date.now() / 1000)) {
  const hmacKey = createHash("sha256").update(key).digest("hex");
  const signature = createHmac("sha256", hmacKey).update(`${timestamp}.${body}`).digest("hex");
  return { "content-type": "application/json", "x-sitecms-timestamp": String(timestamp), "x-sitecms-signature": `v1=${signature}` };
}

// ---------------------------------------------------------------------------
// Körning
// ---------------------------------------------------------------------------

let mockServer;
let app;
let appLog = "";
let buildLog = "";

async function main() {
  // Förutsättningar: kärnan och adaptern byggda, fixturen installerad.
  if (!existsSync(join(PACKAGES, "sitecms-nuxt/dist/module.js")) || !existsSync(join(PACKAGES, "sitecms-js/dist/index.js"))) {
    console.log("Bygger sitecms-js och sitecms-nuxt …");
    const r = run("npm", ["run", "build", "-w", "sitecms-nuxt"], { cwd: PACKAGES });
    if (r.code !== 0) throw new Error(`Kunde inte bygga paketen (kör npm ci i packages/ först):\n${r.out}`);
  }
  if (!existsSync(join(HERE, "node_modules/nuxt"))) {
    console.log("Installerar fixturens beroenden …");
    const r = run("npm", ["install", "--no-audit", "--no-fund"], { cwd: HERE });
    if (r.code !== 0) throw new Error(`npm install misslyckades:\n${r.out}`);
  }

  mockServer = await startMock();
  const mockUrl = `http://127.0.0.1:${mockServer.address().port}`;
  const env = {
    ...process.env,
    CMS_API_KEY: API_KEY,
    CMS_API_URL: mockUrl,
    SITECMS_DEPLOY_HOOK_URL: `${mockUrl}/deploy-hook/${DEPLOY_HOOK_SECRET}`,
    NUXT_TELEMETRY_DISABLED: "1",
    NODE_ENV: "production",
  };
  delete env.CMS_SITE;
  delete env.CMS_REVALIDATE_SECRET;

  console.log("\nBygge");
  if (process.env.SMOKE_SKIP_BUILD && existsSync(join(OUTPUT, "server/index.mjs"))) {
    check("bygget återanvänds (SMOKE_SKIP_BUILD)", true);
  } else {
    const build = run("npx", ["nuxt", "build"], { cwd: HERE, env });
    buildLog = build.out;
    check("nuxt build lyckas (SSR, node-preset)", build.code === 0 && existsSync(join(OUTPUT, "server/index.mjs")), build.out.split("\n").slice(-25).join("\n"));
    if (build.code !== 0) throw new Error("Bygget misslyckades.");
  }

  const port = await freePort();
  app = spawn(process.execPath, [join(OUTPUT, "server/index.mjs")], {
    cwd: HERE,
    env: { ...env, PORT: String(port), HOST: "127.0.0.1", NITRO_PORT: String(port), NITRO_HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  app.stdout.on("data", (d) => (appLog += d));
  app.stderr.on("data", (d) => (appLog += d));
  await waitForPort(port);
  const base = `http://127.0.0.1:${port}`;
  const get = (path, init = {}) => fetch(`${base}${path}`, { redirect: "manual", ...init });
  const text = async (path, init) => {
    const res = await get(path, init);
    return { res, body: await res.text() };
  };

  // 1. Startsidan renderar blockvärdena (på servern, i HTML:en).
  console.log("\nInnehåll");
  const home1 = await text("/");
  check("GET / svarar 200", home1.res.status === 200, `HTTP ${home1.res.status}\n${home1.body.slice(0, 400)}`);
  check("blockvärdet (hero.title) renderas i HTML:en", home1.body.includes(">Hej från mocken<"), home1.body.slice(0, 600));
  check("richtext-blockets HTML renderas", home1.body.includes("<strong>Fet</strong> ingress"));
  check("bildblockets src och alt renderas", home1.body.includes('src="https://example.com/hero.jpg"') && home1.body.includes('alt="Hjältebild"'));
  check("editable() ger data-sitecms på elementen", home1.body.includes('data-sitecms="home:hero.title"') && home1.body.includes('data-sitecms="home:intro.body"'));
  check("tjänster renderas", home1.body.includes("Takläggning") && home1.body.includes("från 950 kr/h"));
  check("inlägg renderas på startsidan", home1.body.includes("Första inlägget"));

  const postsPage = await text("/posts");
  check("/posts listar inlägg", postsPage.res.status === 200 && postsPage.body.includes("Ett utdrag"));
  const postPage = await text("/posts/hej");
  check("/posts/:slug renderar inlägget (useSitecmsPost)", postPage.res.status === 200 && postPage.body.includes("Text i inlägget"));
  const missing = await text("/posts/saknas");
  check("okänt inlägg ger 404 på sidan", missing.res.status === 404, `HTTP ${missing.res.status}`);
  const dataMissing = await text("/api/sitecms/data/posts/saknas");
  check("datarouten ger { post: null } för okänt inlägg", dataMissing.res.status === 200 && JSON.parse(dataMissing.body).post === null, dataMissing.body);

  // 2. Cache och revalidate.
  console.log("\nCache och revalidate");
  mock.heroTitle = "Ändrad rubrik";
  const home2 = await text("/");
  check("sidan cachas av Nitro (route rule swr): gammalt värde kvar före revalidate", home2.body.includes(">Hej från mocken<"), home2.body.slice(0, 300));

  const badBody = JSON.stringify({ event: "content.updated", site: SITE.slug, timestamp: Math.floor(Date.now() / 1000) });
  const bad = await get("/api/sitecms/revalidate", { method: "POST", headers: signedWebhook(badBody, "fel-nyckel"), body: badBody });
  check("revalidate med fel signatur ger 401", bad.status === 401, `HTTP ${bad.status}`);
  const unsigned = await get("/api/sitecms/revalidate", { method: "POST", headers: { "content-type": "application/json" }, body: badBody });
  check("revalidate utan signatur ger 401", unsigned.status === 401, `HTTP ${unsigned.status}`);
  const stillOld = await text("/");
  check("fel signatur tömmer inte cachen", stillOld.body.includes(">Hej från mocken<"));
  check("deploy hooken anropas inte vid fel signatur", mock.hookCalls === 0, `anrop: ${mock.hookCalls}`);

  const okBody = JSON.stringify({ event: "content.updated", site: SITE.slug, timestamp: Math.floor(Date.now() / 1000) });
  const reval = await get("/api/sitecms/revalidate", { method: "POST", headers: signedWebhook(okBody), body: okBody });
  const revalJson = await reval.json().catch(() => null);
  check("revalidate med giltig signatur ger 200 { revalidated: true }", reval.status === 200 && revalJson?.revalidated === true, `HTTP ${reval.status} ${JSON.stringify(revalJson)}`);
  check("deploy hooken (SITECMS_DEPLOY_HOOK_URL) anropas efter att cachen tömts", mock.hookCalls === 1, `anrop: ${mock.hookCalls}`);
  const home3 = await text("/");
  check("det ändrade mock-värdet syns efter revalidate", home3.body.includes(">Ändrad rubrik<") && !home3.body.includes(">Hej från mocken<"), home3.body.slice(0, 400));

  // Datarouternas egen cache töms av samma anrop.
  const callsBefore = mock.contentCalls();
  await text("/api/sitecms/data/content");
  await text("/api/sitecms/data/content");
  check("datarouten cachar innehållet (högst ett API-anrop för två hämtningar)", mock.contentCalls() - callsBefore <= 1, `API-anrop: ${mock.contentCalls() - callsBefore}`);
  mock.heroTitle = "Tredje rubriken";
  const body3 = JSON.stringify({ event: "content.updated", site: SITE.slug, timestamp: Math.floor(Date.now() / 1000) });
  await get("/api/sitecms/revalidate", { method: "POST", headers: signedWebhook(body3), body: body3 });
  const data3 = await text("/api/sitecms/data/content");
  check("datarouten visar nytt värde efter revalidate", data3.body.includes("Tredje rubriken"), data3.body.slice(0, 200));

  // 3. Events.
  console.log("\nTrafik");
  mock.events.length = 0;
  const ev = await get("/api/sitecms/events", {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", "user-agent": "Mozilla/5.0 (Smoke)", "x-forwarded-for": "203.0.113.7, 10.0.0.1" },
    body: JSON.stringify({ p: "/om-oss", q: "utm_source=nyhetsbrev" }),
  });
  check("POST /api/sitecms/events svarar 204", ev.status === 204, `HTTP ${ev.status}`);
  const forwarded = mock.events[0];
  check("eventet vidarebefordras till sitecms /events med x-api-key", forwarded?.key === API_KEY, JSON.stringify(forwarded));
  check(
    "eventet bär sökväg, utm, IP (x-forwarded-for) och user agent",
    forwarded?.body?.events?.[0]?.p === "/om-oss" &&
      forwarded.body.events[0].q === "utm_source=nyhetsbrev" &&
      forwarded.body.events[0].ip === "203.0.113.7" &&
      forwarded.body.events[0].ua === "Mozilla/5.0 (Smoke)",
    JSON.stringify(forwarded?.body),
  );
  const getEv = await get("/api/sitecms/events");
  check("GET mot events-routen når inte routen (bara POST är registrerad)", getEv.status !== 204 && getEv.status >= 400, `HTTP ${getEv.status}`);

  // 4. Förhandsgranskning.
  console.log("\nFörhandsgranskning");
  const badPreview = await get("/api/sitecms/preview?token=fel&path=/");
  check("preview med ogiltig token ger 401 och ingen cookie", badPreview.status === 401 && !badPreview.headers.get("set-cookie"), `HTTP ${badPreview.status}`);
  const start = await get("/api/sitecms/preview?token=tok-ok&path=/");
  const setCookies = start.headers.getSetCookie();
  check("preview med giltig token ger 307 till path", start.status === 307 && start.headers.get("location") === "/", `HTTP ${start.status} ${start.headers.get("location")}`);
  check(
    "preview sätter cookiesen sitecms_preview och sitecms_preview_origin (båda Set-Cookie bevaras)",
    setCookies.some((c) => c.startsWith("sitecms_preview=tok-ok")) && setCookies.some((c) => c.startsWith("sitecms_preview_origin=")),
    JSON.stringify(setCookies),
  );
  const cookie = "sitecms_preview=tok-ok; sitecms_preview_origin=https%3A%2F%2Fsitecms.se";
  const preview = await text("/", { headers: { cookie } });
  check("med preview-cookien renderas det osparade innehållet", preview.body.includes(">Osparad rubrik<"), preview.body.slice(0, 400));
  check("förhandsgranskningen skickar token till sitecms (x-sitecms-preview)", mock.requests.some((r) => r.path === "/content" && r.preview === "tok-ok"));
  check("förhandsgranskningens sida är private, no-store", /private/.test(preview.res.headers.get("cache-control") ?? "") && /no-store/.test(preview.res.headers.get("cache-control") ?? ""), preview.res.headers.get("cache-control"));
  check("förhandsgranskningens läge når klienten utan token (useState)", preview.body.includes("sitecms:preview") && !preview.body.includes("tok-ok"), "token får aldrig stå i HTML:en");
  const publicAfter = await text("/");
  check("förhandsgranskningen förorenar inte den publika sidan", !publicAfter.body.includes("Osparad rubrik") && publicAfter.body.includes(">Tredje rubriken<"), publicAfter.body.slice(0, 300));
  // previewFrameHeaders() läser CMS_API_URL vid bygget: panelens origin är mockens (annars https://sitecms.se).
  const csp = home1.res.headers.get("content-security-policy") ?? "";
  check("frame-ancestors släpper in panelen (previewFrameHeaders)", csp === `frame-ancestors 'self' ${mockUrl} https://www.sitecms.se`, csp);
  const stop = await get("/api/sitecms/preview?disable=1&path=/posts");
  check("preview?disable=1 rensar cookiesen och skickar tillbaka", stop.status === 307 && stop.headers.getSetCookie().some((c) => /^sitecms_preview=;/.test(c) && /Max-Age=0/.test(c)), JSON.stringify(stop.headers.getSetCookie()));

  // 5. Nyckeln läcker inte.
  console.log("\nNyckeln");
  const pages = [home1.body, home2.body, home3.body, postsPage.body, postPage.body, preview.body];
  const apiBodies = [(await text("/api/sitecms/data/content")).body, (await text("/api/sitecms/data/posts")).body, (await text("/_payload.json")).body];
  check("nyckeln finns inte i någon HTML-sida", !pages.some((b) => b.includes(API_KEY)));
  check("nyckeln finns inte i datarouternas eller payloadens svar", !apiBodies.some((b) => b.includes(API_KEY)));
  const clientLeaks = filesContaining(join(OUTPUT, "public"), API_KEY);
  check("nyckeln finns inte i klientbunten (.output/public)", clientLeaks.length === 0, clientLeaks.join("\n"));
  const serverLeaks = filesContaining(join(OUTPUT, "server"), API_KEY);
  check("nyckeln är inte inbakad i serverpaketet heller (.output/server) — den läses vid körning", serverLeaks.length === 0, serverLeaks.join("\n"));
  const hookLeaks = [...filesContaining(join(OUTPUT, "public"), DEPLOY_HOOK_SECRET), ...filesContaining(join(OUTPUT, "server"), DEPLOY_HOOK_SECRET)];
  check("deploy hook-URL:en är inte inbakad någonstans i bygget", hookLeaks.length === 0, hookLeaks.join("\n"));
  const clientCode = walk(join(OUTPUT, "public/_nuxt"))
    .filter((f) => f.endsWith(".js"))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  check("klientbunten innehåller analytics- och förhandsgranskningspluginen", clientCode.includes("/api/sitecms/events") && clientCode.includes("data-sitecms-preview"));
  check("serverloggen innehåller inte nyckeln", !appLog.includes(API_KEY), appLog.slice(-500));

  // 6. Helt statiskt bygge (nuxt generate): innehållet bakas in, serverrouterna finns inte.
  console.log("\nStatiskt bygge (nuxt generate)");
  await stopApp();
  mock.heroTitle = "Statisk rubrik";
  const gen = await runAsync("npx", ["nuxt", "generate"], { cwd: HERE, env });
  buildLog += `\n${gen.out}`;
  check("nuxt generate lyckas", gen.code === 0 && existsSync(join(OUTPUT, "public/index.html")), gen.out.split("\n").slice(-25).join("\n"));
  check("modulen säger att trafik och förhandsgranskning kräver en server", /Statiskt bygge: förhandsgranskning och besöksstatistik kräver en server/.test(gen.out), gen.out.slice(0, 1500));
  const staticHome = existsSync(join(OUTPUT, "public/index.html")) ? readFileSync(join(OUTPUT, "public/index.html"), "utf8") : "";
  check("startsidan förrenderas med innehållet från sitecms", staticHome.includes(">Statisk rubrik<") && staticHome.includes("Takläggning"), staticHome.slice(0, 400));
  const staticPost = join(OUTPUT, "public/posts/hej/index.html");
  check("inläggssidan förrenderas (useSitecmsPost)", existsSync(staticPost) && readFileSync(staticPost, "utf8").includes("Text i inlägget"));
  check("ingen server i resultatet (inga revalidate-/events-routes att anropa)", !existsSync(join(OUTPUT, "server/index.mjs")));
  const staticLeaks = filesContaining(OUTPUT, API_KEY);
  check("nyckeln finns inte i det statiska resultatet", staticLeaks.length === 0, staticLeaks.join("\n"));
  const staticCode = walk(join(OUTPUT, "public/_nuxt"))
    .filter((f) => f.endsWith(".js"))
    .map((f) => readFileSync(f, "utf8"))
    .join("\n");
  check("statiska klientbunten saknar trafikpixeln och förhandsgranskningen (ingen server att prata med)", !staticCode.includes("/api/sitecms/events") && !staticCode.includes("data-sitecms-preview"));
}

async function stopApp() {
  if (!app || app.exitCode !== null) return;
  await new Promise((ok) => {
    app.once("exit", ok);
    app.kill("SIGTERM");
  });
}

function summary() {
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length} av ${results.length} kontroller gröna${failed.length ? `, ${failed.length} fel:` : "."}`);
  for (const f of failed) console.log(`  - ${f.name}`);
  return failed.length === 0;
}

let exitCode = 0;
try {
  await main();
} catch (err) {
  console.error(`\nAvbröt: ${err instanceof Error ? err.message : String(err)}`);
  exitCode = 1;
} finally {
  if (app && !app.killed) app.kill("SIGTERM");
  mockServer?.close();
  if (!summary()) exitCode = 1;
  if (exitCode !== 0 || process.env.SMOKE_KEEP_LOGS) {
    if (buildLog) console.log(`\n--- byggloggen (slut) ---\n${buildLog.split("\n").slice(-40).join("\n")}`);
    if (appLog) console.log(`\n--- serverloggen ---\n${appLog.slice(-3000)}`);
  }
  process.exit(exitCode);
}
