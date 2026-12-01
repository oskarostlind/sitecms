// Det generiska CLI:t (dist/cli.js, kommandot `sitecms-js`) mot en lokal mock av sitecms.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addSyncToPrebuild,
  collectionSyncLines,
  collectionsForSync,
  findSyncScript,
  gitignoreMatches,
  lockedWarningLines,
  schemaVersionFor,
  today,
  upsertEnvText,
} from "../dist/cli/index.js";

const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(PKG_DIR, "dist", "cli.js");
const GOOD_KEY = "sk_test_godkand";

const state = { requests: [], locked: null, revalidateUrl: null, webhook: null, collectionsReport: null, schema: null };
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
      if (req.method === "GET") return send(200, state.schema ?? { version: 1, pages: [], lastSchemaSyncAt: null });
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
  state.schema = null;
}

/** `extraEnv` med värdet undefined tar bort variabeln (t.ex. CMS_API_URL, för att läsa den ur env-filen). */
function run(cwd, args, extraEnv = {}, cli = CLI) {
  const env = { PATH: process.env.PATH, HOME: cwd, CMS_API_URL: baseUrl, ...extraEnv };
  for (const [name, value] of Object.entries(env)) if (value === undefined) delete env[name];
  return new Promise((resolvePromise) => {
    const child = spawn(process.execPath, [cli, ...args], {
      cwd,
      env,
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
  assert.equal(edit.text, '{\n  "scripts": {\n    "prebuild": "sitecms-js sync",\n    "build": "astro build"\n  }\n}\n');
  assert.equal(addSyncToPrebuild('{"scripts":{"build":"x"}}', "sitecms-astro").text, '{"scripts":{"prebuild":"sitecms-astro sync","build":"x"}}');
  // Generiska `sitecms-js` (och äldre `sitecms`) räknar även adaptrarnas sync; en adapter bara sin egen.
  assert.equal(findSyncScript({ build: "sitecms sync && x" }), "build");
  assert.equal(findSyncScript({ build: "sitecms-next sync && next build" }), "build");
  assert.equal(findSyncScript({ build: "sitecms sync && x" }, "sitecms-next"), null);
  assert.equal(findSyncScript({ build: "npx sitecms-js sync" }), "build");
  assert.equal(findSyncScript({ build: "mysitecms sync" }), null);
  assert.equal(
    upsertEnvText("CMS_API_KEY=a\n", "CMS_API_KEY", "b", "2026-11-30").text,
    "# CMS_API_KEY=a (ersatt av sitecms-js init 2026-11-30)\nCMS_API_KEY=b\n",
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
  // CMS_API_URL pekar på mocken (inte sitecms.se) och sparas bredvid nyckeln.
  assert.equal(read(dir, ".env.local"), `CMS_API_KEY=${GOOD_KEY}\nCMS_API_URL=${baseUrl}\n`);
  assert.equal(read(dir, ".gitignore"), ".env.local\n");
  const config = read(dir, "sitecms.config.mjs");
  assert.match(config, /^import \{ defineConfig \} from "sitecms-js";$/m);
  assert.match(config, /`sitecms-js init`/);
  const pkg = JSON.parse(read(dir, "package.json"));
  assert.equal(pkg.scripts.prebuild, "sitecms-js sync");
  // Astro-projekt: tipset om adaptern.
  assert.match(res.stdout, /Astro-projekt: använd hellre sitecms-astro \(npx sitecms-astro init\)/);
  assert.match(res.stdout, /Installera paketet: npm install sitecms-js@\^0\.1/);
  assert.match(res.stdout, /handleRevalidateWebhook/);
  assert.match(res.stdout, /deploy hook/);
  const post = state.requests.find((r) => r.method === "POST");
  assert.equal(post.url, "/api/v1/site/schema");
  assert.equal(post.body.version, 1);
  assert.equal(post.body.pages[0].slug, "home");
  assert.equal(existsSync(join(dir, "app")), false);
});

test("init med en annan server än sitecms.se: CMS_API_URL sparas bredvid nyckeln och används av nästa kommando", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify({ name: "sajt", scripts: { build: "vite build" } }, null, 2) + "\n",
    ".env.local": "# egen rad\nCMS_API_URL=https://gammal.example\n",
  });
  // Miljöns CMS_API_URL (mocken) vinner över filen; den gamla raden kommenteras ut, inget raderas.
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(
    read(dir, ".env.local"),
    `# egen rad\n# CMS_API_URL=https://gammal.example (ersatt av sitecms-js init ${today()})\nCMS_API_URL=${baseUrl}\nCMS_API_KEY=${GOOD_KEY}\n`,
  );
  assert.match(res.stdout, new RegExp(`CMS_API_URL=${baseUrl.replace(/[.]/g, "\\.")} i \\.env\\.local \\(den gamla raden är utkommenterad\\)`));
  assert.match(res.stdout, /Lägg CMS_API_KEY=… och CMS_API_URL=http:\/\/127\.0\.0\.1:\d+ som miljövariabler hos ditt webbhotell/);

  // Nästa kommando utan CMS_API_URL i miljön hittar servern via .env.local.
  reset();
  const sync = await run(dir, ["sync"], { CMS_API_URL: undefined });
  assert.equal(sync.code, 0, sync.stderr + sync.stdout);
  assert.match(sync.stdout, new RegExp(`synkar sitecms\\.config\\.mjs → ${baseUrl.replace(/[.]/g, "\\.")}`));
  assert.equal(state.requests.filter((r) => r.method === "POST").length, 1);

  // Andra init: inget ändras.
  const before = read(dir, ".env.local");
  const again = await run(dir, ["init", "--no-install"], { CMS_API_URL: undefined });
  assert.equal(again.code, 0, again.stderr + again.stdout);
  assert.equal(read(dir, ".env.local"), before);
  assert.match(again.stdout, /CMS_API_URL i \.env\.local \(fanns redan\)/);
});

test("init från befintlig struktur: sidor OCH samlingar med fält; sync direkt efteråt skickar samma struktur", async () => {
  reset();
  // Som GET …/schema i sitecms: normaliserade fält (null/false), dolda fält och entryCount.
  state.schema = {
    version: 1,
    lastSchemaSyncAt: null,
    pages: [
      {
        slug: "home",
        title: "Startsida",
        description: null,
        blocks: [{ key: "hero.title", type: "text", label: "Rubrik", help: null, hasValue: true }],
      },
    ],
    collections: [
      {
        key: "team",
        label: "Medarbetare",
        singular: "Medarbetare",
        description: null,
        titleField: "namn",
        slug: false,
        sortable: true,
        entryCount: 3,
        fields: [
          { key: "namn", type: "text", label: "Namn", help: null, required: true, maxLength: null, multiline: false },
          { key: "bild", type: "image", label: "Porträtt", help: "Kvadratisk", required: false },
          { key: "roll", type: "select", label: null, help: null, required: false, options: [{ value: "vd", label: "VD" }, { value: "säljare", label: "säljare" }] },
          { key: "gammal", type: "text", label: "Gammalt", help: null, required: false, maxLength: null, multiline: false, hidden: true },
        ],
      },
      {
        key: "projekt",
        label: "Projekt",
        singular: "Projekt",
        description: "Utförda jobb",
        titleField: "titel",
        slug: true,
        sortable: false,
        entryCount: 0,
        fields: [
          { key: "titel", type: "text", label: "Titel", help: null, required: true, maxLength: 80, multiline: false },
          { key: "kvm", type: "number", label: "Yta", help: null, required: false, min: 0, max: null, integer: true },
          { key: "taxa", type: "select", label: null, help: null, required: false, options: [{ value: "a", label: "a" }, { value: "b", label: "b" }] },
        ],
      },
    ],
  };
  const dir = project({ "package.json": JSON.stringify({ name: "sajt", scripts: { build: "vite build" } }, null, 2) + "\n" });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /sitecms\.config\.mjs \(1 sida och 2 samlingar från sitecms\)/);
  const config = read(dir, "sitecms.config.mjs");
  assert.match(config, /från strukturen som redan finns i sitecms/);
  assert.match(config, /^  collections: \[$/m);
  assert.doesNotMatch(config, /gammal/, "dolda fält är redan orphans och tas inte med");

  // Synken som init kör: samma sidor och samlingar som sitecms redan har.
  const post = state.requests.find((r) => r.method === "POST");
  assert.equal(post.body.version, 2);
  assert.deepEqual(post.body.pages, [{ slug: "home", title: "Startsida", blocks: [{ key: "hero.title", label: "Rubrik" }] }]);
  assert.deepEqual(post.body.collections, [
    {
      key: "team",
      label: "Medarbetare",
      titleField: "namn",
      sortable: true,
      fields: [
        { key: "namn", label: "Namn", required: true },
        { key: "bild", type: "image", label: "Porträtt", help: "Kvadratisk" },
        { key: "roll", type: "select", options: [{ value: "vd", label: "VD" }, { value: "säljare", label: "säljare" }] },
      ],
    },
    {
      key: "projekt",
      label: "Projekt",
      description: "Utförda jobb",
      titleField: "titel",
      slug: true,
      fields: [
        { key: "titel", label: "Titel", required: true, maxLength: 80 },
        { key: "kvm", type: "number", label: "Yta", min: 0, integer: true },
        { key: "taxa", type: "select", options: ["a", "b"] },
      ],
    },
  ]);

  // Bara samlingar (inga sidor) räcker också för att bygga configen från sitecms.
  reset();
  state.schema = { version: 1, lastSchemaSyncAt: null, pages: [], collections: [{ key: "faq", label: "FAQ", singular: "FAQ", description: null, titleField: "fraga", slug: false, sortable: false, entryCount: 0, fields: [{ key: "fraga", type: "text", label: "Fråga", help: null, required: false }] }] };
  const only = project({ "package.json": JSON.stringify({ name: "sajt" }) + "\n" });
  const onlyRes = await run(only, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(onlyRes.code, 0, onlyRes.stderr + onlyRes.stdout);
  assert.match(onlyRes.stdout, /\(1 samling från sitecms\)/);
  const onlyPost = state.requests.find((r) => r.method === "POST");
  assert.deepEqual(onlyPost.body.pages, []);
  assert.deepEqual(onlyPost.body.collections, [{ key: "faq", label: "FAQ", titleField: "fraga", fields: [{ key: "fraga", label: "Fråga" }] }]);
});

test("lockedWarningLines: länken till abonnemanget följer CMS_API_URL", () => {
  assert.equal(lockedWarningLines().at(-1), "Aktivera ett abonnemang: https://sitecms.se/admin/abonnemang");
  assert.equal(lockedWarningLines(undefined, "https://sitecms.se").at(-1), "Aktivera ett abonnemang: https://sitecms.se/admin/abonnemang");
  assert.equal(lockedWarningLines("Låst.", "http://localhost:3000/").at(-1), "Aktivera ett abonnemang: http://localhost:3000/admin/abonnemang");
  assert.equal(lockedWarningLines("Låst.", "https://cms.example.se").at(-1), "Aktivera ett abonnemang: https://cms.example.se/admin/abonnemang");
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
  // Länken går till panelen som CMS_API_URL pekar på (här mocken), inte sitecms.se.
  assert.ok(locked.stderr.includes(`${baseUrl}/admin/abonnemang`), locked.stderr);
  assert.doesNotMatch(locked.stderr, /https:\/\/sitecms\.se\/admin\/abonnemang/);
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
  assert.match(ok.stdout, /✔ scripts\.prebuild kör sitecms-js sync/);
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
  assert.match(help.stdout, /sitecms-js init \[nyckel\]/);
  assert.match(help.stdout, /sitecms-js doctor/);
  assert.doesNotMatch(help.stdout, /npx sitecms(?!-)/, "paketet sitecms finns inte på npm");
  const unknown = await run(dir, ["nope"]);
  assert.equal(unknown.code, 1);
  assert.match(unknown.stderr, /Okänt kommando "nope"\. Kör sitecms-js help\./);
});

test("hjälpare: addSyncToPrebuild med annat pre-script (pregenerate), gitignoreMatches och today", () => {
  // pregenerate läggs före generate, och prebuild räknas inte som "kör redan sync".
  const raw = '{\n  "scripts": {\n    "prebuild": "sitecms-nuxt sync",\n    "build": "nuxt build",\n    "generate": "nuxt generate"\n  }\n}\n';
  const edit = addSyncToPrebuild(raw, "sitecms-nuxt", "pregenerate");
  assert.equal(edit.result, "added");
  assert.equal(
    edit.text,
    '{\n  "scripts": {\n    "prebuild": "sitecms-nuxt sync",\n    "build": "nuxt build",\n    "pregenerate": "sitecms-nuxt sync",\n    "generate": "nuxt generate"\n  }\n}\n',
  );
  assert.equal(addSyncToPrebuild(edit.text, "sitecms-nuxt", "pregenerate").result, "ok");
  // Befintligt pregenerate förlängs; generate som redan kör sync räknas.
  assert.equal(
    addSyncToPrebuild('{"scripts":{"pregenerate":"x"}}', "sitecms-nuxt", "pregenerate").text,
    '{"scripts":{"pregenerate":"x && sitecms-nuxt sync"}}',
  );
  assert.deepEqual(addSyncToPrebuild('{"scripts":{"generate":"sitecms-nuxt sync && nuxt generate"}}', "sitecms-nuxt", "pregenerate").result, "ok");
  // Utan generate: sist i scripts.
  assert.equal(addSyncToPrebuild('{"scripts":{"dev":"nuxt dev"}}', "sitecms-nuxt", "pregenerate").text, '{"scripts":{"dev":"nuxt dev","pregenerate":"sitecms-nuxt sync"}}');

  assert.equal(gitignoreMatches(".env", ".env"), true);
  assert.equal(gitignoreMatches(".env*", ".env.local"), true);
  assert.equal(gitignoreMatches("/.env.local", ".env.local"), true);
  assert.equal(gitignoreMatches("**/.env", ".env"), true);
  assert.equal(gitignoreMatches(".env.local", ".env"), false);
  assert.equal(gitignoreMatches("config/.env", ".env"), false);
  assert.equal(gitignoreMatches("node_modules/", ".env"), false);
  assert.equal(today(new Date(2026, 0, 5)), "2026-01-05");
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
});

test("runCli med envFile och syncScripts (som sitecms-nuxt): .env, .gitignore, pregenerate, läser .env först", async () => {
  reset();
  const adapterCli = [
    'import { runCli } from "sitecms-js/cli";',
    'import { fileURLToPath } from "node:url";',
    "await runCli({",
    '  bin: "sitecms-x", packageName: "sitecms-js", version: "0.2.0", cliFile: fileURLToPath(import.meta.url),',
    '  envFile: ".env", syncScripts: ["pregenerate", "inte-pre", "prebuild"],',
    "});",
    "",
  ].join("\n");
  const dir = project({
    "package.json": JSON.stringify({ name: "nuxt-sajt", scripts: { build: "nuxt build", generate: "nuxt generate" } }, null, 2) + "\n",
    ".gitignore": "node_modules\n",
    "cli.mjs": adapterCli,
  });
  const cli = join(dir, "cli.mjs");
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"], {}, cli);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(read(dir, ".env"), `CMS_API_KEY=${GOOD_KEY}\nCMS_API_URL=${baseUrl}\n`);
  assert.equal(existsSync(join(dir, ".env.local")), false, "envFile ersätter .env.local");
  assert.equal(read(dir, ".gitignore"), "node_modules\n.env\n");
  const pkg = JSON.parse(read(dir, "package.json"));
  assert.equal(pkg.scripts.prebuild, "sitecms-x sync");
  assert.equal(pkg.scripts.pregenerate, "sitecms-x sync");
  assert.equal(pkg.scripts["inte-pre"], undefined, "bara pre-scripts");
  assert.deepEqual(Object.keys(pkg.scripts), ["prebuild", "build", "pregenerate", "generate"]);
  assert.match(res.stdout, /"pregenerate": "sitecms-x sync" i package\.json/);

  // Andra körningen: inget ändras, och .env läses före .env.local.
  writeFileSync(join(dir, ".env.local"), "CMS_API_KEY=sk_fel_i_env_local\n");
  const doctor = await run(dir, ["doctor"], {}, cli);
  assert.match(doctor.stdout, /✔ CMS_API_KEY finns \(\.env och \.env\.local/);
  assert.match(doctor.stdout, /Ansluten till "Testsajt"/, doctor.stdout + doctor.stderr);
  const again = await run(dir, ["init", "--no-install"], {}, cli);
  assert.equal(again.code, 0, again.stderr + again.stdout);
  assert.match(again.stdout, /pregenerate \(scripts\.pregenerate kör redan sitecms-x sync\)/);
  assert.match(again.stdout, /CMS_API_KEY i \.env \(fanns redan\)/);
});
