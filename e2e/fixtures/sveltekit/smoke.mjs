#!/usr/bin/env node
// Rökprov för sitecms-sveltekit: startar en liten mock av sitecms API, bygger och startar
// fixturen (adapter-node, SSR) på en ledig port och kontrollerar kedjan end-to-end.
//
//   cd packages && npm ci && npm run build -w sitecms-sveltekit   (en gång)
//   cd e2e/fixtures/sveltekit && npm install && node smoke.mjs
//
// Kontrollerar:
//   1. startsidan renderar blockvärden, inlägg och tjänster (SSR) med data-sitecms-attribut
//   2. ett ändrat mock-värde syns först efter anrop till revalidate-endpointen (sajtens
//      egen cache töms via onRevalidate); fel signatur → 401
//   3. events-endpointen vidarebefordrar till sitecms med x-api-key och besökarens IP
//   4. API-nyckeln finns varken i HTML, i klientbundlen eller någonstans i build/
//   5. förhandsgranskning: preview-endpointen sätter cookies, sidan visar utkastet, token
//      läcker inte till HTML:en, klientskriptet ligger i en egen (lat) chunk
//   6. prerenderad sida: statisk tills sajten byggs om; deploy hook anropas av revalidate
//   7. förhandsgranskningen i en riktig webbläsare (valfritt: kräver playwright-core + Chrome/Chromium):
//      <SitecmsPreview /> skickar ready till panelen, tar emot patch, hämtar om data med
//      refreshAll (Kit 3; invalidateAll i äldre Kit 2) vid refresh (utan sidomladdning) och skickar
//      ready efter klientnavigering
//   8. dev-läge: nyckeln i .env.local når appen via $app/env/private + configureSitecms (inte process.env)
//
// Inget nätverk utöver localhost. Exit-kod 1 om något misslyckas.
import { spawn, spawnSync } from "node:child_process";
import { createHash, createHmac, randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const KEY = `sk_smoke_${randomBytes(12).toString("hex")}`;
const PREVIEW_TOKEN = `scp_smoke_${randomBytes(12).toString("hex")}`;
const PANEL_ORIGIN = "https://panel.example";

// ---------------------------------------------------------------------------
// Resultat
// ---------------------------------------------------------------------------
const results = [];
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "  ok  " : " FEL  "} ${name}${ok || !detail ? "" : `\n         ${detail}`}`);
}
const section = (title) => console.log(`\n${title}`);

// ---------------------------------------------------------------------------
// Mock av sitecms API
// ---------------------------------------------------------------------------
const mock = {
  heroTitle: "Välkommen till Kundens sajt",
  staticText: "Statisk text vid bygget",
  events: [],
  hooks: 0,
  previewCalls: [],
  contentCalls: [],
  /** Panelens origin som mocken svarar med (mocken själv, så att frame-ancestors släpper in den). */
  panelOrigin: PANEL_ORIGIN,
};

function contentFor({ preview }) {
  const hero = preview ? `Utkast: ${mock.heroTitle}` : mock.heroTitle;
  return {
    site: { name: "Kundens sajt", domain: "kund.example" },
    preview: preview || undefined,
    pages: [
      {
        slug: "home",
        title: "Startsida",
        blocks: [
          { key: "hero.title", type: "text", value: hero, alt: null, html: null },
          { key: "hero.image", type: "image", value: "https://img.example/hero.jpg", alt: "Verkstaden", html: null },
          { key: "intro.body", type: "richtext", value: "Vi **bygger** hus", alt: null, html: "<p>Vi <strong>bygger</strong> hus</p>" },
        ],
      },
      { slug: "statisk", title: "Statisk", blocks: [{ key: "text", type: "text", value: mock.staticText, alt: null, html: null }] },
    ],
    services: [
      { title: "Takläggning", description: "Papp och plåt", price: "från 450 kr/tim" },
      { title: "Fönsterbyte", description: null, price: null },
    ],
    seo: [{ pageSlug: "home", title: "Kundens sajt — startsida", description: "Byggfirma", ogImage: null }],
  };
}

const POSTS = [
  { slug: "nytt-kontor", title: "Vi har flyttat", excerpt: "Nytt kontor", coverImage: null, coverImageAlt: null, publishedAt: "2026-11-01T08:00:00Z" },
];

function startMock() {
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      const url = new URL(req.url, "http://mock");
      const send = (status, data) => {
        if (status === 204) {
          res.writeHead(204);
          return res.end();
        }
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(data));
      };
      if (req.method === "GET" && url.pathname === "/panel") {
        // En minimal "panel": bäddar in sajtens preview-endpoint och samlar meddelandena.
        const src = url.searchParams.get("src") ?? "";
        const origin = new URL(src).origin;
        res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
        return res.end(`<!doctype html><meta charset="utf-8"><iframe id="site" src="${src.replace(/"/g, "&quot;")}" style="width:900px;height:700px"></iframe>
<script>
  window.__msgs = [];
  addEventListener("message", (e) => { if (e.origin === ${JSON.stringify(origin)}) window.__msgs.push(e.data); });
</script>`);
      }
      if (req.method === "POST" && url.pathname === "/hook") {
        mock.hooks += 1;
        return send(200, { ok: true });
      }
      const m = url.pathname.match(/^\/api\/v1\/site\/(.*)$/);
      if (!m) return send(404, { error: "Hittades inte." });
      if (req.headers["x-api-key"] !== KEY) return send(401, { error: "Ogiltig API-nyckel." });
      const route = m[1];
      if (req.method === "GET" && route === "health") {
        return send(200, { ok: true, site: { name: "Kundens sajt", slug: "kund" }, pages: 2, lastSchemaSyncAt: null });
      }
      if (req.method === "GET" && route === "content") {
        const token = req.headers["x-sitecms-preview"];
        mock.contentCalls.push({ preview: Boolean(token) });
        return send(200, contentFor({ preview: token === PREVIEW_TOKEN }));
      }
      if (req.method === "GET" && route === "posts") return send(200, { posts: POSTS });
      const post = route.match(/^posts\/(.+)$/);
      if (req.method === "GET" && post) {
        const found = POSTS.find((p) => p.slug === post[1]);
        return found ? send(200, { post: { ...found, body: "Hej", bodyHtml: "<p>Hej</p>" } }) : send(404, { error: "Hittades inte." });
      }
      if (req.method === "GET" && route === "preview") {
        mock.previewCalls.push(req.headers["x-sitecms-preview"]);
        return req.headers["x-sitecms-preview"] === PREVIEW_TOKEN
          ? send(200, { ok: true, panelOrigin: mock.panelOrigin, expiresAt: "2099-01-01T00:00:00Z" })
          : send(401, { error: "Ogiltig token." });
      }
      if (req.method === "POST" && route === "events") {
        mock.events.push({ key: req.headers["x-api-key"], body: JSON.parse(raw || "{}") });
        return send(204);
      }
      return send(404, { error: "Hittades inte." });
    });
  });
  return new Promise((r) => server.listen(0, "127.0.0.1", () => r({ server, port: server.address().port })));
}

// ---------------------------------------------------------------------------
// Hjälpare
// ---------------------------------------------------------------------------
function freePort() {
  return new Promise((resolvePort, reject) => {
    const s = createNetServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolvePort(port));
    });
  });
}

function sign(timestamp, body) {
  const keyHash = createHash("sha256").update(KEY, "utf8").digest("hex");
  return createHmac("sha256", Buffer.from(keyHash, "utf8")).update(`${timestamp}.${body}`, "utf8").digest("hex");
}

async function webhook(base, path, { body = JSON.stringify({ event: "content.updated" }), signKey = true } = {}) {
  const ts = Math.floor(Date.now() / 1000);
  return fetch(`${base}${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-sitecms-timestamp": String(ts),
      "x-sitecms-signature": signKey ? `v1=${sign(ts, body)}` : "v1=0000",
    },
    body,
  });
}

async function waitFor(url, ms = 20000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(1000) });
      if (res.status < 500) return true;
    } catch {
      // ej uppe än
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

function walk(dir) {
  const files = [];
  if (!existsSync(dir)) return files;
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) files.push(...walk(path));
    else files.push(path);
  }
  return files;
}

/** Asynkront: mocken lever i den här processen och måste kunna svara medan bygget prerenderar. */
function runBuild(env) {
  return new Promise((resolveBuild) => {
    const child = spawn(process.execPath, [join(HERE, "node_modules/vite/bin/vite.js"), "build"], {
      cwd: HERE,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("close", (status) => resolveBuild({ status, stdout: out, stderr: "" }));
  });
}

function startApp(args, env, logs) {
  const child = spawn(process.execPath, args, {
    cwd: HERE,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (d) => logs.push(String(d)));
  child.stderr.on("data", (d) => logs.push(String(d)));
  return child;
}

function stop(child) {
  return new Promise((r) => {
    if (!child || child.exitCode !== null) return r();
    child.once("exit", () => r());
    child.kill("SIGTERM");
    setTimeout(() => child.kill("SIGKILL"), 3000).unref();
  });
}

const decodeText = (html) => html.replace(/<!--.*?-->/g, "");


// ---------------------------------------------------------------------------
// Webbläsartest (valfritt)
// ---------------------------------------------------------------------------
async function launchBrowser() {
  let chromium;
  try {
    ({ chromium } = await import("playwright-core"));
  } catch {
    return { skip: "playwright-core saknas" };
  }
  const candidates = [undefined, process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"];
  for (const executablePath of candidates) {
    if (executablePath === undefined && candidates.indexOf(executablePath) !== 0) continue;
    if (executablePath && !existsSync(executablePath)) continue;
    try {
      return { browser: await chromium.launch({ headless: true, executablePath, args: ["--no-sandbox"] }) };
    } catch {
      // prova nästa
    }
  }
  return { skip: "ingen Chrome/Chromium hittades (sätt CHROME_PATH)" };
}

async function browserChecks() {
  const launched = await launchBrowser();
  if (!launched.browser) {
    console.log(`  --   hoppar över webbläsartestet: ${launched.skip}`);
    return;
  }
  const { browser } = launched;
  mock.panelOrigin = MOCK;
  const consoleErrors = [];
  try {
    const page = await browser.newPage();
    page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
    page.on("pageerror", (e) => consoleErrors.push(String(e)));
    const src = `${APP}/api/sitecms/preview?token=${PREVIEW_TOKEN}&path=/`;
    await page.goto(`${MOCK}/panel?src=${encodeURIComponent(src)}`);
    const messages = () => page.evaluate(() => window.__msgs);
    const waitMsg = async (type, predicate = () => true, ms = 8000) => {
      const end = Date.now() + ms;
      while (Date.now() < end) {
        const found = (await messages()).filter((m) => m.type === type && predicate(m));
        if (found.length) return found[found.length - 1];
        await page.waitForTimeout(100);
      }
      return null;
    };
    const frame = () => page.frames().find((f) => f.url().startsWith(APP));
    const send = (message) =>
      page.evaluate(([m, origin]) => document.getElementById("site").contentWindow.postMessage(m, origin), [{ source: "sitecms", v: 1, ...message }, APP]);

    const ready = await waitMsg("ready");
    check("panelen får ready från sajten i iframen", Boolean(ready), JSON.stringify(await messages()));
    check("ready har sökväg och redigerbara fält (editable)", ready?.path === "/" && ready.fields?.some((f) => f.page === "home" && f.key === "hero.title"), JSON.stringify(ready));
    check("meddelandet har rätt protokoll (source/v)", ready?.source === "sitecms-preview" && ready?.v === 1);
    const h1 = () => frame().locator("h1").first().innerText();
    check("iframen visar utkastet", /Utkast: /.test(await h1()), await h1().catch(() => "?"));
    check("<html data-sitecms-preview> är satt av startPreview", (await frame().locator("html[data-sitecms-preview]").count()) === 1);

    await frame().evaluate(() => (window.__marker = "kvar"));
    await send({ type: "patch", page: "home", key: "hero.title", kind: "text", value: "Direkt ändring" });
    await page.waitForTimeout(300);
    check("patch byter texten direkt (utan omladdning)", (await h1()) === "Direkt ändring", await h1());

    mock.heroTitle = "Efter sparning";
    const callsBefore = mock.contentCalls.length;
    await send({ type: "refresh" });
    const refreshed = await waitMsg("refreshed");
    check("refresh → panelen får refreshed", Boolean(refreshed));
    await waitMsg("ready", (m) => m !== ready, 3000);
    check("refresh hämtade om data med preview-token (refreshAll i Kit 3, annars invalidateAll)", mock.contentCalls.length > callsBefore && mock.contentCalls.at(-1).preview === true);
    check("… och sidan visar det nya utkastet", (await h1()) === "Utkast: Efter sparning", await h1());
    check("… utan sidomladdning (klientstate kvar)", (await frame().evaluate(() => window.__marker)) === "kvar");

    const before = (await messages()).length;
    await frame().locator('a[href="/nyheter/nytt-kontor"]').click();
    const readyNav = await waitMsg("ready", (m) => m.path === "/nyheter/nytt-kontor");
    check("klientnavigering → ready med nya sökvägen (afterNavigate)", Boolean(readyNav), JSON.stringify((await messages()).slice(before)));
    check("… som klientnavigering (ingen omladdning)", (await frame().evaluate(() => window.__marker)) === "kvar");

    // Utanför panelen (högsta fönstret) visas baren med Avsluta.
    const top = await browser.newPage();
    await top.context().addCookies(
      (await page.context().cookies(APP)).map((c) => ({ name: c.name, value: c.value, url: APP })),
    );
    await top.goto(`${APP}/`);
    await top.waitForSelector('[aria-label="Förhandsgranskning"], a[href*="disable=1"]', { timeout: 5000 }).catch(() => {});
    const exitLink = await top.locator('a[href*="/api/sitecms/preview?disable=1"]').count();
    check("utanför panelen: baren med Avsluta länkar till ?disable=1", exitLink === 1, String(exitLink));
    const relevantErrors = consoleErrors.filter((e) => !/favicon|Failed to load resource/.test(e));
    check("inga fel i webbläsarkonsolen", relevantErrors.length === 0, relevantErrors.join(" | "));
  } finally {
    await browser.close();
    mock.panelOrigin = PANEL_ORIGIN;
  }
}

// ---------------------------------------------------------------------------
// Körning
// ---------------------------------------------------------------------------
if (!existsSync(join(HERE, "node_modules/vite"))) {
  console.log("Installerar fixturens beroenden (npm install) …");
  const r = spawnSync("npm", ["install", "--no-audit", "--no-fund"], { cwd: HERE, stdio: "inherit", shell: process.platform === "win32" });
  if (r.status !== 0) process.exit(1);
}
if (!existsSync(resolve(HERE, "../../../packages/sitecms-sveltekit/dist/server.js"))) {
  console.error("packages/sitecms-sveltekit/dist saknas. Kör: cd packages && npm ci && npm run build -w sitecms-sveltekit");
  process.exit(1);
}

const { server: mockServer, port: mockPort } = await startMock();
const MOCK = `http://127.0.0.1:${mockPort}`;
const appPort = await freePort();
const APP = `http://127.0.0.1:${appPort}`;
const appLogs = [];
let app;
let dev;
const envFile = join(HERE, ".env.local");

try {
  // -------------------------------------------------------------------------
  section("Bygge (vite build, adapter-node; /statisk prerenderas mot mocken)");
  const build = await runBuild({ CMS_API_KEY: KEY, CMS_API_URL: MOCK });
  check("vite build lyckas", build.status === 0, (build.stdout + build.stderr).slice(-1500));
  if (build.status !== 0) throw new Error("bygget misslyckades");
  check("/statisk prerenderades vid bygget", existsSync(join(HERE, "build/prerendered/statisk.html")));

  // -------------------------------------------------------------------------
  section("Start (node build) och startsidan");
  app = startApp(
    ["build"],
    {
      PORT: String(appPort),
      HOST: "127.0.0.1",
      ORIGIN: APP,
      CMS_API_KEY: KEY,
      CMS_API_URL: MOCK,
      SITECMS_DEPLOY_HOOK_URL: `${MOCK}/hook`,
      NODE_ENV: "production",
    },
    appLogs,
  );
  const up = await waitFor(`${APP}/`);
  check("appen svarar på ledig port", up, appLogs.join("").slice(-800));
  if (!up) throw new Error("appen startade inte");

  const homeRes = await fetch(`${APP}/`);
  const home = await homeRes.text();
  const homeText = decodeText(home);
  check("GET / → 200", homeRes.status === 200, String(homeRes.status));
  check("rubrikblocket renderas", /<h1[^>]*>Välkommen till Kundens sajt<\/h1>/.test(homeText));
  check("blocket har data-sitecms (editable)", /<h1[^>]*data-sitecms="home:hero\.title"/.test(homeText));
  check("richtext-blocket renderas som HTML", /<p>Vi <strong>bygger<\/strong> hus<\/p>/.test(homeText) && /data-sitecms="home:intro\.body"/.test(homeText));
  check("bildblocket renderas med src och alt", /<img[^>]*src="https:\/\/img\.example\/hero\.jpg"[^>]*alt="Verkstaden"/.test(homeText) || /<img[^>]*alt="Verkstaden"[^>]*src="https:\/\/img\.example\/hero\.jpg"/.test(homeText));
  check("tjänster renderas", /Takläggning/.test(homeText) && /från 450 kr\/tim/.test(homeText) && /Fönsterbyte/.test(homeText));
  check("inlägg renderas med länk", /<a href="\/nyheter\/nytt-kontor">Vi har flyttat<\/a>/.test(homeText));
  check("seo → <title>", /<title>Kundens sajt — startsida<\/title>/.test(homeText));
  check("ingen förhandsgranskning för vanliga besökare", /sitecmsPreview:\s*null/.test(home) && !home.includes(PANEL_ORIGIN));
  const FRAME = `frame-ancestors 'self' ${MOCK} https://www.sitecms.se`;
  check("hooken sätter frame-ancestors (panelens origin följer CMS_API_URL)", homeRes.headers.get("content-security-policy") === FRAME, homeRes.headers.get("content-security-policy") ?? "(saknas)");

  const postRes = await fetch(`${APP}/nyheter/nytt-kontor`);
  check("inläggssidan renderar bodyHtml", postRes.status === 200 && /<p>Hej<\/p>/.test(await postRes.text()));
  check("okänt inlägg → 404", (await fetch(`${APP}/nyheter/finns-inte`)).status === 404);

  // -------------------------------------------------------------------------
  section("Revalidate: ändrat värde syns efter anrop till endpointen");
  mock.heroTitle = "Nytt rubrikvärde efter revalidate";
  const cached = await (await fetch(`${APP}/`)).text();
  check("före revalidate: sajtens cache visar gamla värdet", /Välkommen till Kundens sajt/.test(cached));
  const unsigned = await webhook(APP, "/api/sitecms/revalidate", { signKey: false });
  check("fel signatur → 401", unsigned.status === 401, String(unsigned.status));
  const stillOld = await (await fetch(`${APP}/`)).text();
  check("fel signatur tömmer inte cachen", /Välkommen till Kundens sajt/.test(stillOld));
  const hooksBefore = mock.hooks;
  const reval = await webhook(APP, "/api/sitecms/revalidate");
  const revalBody = await reval.json().catch(() => ({}));
  check("signerat anrop → 200 { revalidated: true }", reval.status === 200 && revalBody.revalidated === true, JSON.stringify(revalBody));
  const fresh = decodeText(await (await fetch(`${APP}/`)).text());
  check("efter revalidate: nya värdet syns", /<h1[^>]*>Nytt rubrikvärde efter revalidate<\/h1>/.test(fresh));
  check("deploy hook (SITECMS_DEPLOY_HOOK_URL) anropades av revalidate", mock.hooks === hooksBefore + 1, `anrop: ${mock.hooks - hooksBefore}`);

  const plainBefore = mock.hooks;
  const plain = await webhook(APP, "/api/plain/revalidate");
  check("återexporterad `revalidate as POST` (som init skapar) → 200", plain.status === 200, String(plain.status));
  check("… och anropar deploy hooken", mock.hooks === plainBefore + 1);

  // -------------------------------------------------------------------------
  section("Prerenderad sida: statisk tills nästa bygge");
  mock.staticText = "Ändrad text efter bygget";
  await webhook(APP, "/api/sitecms/revalidate");
  const staticHtml = decodeText(await (await fetch(`${APP}/statisk`)).text());
  check("/statisk visar värdet från bygget", /Statisk text vid bygget/.test(staticHtml) && !/Ändrad text efter bygget/.test(staticHtml));
  check("/statisk har data-sitecms", /data-sitecms="statisk:text"/.test(staticHtml));

  // -------------------------------------------------------------------------
  section("Events: vidarebefordras med x-api-key");
  const evBefore = mock.events.length;
  const ev = await fetch(`${APP}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", origin: APP, "user-agent": "Mozilla/5.0 (smoke)", "x-forwarded-for": "198.51.100.77" },
    body: JSON.stringify({ p: "/tjanster", r: "https://www.google.com/" }),
  });
  check("POST /api/sitecms/events (text/plain, same-origin) → 204", ev.status === 204, String(ev.status));
  const forwarded = mock.events[mock.events.length - 1];
  check("skickades vidare till sitecms", mock.events.length === evBefore + 1);
  check("med x-api-key", forwarded?.key === KEY, String(forwarded?.key));
  check("med sökväg, referrer och user agent", forwarded?.body.events?.[0]?.p === "/tjanster" && forwarded?.body.events?.[0]?.r === "https://www.google.com/" && /smoke/.test(forwarded?.body.events?.[0]?.ua ?? ""));
  const crossOrigin = await fetch(`${APP}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "text/plain;charset=UTF-8", origin: "http://evil.example" },
    body: JSON.stringify({ p: "/x" }),
  });
  check("cross-origin text/plain → 403 (SvelteKits CSRF-skydd; därför ORIGIN bakom proxy)", crossOrigin.status === 403, String(crossOrigin.status));
  const ip = forwarded?.body.events?.[0]?.ip;
  // Klienten (sitecms-js/analytics-client) skickar application/json, som CSRF-skyddet inte gäller —
  // så pixeln fungerar även när Origin inte matchar den adress SvelteKit tror sig ha (bakom en proxy).
  const jsonBefore = mock.events.length;
  const asJson = await fetch(`${APP}/api/sitecms/events`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: "https://kund.example", "user-agent": "Mozilla/5.0 (smoke)" },
    body: JSON.stringify({ p: "/json" }),
  });
  check("application/json med annan Origin (som bakom en proxy) → 204, inget CSRF-stopp", asJson.status === 204, String(asJson.status));
  check("…och skickades vidare till sitecms", mock.events.length === jsonBefore + 1 && mock.events.at(-1)?.body.events?.[0]?.p === "/json");
  check("med besökarens IP från getClientAddress (adaptern, inte x-forwarded-for)", ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1", String(ip));

  // -------------------------------------------------------------------------
  section("Förhandsgranskning");
  const bad = await fetch(`${APP}/api/sitecms/preview?token=fel&path=/`, { redirect: "manual" });
  check("ogiltig token → 401 (token ekas inte)", bad.status === 401 && !(await bad.text()).includes("fel&"), String(bad.status));
  const start = await fetch(`${APP}/api/sitecms/preview?token=${PREVIEW_TOKEN}&path=/`, { redirect: "manual" });
  check("giltig token → 307 till /", start.status === 307 && start.headers.get("location") === "/", `${start.status} ${start.headers.get("location")}`);
  const setCookies = start.headers.getSetCookie();
  check("sätter sitecms_preview och sitecms_preview_origin (HttpOnly)", setCookies.length === 2 && setCookies.every((c) => /HttpOnly/.test(c)), setCookies.join(" | "));
  const cookie = setCookies.map((c) => c.split(";")[0]).join("; ");
  const prevRes = await fetch(`${APP}/`, { headers: { cookie } });
  const prev = await prevRes.text();
  const prevText = decodeText(prev);
  check("sidan visar utkastet (osparade ändringar)", /<h1[^>]*>Utkast: Nytt rubrikvärde efter revalidate<\/h1>/.test(prevText));
  check("servern ger panelens origin till <SitecmsPreview />", prev.includes(PANEL_ORIGIN));
  check("preview-token finns INTE i HTML:en", !prev.includes(PREVIEW_TOKEN) && !prev.includes(encodeURIComponent(PREVIEW_TOKEN)));
  const csp = prevRes.headers.get("content-security-policy") ?? "";
  check("frame-ancestors tillåter panelen", csp === FRAME, csp || "(saknas)");
  const plainAgain = await (await fetch(`${APP}/`)).text();
  check("utan cookie: inget utkast, inget preview-data", !/Utkast:/.test(plainAgain) && !plainAgain.includes(PANEL_ORIGIN));
  const stopRes = await fetch(`${APP}/api/sitecms/preview?disable=1&path=/`, { redirect: "manual" });
  check("?disable=1 → 307 och rensar cookies", stopRes.status === 307 && stopRes.headers.getSetCookie().every((c) => /Max-Age=0/.test(c)));

  // -------------------------------------------------------------------------
  section("Nyckeln läcker inte");
  const clientFiles = [...walk(join(HERE, "build/client")), ...walk(join(HERE, ".svelte-kit/output/client"))];
  const allBuildFiles = walk(join(HERE, "build"));
  const textOf = (f) => (/\.(js|css|html|json|map|txt|svg|br|gz)$/.test(f) && !/\.(br|gz)$/.test(f) ? readFileSync(f, "utf8") : "");
  check("klientbundlen finns", clientFiles.some((f) => f.endsWith(".js")), `${clientFiles.length} filer`);
  const inClient = clientFiles.filter((f) => textOf(f).includes(KEY));
  check("API-nyckeln finns inte i klientbundlen", inClient.length === 0, inClient.join(", "));
  const inBuild = allBuildFiles.filter((f) => textOf(f).includes(KEY));
  check("API-nyckeln finns inte någonstans i build/ (inkl. prerenderade sidor)", inBuild.length === 0, inBuild.join(", "));
  const htmlPages = [home, fresh, prev, plainAgain, staticHtml];
  check("API-nyckeln finns inte i någon renderad HTML", htmlPages.every((h) => !h.includes(KEY)));
  check("…och inte i appens logg", !appLogs.join("").includes(KEY));
  check("inga virtuella $env-moduler eller API-nyckelnamn i klientbundlen", clientFiles.every((f) => !/\$env\/dynamic\/private|CMS_API_KEY/.test(textOf(f))));

  // Förhandsgranskningens skript laddas lat (texten "Avsluta" finns bara i preview-klienten).
  // build/client och .svelte-kit/output/client är samma filer: räkna unika filnamn.
  const previewChunks = [...new Set(clientFiles.filter((f) => f.endsWith(".js") && textOf(f).includes("Avsluta")).map((f) => f.split("/").pop()))];
  check("preview-klienten ligger i en egen chunk", previewChunks.length === 1, previewChunks.join(", "));
  const chunkName = previewChunks[0] ?? "";
  check("vanliga besökare förladdar inte preview-klienten", chunkName !== "" && !home.includes(chunkName), chunkName);
  check("analytics-skriptet finns i klientbundlen", clientFiles.some((f) => f.endsWith(".js") && textOf(f).includes("/api/sitecms/events")));

  // -------------------------------------------------------------------------
  section("Förhandsgranskning i en riktig webbläsare (<SitecmsPreview />)");
  await browserChecks();

  await stop(app);
  app = undefined;

  // -------------------------------------------------------------------------
  section("Dev-läge: nyckeln i .env.local når appen via $app/env/private (configureSitecms)");
  const devPort = await freePort();
  const DEV = `http://127.0.0.1:${devPort}`;
  mock.heroTitle = "Rubrik i dev-läge"; // före start: waitFor hämtar sidan (och sajtens cache fylls)
  writeFileSync(envFile, `CMS_API_KEY=${KEY}\nCMS_API_URL=${MOCK}\n`);
  const devLogs = [];
  // Ingen CMS_API_KEY i process.env: bara SvelteKits .env-läsning kan ge appen nyckeln.
  dev = startApp([join(HERE, "node_modules/vite/bin/vite.js"), "dev", "--port", String(devPort), "--host", "127.0.0.1", "--strictPort"], {}, devLogs);
  const devUp = await waitFor(`${DEV}/`, 40000);
  check("vite dev startar", devUp, devLogs.join("").slice(-800));
  if (devUp) {
    const devRes = await fetch(`${DEV}/`);
    const devHtml = decodeText(await devRes.text());
    check("dev: innehållet hämtas med nyckeln ur .env.local (configureSitecms({ env }))", devRes.status === 200 && /<h1[^>]*>Rubrik i dev-läge<\/h1>/.test(devHtml), `${devRes.status} ${devLogs.join("").slice(-500)}`);
    const devEv = await fetch(`${DEV}/api/sitecms/events`, { method: "POST", headers: { "content-type": "text/plain" }, body: JSON.stringify({ p: "/dev" }) });
    check("dev: events-endpointen svarar 204", devEv.status === 204);
    check("dev: …och skickade vidare med nyckeln", mock.events.some((e) => e.body.events?.[0]?.p === "/dev" && e.key === KEY));
  }
} catch (error) {
  check("rökprovet kördes klart", false, error instanceof Error ? error.message : String(error));
} finally {
  await stop(app);
  await stop(dev);
  rmSync(envFile, { force: true });
  mockServer.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} kontroller gröna${failed.length ? `, ${failed.length} misslyckades` : ""}.`);
process.exit(failed.length ? 1 : 0);
