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
const GOOD_KEY = "sk_test_godkand";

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
      const m = req.url.match(/^\/api\/v1\/(?:site|sites\/[^/]+)\/(health|schema)$/);
      if (!m) return send(404, { error: "Hittades inte." });
      if (req.headers["x-api-key"] !== GOOD_KEY) return send(401, { error: "Ogiltig API-nyckel." });
      if (m[1] === "health") {
        return send(200, {
          ok: true,
          site: { name: "Testsajt", slug: "testsajt" },
          pages: state.schemaPages.length,
          lastSchemaSyncAt: null,
          revalidateUrl: state.revalidateUrl,
          webhook: { configured: false, lastStatus: null, lastAt: null, lastError: null },
        });
      }
      if (req.method === "GET") return send(200, { version: 1, pages: state.schemaPages, lastSchemaSyncAt: null });
      return send(200, {
        ok: true,
        created: { pages: body.pages.length, blocks: 2 },
        updated: { pages: 0, blocks: 0 },
        orphans: [],
        revalidateUrl: null,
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

/** Ett tillfälligt projekt. sitecms-sveltekit länkas in så att configen kan importera paketet. */
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-svelte-cli-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  symlinkSync(PKG_DIR, join(dir, "node_modules", "sitecms-sveltekit"), "dir");
  return dir;
}

const read = (dir, name) => readFileSync(join(dir, name), "utf8");
const snapshot = (dir, names) => Object.fromEntries(names.map((n) => [n, existsSync(join(dir, n)) ? read(dir, n) : null]));

const KIT_PKG = {
  name: "kund",
  private: true,
  type: "module",
  scripts: { dev: "vite dev", build: "vite build" },
  devDependencies: { "@sveltejs/kit": "^3.4.1", svelte: "^5.0.0" },
  dependencies: { "sitecms-sveltekit": "^0.1.0" },
};

test("init: SvelteKit med TypeScript — skapar endpoints, hooks, env, config, prebuild och är idempotent", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "src/routes/+page.svelte": "<h1>Hej</h1>\n",
    ".gitignore": "node_modules\n",
    ".env.local": "# lokalt\nOTHER=1\n",
  });

  const first = await run(dir, ["init", GOOD_KEY]);
  assert.equal(first.code, 0, first.stderr + first.stdout);

  assert.equal(read(dir, ".env.local"), `# lokalt\nOTHER=1\nCMS_API_KEY=${GOOD_KEY}\nCMS_API_URL=${baseUrl}\n`);
  assert.equal(read(dir, ".gitignore"), "node_modules\n.env.local\n");
  assert.match(read(dir, "src/routes/api/sitecms/revalidate/+server.ts"), /^export \{ revalidate as POST \} from "sitecms-sveltekit\/server";$/m);
  assert.match(read(dir, "src/routes/api/sitecms/events/+server.ts"), /^export \{ events as POST \} from "sitecms-sveltekit\/server";$/m);
  assert.match(read(dir, "src/routes/api/sitecms/preview/+server.ts"), /^export \{ preview as GET \} from "sitecms-sveltekit\/server";$/m);
  assert.match(read(dir, "src/routes/api/sitecms/events/+server.ts"), /^\/\/ Trafik/m, "svensk kommentar");
  const hooks = read(dir, "src/hooks.server.ts");
  assert.match(hooks, /^import \* as env from "\$app\/env\/private";$/m, "SvelteKit 3: $app/env/private");
  assert.match(hooks, /^import \{ configureSitecms, sitecmsHandle \} from "sitecms-sveltekit\/server";$/m);
  assert.match(hooks, /^configureSitecms\(\{ env \}\);$/m);
  assert.match(hooks, /^export const handle = sitecmsHandle;$/m);
  const envTs = read(dir, "src/env.ts");
  assert.match(envTs, /^import \{ defineEnvVars \} from "@sveltejs\/kit\/env";$/m);
  assert.match(envTs, /CMS_API_KEY: \{ schema: optional \}/);
  assert.match(envTs, /CMS_API_URL: \{ schema: optional \}/);

  const config = read(dir, "sitecms.config.ts");
  assert.match(config, /import \{ defineConfig \} from "sitecms-sveltekit";/);
  assert.match(config, /slug: "home"/);

  const pkgAfter = JSON.parse(read(dir, "package.json"));
  assert.equal(pkgAfter.scripts.prebuild, "sitecms-sveltekit sync");
  assert.deepEqual(Object.keys(pkgAfter.scripts), ["dev", "prebuild", "build"]);
  assert.deepEqual(pkgAfter.dependencies, KIT_PKG.dependencies);

  // Synken kördes med nyckelroutern och configens sidor.
  const posts = state.requests.filter((r) => r.method === "POST");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, "/api/v1/site/schema");
  assert.equal(posts[0].body.pages[0].slug, "home");
  assert.equal(posts[0].key, GOOD_KEY);

  // Nästa steg skrivs ut; layouten rörs inte.
  assert.match(first.stdout, /Live-förhandsgranskning och trafik/);
  assert.match(first.stdout, /src\/routes\/\+layout\.server\.ts/);
  assert.match(first.stdout, /sitecmsLayoutData\(event\)/);
  assert.match(first.stdout, /<SitecmsPreview preview=\{data\.sitecmsPreview\} \/>/);
  assert.match(first.stdout, /<SitecmsAnalytics disabled=\{!!data\.sitecmsPreview\} \/>/);
  assert.match(first.stdout, /editable\("home", "hero\.title"\)/);
  assert.match(first.stdout, /Layouten ändras inte automatiskt/);
  assert.match(first.stdout, /adapter-static/);
  assert.doesNotMatch(first.stdout, /Lägg till i src\/hooks/, "hooken skapades, inget att lägga till");
  assert.doesNotMatch(first.stdout, /Deklarera CMS_API_KEY/, "src/env skapades, inget att lägga till");
  assert.equal(existsSync(join(dir, "src/routes/+layout.svelte")), false);
  assert.equal(existsSync(join(dir, "src/routes/+layout.server.ts")), false);

  // Andra körningen: inget ändras.
  const files = [
    ".env.local",
    ".gitignore",
    "package.json",
    "sitecms.config.ts",
    "src/hooks.server.ts",
    "src/env.ts",
    "src/routes/api/sitecms/revalidate/+server.ts",
    "src/routes/api/sitecms/events/+server.ts",
    "src/routes/api/sitecms/preview/+server.ts",
  ];
  const before = snapshot(dir, files);
  const second = await run(dir, ["init"]);
  assert.equal(second.code, 0, second.stderr + second.stdout);
  assert.deepEqual(snapshot(dir, files), before);
  assert.match(second.stdout, /Hoppade över/);
  assert.match(second.stdout, /fanns redan/);
  assert.equal(read(dir, ".env.local").match(/CMS_API_KEY=/g).length, 1);
});

test("init: befintlig hooks.server rörs inte men exakt text skrivs ut; befintlig +server skrivs inte över", async () => {
  reset();
  const myHooks = 'export const handle = async ({ event, resolve }) => resolve(event);\n';
  const myEnv = 'import { defineEnvVars } from "@sveltejs/kit/env";\nexport const variables = defineEnvVars({ ANDRA: {} });\n';
  const customPreview = 'export const GET = () => new Response("egen");\n';
  const dir = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "src/hooks.server.ts": myHooks,
    "src/env.ts": myEnv,
    "src/routes/api/sitecms/preview/+server.ts": customPreview,
  });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(read(dir, "src/hooks.server.ts"), myHooks);
  assert.equal(read(dir, "src/routes/api/sitecms/preview/+server.ts"), customPreview);
  assert.match(res.stdout, /src\/hooks\.server\.ts \(fanns redan; ändras inte, se nedan\)/);
  assert.equal(read(dir, "src/env.ts"), myEnv, "befintlig src/env rörs inte");
  assert.match(res.stdout, /Lägg till i src\/hooks\.server\.ts/);
  assert.match(res.stdout, /import \* as env from "\$app\/env\/private";/);
  assert.match(res.stdout, /import \{ sequence \} from "@sveltejs\/kit\/hooks";/);
  assert.match(res.stdout, /configureSitecms\(\{ env \}\);/);
  assert.match(res.stdout, /export const handle = sequence\(sitecmsHandle, /);
  assert.match(res.stdout, /Deklarera CMS_API_KEY i src\/env\.ts/);
  assert.match(res.stdout, /src\/env\.ts \(fanns redan; ändras inte, se nedan\)/);
  assert.match(res.stdout, /src\/routes\/api\/sitecms\/preview\/\+server\.ts \(fanns redan\)/);
  assert.ok(existsSync(join(dir, "src/routes/api/sitecms/revalidate/+server.ts")));

  // Har hooken redan sitecmsHandle: ingen uppmaning.
  const dir2 = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "src/routes/+page.svelte": "<h1>Hej</h1>\n",
    "src/hooks.server.ts": 'import { sequence } from "@sveltejs/kit/hooks";\nimport { sitecmsHandle } from "sitecms-sveltekit/server";\nexport const handle = sequence(sitecmsHandle);\n',
    "src/env.ts": 'import { defineEnvVars } from "@sveltejs/kit/env";\nexport const variables = defineEnvVars({ CMS_API_KEY: {} });\n',
  });
  const res2 = await run(dir2, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res2.code, 0, res2.stderr + res2.stdout);
  assert.match(res2.stdout, /hooks\.server\.ts \(sitecmsHandle finns redan\)/);
  assert.match(res2.stdout, /src\/env\.ts \(CMS_API_KEY finns redan\)/);
  assert.doesNotMatch(res2.stdout, /Lägg till i src\/hooks/);
  assert.doesNotMatch(res2.stdout, /Deklarera CMS_API_KEY/);
});

test("init: SvelteKit 2 → $env/dynamic/private i hooken och ingen src/env", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify({ ...KIT_PKG, devDependencies: { "@sveltejs/kit": "^2.50.0", svelte: "^5.0.0" } }, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "src/routes/+page.svelte": "<h1>Hej</h1>\n",
  });
  const res = await run(dir, ["init", GOOD_KEY]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  const hooks = read(dir, "src/hooks.server.ts");
  assert.match(hooks, /^import \{ env \} from "\$env\/dynamic\/private";$/m);
  assert.match(hooks, /^configureSitecms\(\{ env \}\);$/m);
  assert.doesNotMatch(hooks, /\$app\/env/);
  assert.equal(existsSync(join(dir, "src/env.ts")), false);
  assert.equal(existsSync(join(dir, "src/env.js")), false);
});

test("init: JavaScript-projekt (ingen tsconfig) får +server.js och hooks.server.js", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "src/routes/+page.svelte": "<h1>Hej</h1>\n",
  });
  const res = await run(dir, ["init", GOOD_KEY]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.ok(existsSync(join(dir, "src/routes/api/sitecms/revalidate/+server.js")));
  assert.ok(existsSync(join(dir, "src/routes/api/sitecms/events/+server.js")));
  assert.ok(existsSync(join(dir, "src/routes/api/sitecms/preview/+server.js")));
  assert.ok(existsSync(join(dir, "src/hooks.server.js")));
  assert.ok(existsSync(join(dir, "src/env.js")));
  assert.doesNotMatch(read(dir, "src/env.js"), /: unknown/, "ingen TypeScript-syntax i JS-projekt");
  assert.ok(existsSync(join(dir, "sitecms.config.mjs")));
  assert.match(res.stdout, /src\/routes\/\+layout\.server\.js/);
});

test("init: inte SvelteKit → inga endpoints, instruktion om deploy hook", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify({ name: "astro-sajt", dependencies: { astro: "4.0.0", "sitecms-sveltekit": "^0.1.0" } }, null, 2),
  });
  const res = await run(dir, ["init", GOOD_KEY]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(existsSync(join(dir, "src")), false);
  assert.match(res.stdout, /deploy hook/);
  assert.doesNotMatch(res.stdout, /Live-förhandsgranskning/);
});

test("sync, check och doctor fungerar mot mock-servern", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "src/routes/+page.svelte": "<h1>Hej</h1>\n",
    ".env.local": `CMS_API_KEY=${GOOD_KEY}\n`,
    "sitecms.config.ts": [
      'import { defineConfig } from "sitecms-sveltekit";',
      "export default defineConfig({",
      '  pages: [{ slug: "start", title: "Start", blocks: [{ key: "hero.title", label: "Rubrik" }] }],',
      "});",
      "",
    ].join("\n"),
  });
  const sync = await run(dir, ["sync"]);
  assert.equal(sync.code, 0, sync.stderr + sync.stdout);
  const post = state.requests.find((r) => r.method === "POST");
  assert.deepEqual(post.body.pages.map((p) => p.slug), ["start"]);
  assert.equal(post.key, GOOD_KEY);

  const check = await run(dir, ["check"]);
  assert.equal(check.code, 0, check.stderr + check.stdout);
  assert.match(check.stdout, /Testsajt/);

  const doctor = await run(dir, ["doctor"]);
  assert.equal(doctor.code, 0, doctor.stderr + doctor.stdout);
  assert.match(doctor.stdout, /sitecms-sveltekit/);
  assert.match(doctor.stdout, /Testsajt/);

  const help = await run(dir, ["help"]);
  assert.match(help.stdout, /^sitecms-sveltekit — koppla en SvelteKit-sajt till sitecms/m);
  assert.match(help.stdout, /sitecms-sveltekit init \[nyckel\]/);
});

test("sync utan nyckel hoppas över med exit 0 (bryter aldrig bygget)", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(KIT_PKG, null, 2) + "\n",
    "sitecms.config.mjs": 'export default { pages: [{ slug: "a", title: "A" }] };\n',
  });
  const res = await run(dir, ["sync"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(state.requests.length, 0);
});
