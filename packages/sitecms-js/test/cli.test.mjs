// Det generiska CLI:t (dist/cli.js, kommandot `sitecms`) mot en lokal mock av sitecms.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { addSyncToPrebuild, collectionSyncLines, collectionsForSync, findSyncScript, schemaVersionFor, upsertEnvText } from "../dist/cli/index.js";

const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(PKG_DIR, "dist", "cli.js");
const GOOD_KEY = "sk_test_godkand";

const state = { requests: [], locked: null, revalidateUrl: null, webhook: null, collectionsReport: null };
let server;
let baseUrl;
const tempDirs = [];

before(async () => {
  server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      const body = raw ? JSON.parse(raw) : null;
      state.requests.push({ method: req.method, url: req.url, body });
      const send = (status, data) => {
        res.writeHead(status, { "content-type": "application/json" });
        res.end(JSON.stringify(data));
      };
      const m = req.url.match(/^\/api\/v1\/(?:site|sites\/[^/]+)\/(health|schema)$/);
      if (!m) return send(404, { error: "Hittades inte." });
      if (req.headers["x-api-key"] !== GOOD_KEY) return send(401, { error: "Ogiltig API-nyckel." });
      if (m[1] === "health") {
        return send(200, {
          ok: true,
          site: { name: "Testsajt", slug: "testsajt" },
          pages: 1,
          lastSchemaSyncAt: null,
          revalidateUrl: state.revalidateUrl,
          webhook: state.webhook ?? { configured: false, lastStatus: null, lastAt: null, lastError: null },
        });
      }
      if (req.method === "GET") return send(200, { version: 1, pages: [], lastSchemaSyncAt: null });
      if (state.locked) return send(200, { ok: true, locked: true, ...state.locked });
      if (body.version !== 1 && body.version !== 2) return send(400, { error: "Ogiltigt schema.", issues: ["version"] });
      return send(200, {
        ok: true,
        created: { pages: body.pages.length, blocks: 1 },
        updated: { pages: 0, blocks: 0 },
        orphans: [],
        revalidateUrl: null,
        // Som sitecms (Fas 2): `collections` bara när deklarationen hade samlingar.
        ...(Array.isArray(body.collections) ? { collections: state.collectionsReport ?? { created: body.collections.length, updated: 0, pruned: { collections: 0, fields: 0 }, orphans: [], orphanCollections: [] } } : {}),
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
  state.requests = [];
  state.locked = null;
  state.revalidateUrl = null;
  state.webhook = null;
  state.collectionsReport = null;
}

function run(cwd, args, extraEnv = {}) {
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      cwd,
      env: { PATH: process.env.PATH, HOME: cwd, CMS_API_URL: baseUrl, ...extraEnv },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (d) => (stdout += d));
    child.stderr.on("data", (d) => (stderr += d));
    child.on("close", (code) => resolvePromise({ code, stdout, stderr }));
  });
}

/** Ett tillfälligt projekt med sitecms-js länkat i node_modules. */
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-js-cli-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  symlinkSync(PKG_DIR, join(dir, "node_modules", "sitecms-js"), "dir");
  return dir;
}
const read = (dir, name) => readFileSync(join(dir, name), "utf8");

test("hjälpare: bin-parametern i prebuild, sync-mönster och env-kommentar", () => {
  const edit = addSyncToPrebuild('{\n  "scripts": {\n    "build": "astro build"\n  }\n}\n');
  assert.equal(edit.text, '{\n  "scripts": {\n    "prebuild": "sitecms sync",\n    "build": "astro build"\n  }\n}\n');
  assert.equal(addSyncToPrebuild('{"scripts":{"build":"x"}}', "sitecms-astro").text, '{"scripts":{"prebuild":"sitecms-astro sync","build":"x"}}');
  // Generiska `sitecms` räknar även adaptrarnas sync; en adapter bara sin egen.
  assert.equal(findSyncScript({ build: "sitecms-next sync && next build" }), "build");
  assert.equal(findSyncScript({ build: "sitecms sync && x" }, "sitecms-next"), null);
  assert.equal(findSyncScript({ build: "npx sitecms-js sync" }), "build");
  assert.equal(findSyncScript({ build: "mysitecms sync" }), null);
  assert.equal(
    upsertEnvText("CMS_API_KEY=a\n", "CMS_API_KEY", "b", "2026-11-30").text,
    "# CMS_API_KEY=a (ersatt av sitecms init 2026-11-30)\nCMS_API_KEY=b\n",
  );
  assert.equal(schemaVersionFor({ pages: [] }), 1);
  assert.equal(schemaVersionFor({ pages: [], collections: [] }), 1);
  assert.equal(schemaVersionFor({ pages: [], collections: [{ key: "a", label: "A", fields: [] }] }), 2);
  assert.equal(schemaVersionFor({ version: 1, pages: [], collections: [{ key: "a", label: "A", fields: [] }] }), 1);
});

test("init (generiskt, --no-install): env, gitignore, config från sitecms-js, prebuild, sync och nästa steg", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify({ name: "astro-sajt", scripts: { build: "astro build" }, dependencies: { astro: "5.0.0" } }, null, 2) + "\n",
  });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(read(dir, ".env.local"), `CMS_API_KEY=${GOOD_KEY}\n`);
  assert.equal(read(dir, ".gitignore"), ".env.local\n");
  const config = read(dir, "sitecms.config.mjs");
  assert.match(config, /^import \{ defineConfig \} from "sitecms-js";$/m);
  assert.match(config, /`sitecms init`/);
  const pkg = JSON.parse(read(dir, "package.json"));
  assert.equal(pkg.scripts.prebuild, "sitecms sync");
  assert.match(res.stdout, /Installera paketet: npm install sitecms-js@\^0\.1/);
  assert.match(res.stdout, /handleRevalidateWebhook/);
  assert.match(res.stdout, /deploy hook/);
  const post = state.requests.find((r) => r.method === "POST");
  assert.equal(post.url, "/api/v1/site/schema");
  assert.equal(post.body.version, 1);
  assert.equal(post.body.pages[0].slug, "home");
  assert.equal(existsSync(join(dir, "app")), false);
});

test("collectionsForSync: Fas 2:s JSON-format — kända nycklar, ordning, inga undefined", () => {
  assert.equal(collectionsForSync(undefined), undefined);
  assert.deepEqual(collectionsForSync([]), []);
  assert.deepEqual(
    collectionsForSync([
      {
        key: "medarbetare",
        label: "Medarbetare",
        singular: undefined,
        description: "Visas på /om-oss",
        titleField: "namn",
        slug: true,
        sortable: true,
        render: () => null,
        fields: [
          { key: "namn", type: "text", label: "Namn", required: true, maxLength: 80, component: "X" },
          { key: "timpris", type: "number", min: 0, max: 5000, integer: true },
          { key: "avdelning", type: "select", options: ["Bygg", { value: "el", label: "El" }] },
          { key: "bio", type: "richtext", multiline: true, help: "Kort" },
        ],
      },
    ]),
    [
      {
        key: "medarbetare",
        label: "Medarbetare",
        description: "Visas på /om-oss",
        titleField: "namn",
        slug: true,
        sortable: true,
        fields: [
          { key: "namn", type: "text", label: "Namn", required: true, maxLength: 80 },
          { key: "timpris", type: "number", min: 0, max: 5000, integer: true },
          { key: "avdelning", type: "select", options: ["Bygg", { value: "el", label: "El" }] },
          { key: "bio", type: "richtext", help: "Kort", multiline: true },
        ],
      },
    ],
  );
});

test("collectionSyncLines: created/updated/pruned, dolda fält och kvarvarande samlingar", () => {
  assert.deepEqual(collectionSyncLines(undefined), []);
  assert.deepEqual(collectionSyncLines({ created: 1, updated: 0, pruned: { collections: 0, fields: 0 }, orphans: [], orphanCollections: [] }), [
    { kind: "ok", text: "Samlingar: skapade 1, uppdaterade 0." },
  ]);
  const lines = collectionSyncLines({
    created: 0,
    updated: 2,
    pruned: { collections: 1, fields: 3 },
    orphans: [{ collection: "team", field: "gammal" }],
    orphanCollections: ["projekt", "recept"],
  });
  assert.deepEqual(lines[0], { kind: "ok", text: "Samlingar: skapade 0, uppdaterade 2, tog bort 1 samling och 3 fält." });
  assert.equal(lines[1].kind, "warn");
  assert.match(lines[1].text, /^1 fält i samlingar finns i sitecms men inte i configen/);
  assert.deepEqual(lines[2], { kind: "item", text: "  • team / gammal" });
  assert.deepEqual(lines[3].kind, "warn");
  assert.match(lines[3].text, /2 samlingar finns i sitecms men inte i configen .*: projekt, recept$/);
});

test("sync: samlingar ger schemaversion 2 och Fas 2:s format, svaret skrivs ut; låst sajt → varning och exit 0", async () => {
  reset();
  state.collectionsReport = {
    created: 1,
    updated: 0,
    pruned: { collections: 0, fields: 0 },
    orphans: [{ collection: "team", field: "gammal" }],
    orphanCollections: ["projekt"],
  };
  const dir = project({
    "sitecms.config.mjs":
      'import { defineConfig } from "sitecms-js";\n' +
      'export default defineConfig({ pages: [], locales: ["sv", "en"], collections: [{ key: "team", label: "Team", fields: [{ key: "namn", type: "text" }] }] });\n',
  });
  const res = await run(dir, ["sync"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(res.code, 0, res.stderr);
  const post = state.requests.find((r) => r.method === "POST");
  assert.equal(post.body.version, 2);
  assert.deepEqual(post.body.collections, [{ key: "team", label: "Team", fields: [{ key: "namn", type: "text" }] }]);
  assert.deepEqual(post.body.locales, ["sv", "en"]);
  assert.match(res.stdout, /Samlingar: skapade 1, uppdaterade 0\./);
  assert.match(res.stdout, /1 fält i samlingar finns i sitecms men inte i configen/);
  assert.match(res.stdout, /team \/ gammal/);
  assert.match(res.stdout, /1 samling finns i sitecms men inte i configen .*: projekt/);

  // Utan samlingar i configen: inget `collections` i anropet och ingen samlingsrad.
  reset();
  const plain = project({ "sitecms.config.mjs": "export default { pages: [] };\n" });
  const plainRes = await run(plain, ["sync"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(plainRes.code, 0, plainRes.stderr);
  assert.equal("collections" in state.requests.find((r) => r.method === "POST").body, false);
  assert.doesNotMatch(plainRes.stdout, /Samlingar:/);

  reset();
  state.locked = { message: "Kontot saknar aktivt abonnemang." };
  const locked = await run(dir, ["sync", "--strict"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(locked.code, 0);
  assert.match(locked.stderr, /panel är låst — inga fält synkades/);
  assert.match(locked.stderr, /https:\/\/sitecms\.se\/admin\/abonnemang/);
  assert.doesNotMatch(locked.stdout, /Skapade/);
});

test("sync utan nyckel: tips om npx sitecms-js init; --strict → exit 1", async () => {
  reset();
  const dir = project({ "sitecms.config.mjs": "export default { pages: [] };\n" });
  const res = await run(dir, ["sync"]);
  assert.equal(res.code, 0);
  assert.match(res.stdout, /npx sitecms-js init/);
  assert.equal((await run(dir, ["sync", "--strict"])).code, 1);
});

test("doctor: allt grönt, varningar och fel (exit 1 vid fel)", async () => {
  reset();
  state.revalidateUrl = "https://kund.se/api/sitecms/revalidate";
  state.webhook = { configured: true, lastStatus: "ok", lastAt: "2026-11-30T10:00:00.000Z", lastError: null };
  const dir = project({
    "package.json": JSON.stringify({ name: "x", scripts: { prebuild: "sitecms sync" }, dependencies: { "sitecms-js": "^0.1.0" } }),
    "sitecms.config.mjs": 'export default { pages: [{ slug: "home", title: "Start", blocks: [{ key: "a" }] }] };\n',
    ".env.local": `CMS_API_KEY=${GOOD_KEY}\n`,
  });
  const ok = await run(dir, ["doctor"]);
  assert.equal(ok.code, 0, ok.stderr + ok.stdout);
  assert.match(ok.stdout, /✔ sitecms-js \^0\.1\.0 i package\.json/);
  assert.match(ok.stdout, /✔ scripts\.prebuild kör sitecms sync/);
  assert.match(ok.stdout, /✔ CMS_API_KEY finns \(\.env\.local/);
  assert.match(ok.stdout, /✔ sitecms\.config\.mjs: 1 sida, 1 fält/);
  assert.match(ok.stdout, /Ansluten till "Testsajt"/);
  assert.match(ok.stdout, /Allt ser bra ut/);
  assert.doesNotMatch(ok.stdout, new RegExp(GOOD_KEY), "nyckeln skrivs aldrig ut i klartext");

  reset();
  const bad = await run(dir, ["doctor"], { CMS_API_KEY: "sk_fel", CMS_SITE: "gammal" });
  assert.equal(bad.code, 1);
  assert.match(bad.stderr, /API-nyckeln godkändes inte/);
  assert.match(bad.stdout, /CMS_SITE=gammal är satt/);

  const empty = project({});
  const missing = await run(empty, ["doctor"]);
  assert.equal(missing.code, 1);
  assert.match(missing.stderr, /CMS_API_KEY saknas/);
  assert.match(missing.stdout, /Ingen package\.json/);
});

test("help och okänt kommando", async () => {
  const dir = project({});
  const help = await run(dir, ["--help"]);
  assert.equal(help.code, 0);
  assert.match(help.stdout, /sitecms init \[nyckel\]/);
  assert.match(help.stdout, /sitecms doctor/);
  const unknown = await run(dir, ["nope"]);
  assert.equal(unknown.code, 1);
  assert.match(unknown.stderr, /Okänt kommando "nope"\. Kör sitecms help\./);
});
