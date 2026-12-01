// CLI-tester mot dist/cli.js och en lokal mock av sitecms (node:http).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(PKG_DIR, "dist", "cli.js");
const GOOD_KEY = "sk_test_godkand_nuxt";

const state = { schemaPages: [], revalidateUrl: null, requests: [] };
let server;
let baseUrl;
const tempDirs = [];

before(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : null;
      state.requests.push({ method: req.method, url: req.url, key: req.headers["x-api-key"], body });
      const send = (status, data) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(data));
      };
      const m = req.url.match(/^\/api\/v1\/site\/(health|schema)$/);
      if (!m) return send(404, { error: "Hittades inte." });
      if (req.headers["x-api-key"] !== GOOD_KEY) return send(401, { error: "Ogiltig API-nyckel." });
      if (m[1] === "health") {
        return send(200, {
          ok: true,
          site: { name: "Testsajt", slug: "testsajt" },
          pages: state.schemaPages.length,
          lastSchemaSyncAt: null,
          revalidateUrl: state.revalidateUrl,
          webhook: { configured: Boolean(state.revalidateUrl), lastStatus: null, lastAt: null, lastError: null },
        });
      }
      if (req.method === "GET") return send(200, { version: 1, pages: state.schemaPages, lastSchemaSyncAt: null });
      return send(200, {
        ok: true,
        created: { pages: body.pages.length, blocks: 2 },
        updated: { pages: 0, blocks: 0 },
        orphans: [],
        revalidateUrl: body.siteUrl ? `${body.siteUrl}/api/sitecms/revalidate` : null,
      });
    });
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => {
  server.close();
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

function reset() {
  state.schemaPages = [];
  state.revalidateUrl = null;
  state.requests = [];
}

function run(cwd, args, extraEnv = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd,
      env: { PATH: process.env.PATH, HOME: cwd, ...(process.env.TZ ? { TZ: process.env.TZ } : {}), CMS_API_URL: baseUrl, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (code) => resolvePromise({ code, stdout, stderr }));
  });
}

/** Ett tillfälligt projekt. sitecms-nuxt länkas in så att configen kan importera paketet. */
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-nuxt-cli-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  symlinkSync(PKG_DIR, join(dir, "node_modules", "sitecms-nuxt"), "dir");
  return dir;
}

const read = (dir, name) => readFileSync(join(dir, name), "utf8");
const snapshot = (dir, names) => Object.fromEntries(names.map((n) => [n, existsSync(join(dir, n)) ? read(dir, n) : null]));
const FILES = ["package.json", "nuxt.config.ts", "sitecms.config.ts", ".env", ".env.local", ".gitignore"];

const nuxtPackage = (extra = {}) =>
  JSON.stringify(
    { name: "kund", private: true, type: "module", scripts: { dev: "nuxt dev", build: "nuxt build", generate: "nuxt generate" }, dependencies: { nuxt: "^4.7.0", "sitecms-nuxt": "^0.1.0" }, ...extra },
    null,
    2,
  ) + "\n";

test("init: Nuxt-projekt — .env, modulen i nuxt.config, sitecms.config, prebuild, pregenerate och sync; är idempotent", async () => {
  reset();
  const dir = project({
    "package.json": nuxtPackage(),
    "nuxt.config.ts": "export default defineNuxtConfig({\n  modules: ['@nuxt/image'],\n  devtools: { enabled: true },\n});\n",
    ".gitignore": "node_modules\n.nuxt\n",
    "tsconfig.json": "{}\n",
  });

  const first = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(first.code, 0, first.stdout + first.stderr);
  assert.match(first.stdout, /Nyckeln gäller sajten "Testsajt"/);
  assert.equal(read(dir, ".env"), `CMS_API_KEY=${GOOD_KEY}\nCMS_API_URL=${baseUrl}\n`, "Nuxt läser .env, inte .env.local");
  assert.equal(existsSync(join(dir, ".env.local")), false, "ingen .env.local som Nuxt ändå inte läser");
  assert.equal(read(dir, ".gitignore"), "node_modules\n.nuxt\n.env\n");
  assert.equal(
    read(dir, "nuxt.config.ts"),
    "export default defineNuxtConfig({\n  modules: ['sitecms-nuxt', '@nuxt/image'],\n  devtools: { enabled: true },\n});\n",
  );
  assert.match(read(dir, "sitecms.config.ts"), /^import \{ defineConfig \} from "sitecms-nuxt";/);
  const scripts = JSON.parse(read(dir, "package.json")).scripts;
  assert.equal(scripts.prebuild, "sitecms-nuxt sync");
  assert.equal(scripts.pregenerate, "sitecms-nuxt sync", "nuxt generate kör pregenerate, inte prebuild");
  assert.deepEqual(Object.keys(scripts), ["dev", "prebuild", "build", "pregenerate", "generate"]);
  const sync = state.requests.find((r) => r.method === "POST" && r.url.endsWith("/schema"));
  assert.ok(sync, "init synkar direkt");
  assert.equal(sync.key, GOOD_KEY);
  assert.equal(sync.body.pages[0].slug, "home");
  assert.match(first.stdout, /v-bind="editable\('home', 'hero\.title'\)"/);
  assert.match(first.stdout, /SITECMS_DEPLOY_HOOK_URL/);
  assert.match(first.stdout, /nuxt generate/);
  assert.doesNotMatch(first.stdout + first.stderr, new RegExp(GOOD_KEY), "nyckeln skrivs aldrig ut");

  const before = snapshot(dir, FILES);
  const second = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(second.code, 0, second.stdout + second.stderr);
  assert.deepEqual(snapshot(dir, FILES), before, "andra körningen ändrar ingenting");
  assert.match(second.stdout, /nuxt\.config\.ts \(modulen finns redan\)/);
  assert.match(second.stdout, /CMS_API_KEY i \.env \(fanns redan\)/);
});

test("init: en annan nyckel i .env ersätts inte utan --force (inget skrivs; med --force kommenteras den gamla ut)", async () => {
  reset();
  const dir = project({
    "package.json": nuxtPackage(),
    "nuxt.config.ts": "export default defineNuxtConfig({ modules: [] })\n",
    ".gitignore": ".env\n",
    ".env": "CMS_API_KEY=sk_gammal_nyckel_1234\nANNAT=1\n",
  });
  const before = snapshot(dir, FILES);
  const safe = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  // Som för .env.local i sitecms-js/cli: utan terminal och utan --force stoppar init innan något skrivs.
  assert.equal(safe.code, 1, safe.stdout + safe.stderr);
  assert.deepEqual(snapshot(dir, FILES), before, "inget ändrat utan --force");
  assert.match(safe.stderr, /\.env har redan en annan CMS_API_KEY \(sk_gamma…1234\)/);
  assert.match(safe.stderr, /--force/);

  const forced = await run(dir, ["init", GOOD_KEY, "--no-install", "--force"]);
  assert.equal(forced.code, 0, forced.stdout + forced.stderr);
  const env = read(dir, ".env");
  assert.match(env, /^# CMS_API_KEY=sk_gammal_nyckel_1234 \(ersatt av sitecms-nuxt init \d{4}-\d{2}-\d{2}\)$/m);
  assert.match(env, new RegExp(`^CMS_API_KEY=${GOOD_KEY}$`, "m"));
  assert.match(env, /^ANNAT=1$/m);
});

test("init: nuxt.config i ovanlig form ändras inte — exakta stegen skrivs ut", async () => {
  reset();
  const config = "export default defineNuxtConfig({\n  $production: {\n    modules: ['a'],\n  },\n});\n";
  const dir = project({ "package.json": nuxtPackage(), "nuxt.config.ts": config, ".gitignore": ".env\n" });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stdout + res.stderr);
  assert.equal(read(dir, "nuxt.config.ts"), config);
  assert.match(res.stdout, /Lägg till modulen/);
  assert.match(res.stdout, /gick inte att ändra automatiskt/);
  assert.match(res.stdout, /modules: \['sitecms-nuxt'\]/);
});

test("init: utan nuxt.config skrivs instruktionen ut; utan nuxt i package.json varnar den", async () => {
  reset();
  const dir = project({ "package.json": JSON.stringify({ name: "x", private: true, scripts: {} }) + "\n" });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stdout + res.stderr);
  assert.ok(!existsSync(join(dir, "nuxt.config.ts")), "skapar ingen nuxt.config");
  assert.match(res.stdout, /ingen nuxt\.config hittades/);
  assert.match(res.stdout, /nuxt finns inte i package\.json/);
  assert.equal(read(dir, ".gitignore").split("\n").includes(".env"), true);
});

test("init: ogiltig nyckel stoppar innan något skrivs", async () => {
  reset();
  const dir = project({ "package.json": nuxtPackage(), "nuxt.config.ts": "export default defineNuxtConfig({})\n" });
  const before = snapshot(dir, FILES);
  const res = await run(dir, ["init", "sk_fel", "--no-install"]);
  assert.equal(res.code, 1);
  assert.match(res.stderr, /godkändes inte/);
  assert.deepEqual(snapshot(dir, FILES), before);
});

test("sync: skickar sitecms.config.ts (importerad från sitecms-nuxt) med nyckeln", async () => {
  reset();
  const dir = project({
    "package.json": nuxtPackage(),
    "sitecms.config.ts": [
      'import { defineConfig } from "sitecms-nuxt";',
      "export default defineConfig({",
      '  pages: [{ slug: "home", title: "Start", blocks: [{ key: "hero.title", default: "Hej" }] }],',
      '  collections: [{ key: "team", label: "Team", fields: [{ key: "namn", type: "text" }] }],',
      "});",
      "",
    ].join("\n"),
  });
  const res = await run(dir, ["sync"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(res.code, 0, res.stdout + res.stderr);
  const sync = state.requests.find((r) => r.method === "POST" && r.url.endsWith("/schema"));
  assert.equal(sync.key, GOOD_KEY);
  assert.equal(sync.body.version, 2, "samlingar ger schemaversion 2");
  assert.equal(sync.body.pages[0].blocks[0].key, "hero.title");
  assert.equal(sync.body.collections[0].key, "team");
});

test("sync: utan nyckel hoppas steget över (exit 0), med --strict failar det", async () => {
  reset();
  const dir = project({
    "package.json": nuxtPackage(),
    "sitecms.config.ts": 'import { defineConfig } from "sitecms-nuxt";\nexport default defineConfig({ pages: [] });\n',
  });
  const skipped = await run(dir, ["sync"]);
  assert.equal(skipped.code, 0);
  assert.match(skipped.stderr, /CMS_API_KEY saknas/);
  assert.equal(state.requests.length, 0);
  const strict = await run(dir, ["sync", "--strict"]);
  assert.equal(strict.code, 1);
});

test("doctor och help nämner sitecms-nuxt", async () => {
  reset();
  const dir = project({
    "package.json": nuxtPackage(),
    "sitecms.config.ts": 'import { defineConfig } from "sitecms-nuxt";\nexport default defineConfig({ pages: [{ slug: "home", title: "Start" }] });\n',
  });
  const doctor = await run(dir, ["doctor"], { CMS_API_KEY: GOOD_KEY });
  assert.match(doctor.stdout + doctor.stderr, /sitecms-nuxt/);
  assert.match(doctor.stdout, /Testsajt/);
  assert.doesNotMatch(doctor.stdout + doctor.stderr, new RegExp(GOOD_KEY));
  const help = await run(dir, ["--help"]);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /sitecms-nuxt — koppla en Nuxt-sajt till sitecms/);
  assert.match(help.stdout, /sitecms-nuxt init \[nyckel\]/);
});
