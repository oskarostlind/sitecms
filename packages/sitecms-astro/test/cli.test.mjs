// CLI-tester: rena hjälpare, samt dist/cli.js mot en lokal mock av sitecms (node:http).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  addIntegrationToAstroConfig,
  describeAstroConfig,
  guessPagesFromSources,
  hasSitecmsIntegration,
  humanizeSlug,
  readSourceFiles,
  renderGuessedConfig,
} from "../dist/cli-helpers.js";
import { astroDoctorLines } from "../dist/cli-doctor.js";

const PKG_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(PKG_DIR, "dist", "cli.js");
const GOOD_KEY = "sk_test_godkand";

// ---------------------------------------------------------------------------
// Rena hjälpare
// ---------------------------------------------------------------------------

const IMPORT = 'import sitecms from "sitecms-astro/integration";';

test("astro.config: tom integrations-lista, utan integrations, inline och flerradig lista", () => {
  const empty = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\n\nexport default defineConfig({\n  integrations: [],\n});\n');
  assert.equal(empty.result, "added");
  assert.equal(empty.text, `import { defineConfig } from "astro/config";\n${IMPORT}\n\nexport default defineConfig({\n  integrations: [sitecms()],\n});\n`);

  const none = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nimport node from "@astrojs/node";\n\nexport default defineConfig({\n  output: "server",\n  adapter: node({ mode: "standalone" }),\n});\n');
  assert.equal(none.result, "added");
  assert.equal(none.text, `import { defineConfig } from "astro/config";\nimport node from "@astrojs/node";\n${IMPORT}\n\nexport default defineConfig({\n  integrations: [sitecms()],\n  output: "server",\n  adapter: node({ mode: "standalone" }),\n});\n`);

  // Astros minimal-mall (npm create astro -- --template minimal): tomt objekt.
  const minimal = addIntegrationToAstroConfig("// @ts-check\nimport { defineConfig } from 'astro/config';\n\n// https://astro.build/config\nexport default defineConfig({});\n");
  assert.equal(minimal.result, "added");
  assert.equal(
    minimal.text,
    "// @ts-check\nimport { defineConfig } from 'astro/config';\nimport sitecms from 'sitecms-astro/integration';\n\n// https://astro.build/config\nexport default defineConfig({\n  integrations: [sitecms()],\n});\n",
  );
  const spaced = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nexport default defineConfig({ });\n');
  assert.equal(spaced.text, `import { defineConfig } from "astro/config";\n${IMPORT}\nexport default defineConfig({\n  integrations: [sitecms()],\n});\n`);

  const inline = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nimport mdx from "@astrojs/mdx";\nexport default defineConfig({ integrations: [mdx()] });\n');
  assert.equal(inline.result, "added");
  assert.match(inline.text, /integrations: \[sitecms\(\), mdx\(\)\]/);

  const multi = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nimport mdx from "@astrojs/mdx";\nimport react from "@astrojs/react";\n\nexport default defineConfig({\n\tintegrations: [\n\t\tmdx(),\n\t\treact(),\n\t],\n});\n');
  assert.equal(multi.result, "added");
  assert.match(multi.text, /integrations: \[\n\t\tsitecms\(\),\n\t\tmdx\(\),\n\t\treact\(\),\n\t\],/);
  assert.match(multi.text, /import react from "@astrojs\/react";\nimport sitecms from "sitecms-astro\/integration";\n/);
});

test("astro.config: enkla citattecken utan semikolon, CRLF och flerradiga importer bevaras", () => {
  const single = addIntegrationToAstroConfig("import { defineConfig } from 'astro/config'\nexport default defineConfig({})\n");
  assert.equal(single.result, "added");
  assert.match(single.text, /^import \{ defineConfig \} from 'astro\/config'\nimport sitecms from 'sitecms-astro\/integration'\n/);
  assert.match(single.text, /defineConfig\(\{\n {2}integrations: \[sitecms\(\)\],\n\}\)\n$/);

  const crlf = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\r\n\r\nexport default defineConfig({\r\n  site: "https://kund.se",\r\n});\r\n');
  assert.equal(crlf.result, "added");
  assert.ok(!/[^\r]\n/.test(crlf.text), "alla radslut är fortfarande CRLF");
  assert.match(crlf.text, /integrations: \[sitecms\(\)\],\r\n {2}site:/);

  const multiImport = addIntegrationToAstroConfig('import {\n  defineConfig,\n  passthroughImageService,\n} from "astro/config";\n\nexport default defineConfig({\n  integrations: [],\n});\n');
  assert.equal(multiImport.result, "added");
  assert.match(multiImport.text, /\} from "astro\/config";\nimport sitecms from "sitecms-astro\/integration";\n\nexport default/);
});

test("astro.config: redan installerad → already; oklara former → manual med orsak", () => {
  assert.deepEqual(addIntegrationToAstroConfig('import sitecms from "sitecms-astro/integration";\nexport default { integrations: [sitecms()] };'), { result: "already" });
  assert.equal(hasSitecmsIntegration('import { sitecms } from "sitecms-astro/integration"; x([sitecms({ events: false })])'), true);
  assert.equal(hasSitecmsIntegration("// sitecms() behövs inte"), false);

  const variable = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nconst list = [];\nexport default defineConfig({ integrations: list });\n');
  assert.equal(variable.result, "manual");
  assert.match(variable.reason, /inte en lista/);
  const twice = addIntegrationToAstroConfig('import { defineConfig } from "astro/config";\nconst a = { integrations: [] };\nexport default defineConfig({ integrations: [] });\n');
  assert.equal(twice.result, "manual");
  assert.match(twice.reason, /flera/);
  const noDefine = addIntegrationToAstroConfig('import config from "./base.mjs";\nexport default config;\n');
  assert.equal(noDefine.result, "manual");
  assert.match(noDefine.reason, /defineConfig/);
  assert.equal(addIntegrationToAstroConfig("module.exports = {};").result, "manual");
});

test("describeAstroConfig: adapter och output ur texten", () => {
  assert.deepEqual(describeAstroConfig('export default defineConfig({ output: "server", adapter: node({ mode: "standalone" }) })'), { adapter: "node", output: "server" });
  assert.deepEqual(describeAstroConfig("export default defineConfig({ output: 'static', adapter: vercel() })"), { adapter: "vercel", output: "static" });
  assert.deepEqual(describeAstroConfig("export default defineConfig({})"), { adapter: null, output: "unknown" });
});

test("guessPagesFromSources: sidor och fält ur text(), image(), block(), seo() och editable()", () => {
  const pages = guessPagesFromSources([
    {
      path: "src/pages/index.astro",
      text: `---
import { getContent, text, image, block, seo, editable } from "sitecms-astro";
const content = await getContent();
const hero = image(content, "home", "hero.image");
const intro = block(content, 'home', 'intro.body').html;
const meta = seo(content, "home");
---
<h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
<p>{text(c, "home", "tagline")}</p>
`,
    },
    {
      path: "src/pages/om-oss.astro",
      text: `---
const c = await getContent();
// text(c, "kommenterad", "ska.inte.med")
/* image(c, "kommenterad", "heller.inte") */
---
<h1>{text(c, "om-oss", "title")}</h1>
<div {...editable("om-oss", "body")} set:html={block(c, "om-oss", "body").html} />
<img src={image(c, "om-oss", "foto")?.src} />
{text(c, page, key)}
{text(c, "variabel" + x, "nyckel")}
`,
    },
  ]);
  assert.deepEqual(pages, [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.image", type: "image" },
        { key: "intro.body", type: "richtext" },
        { key: "hero.title", type: "text" },
        { key: "tagline", type: "text" },
      ],
    },
    {
      slug: "om-oss",
      title: "Om oss",
      blocks: [
        { key: "title", type: "text" },
        { key: "body", type: "richtext" },
        { key: "foto", type: "image" },
      ],
    },
  ]);
  assert.deepEqual(guessPagesFromSources([{ path: "a.astro", text: "<h1>Inget här</h1>" }]), []);
  assert.deepEqual(guessPagesFromSources([{ path: "a.astro", text: 'const m = seo(content, "kontakt");' }]), [{ slug: "kontakt", title: "Kontakt", blocks: [] }]);
  assert.equal(humanizeSlug("om-oss"), "Om oss");
  assert.equal(humanizeSlug("home"), "Startsida");
});

test("renderGuessedConfig: giltig config med defineConfig från sitecms-astro", () => {
  const text = renderGuessedConfig([{ slug: "home", title: "Startsida", blocks: [{ key: "hero.title", type: "text" }, { key: "hero.image", type: "image" }] }]);
  assert.match(text, /^import \{ defineConfig \} from "sitecms-astro";/);
  assert.match(text, /\{ key: "hero\.title" \},/);
  assert.match(text, /\{ key: "hero\.image", type: "image" \},/);
  assert.match(text, /sitecms-astro sync/);
});

test("readSourceFiles: läser src/, hoppar över node_modules och andra filtyper", () => {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-astro-src-"));
  try {
    mkdirSync(join(dir, "src/pages"), { recursive: true });
    mkdirSync(join(dir, "src/node_modules/x"), { recursive: true });
    writeFileSync(join(dir, "src/pages/index.astro"), "a");
    writeFileSync(join(dir, "src/pages/b.ts"), "b");
    writeFileSync(join(dir, "src/pages/c.css"), "c");
    writeFileSync(join(dir, "src/node_modules/x/d.js"), "d");
    assert.deepEqual(readSourceFiles(dir).map((f) => f.path), ["src/pages/b.ts", "src/pages/index.astro"]);
    assert.deepEqual(readSourceFiles(join(dir, "finns-inte")), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("doctor-kontroller: integration, adapter, output och deploy hook", () => {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-astro-doctor-"));
  const write = (name, text) => writeFileSync(join(dir, name), text);
  const levels = (lines) => lines.map((l) => `${l.level}:${l.text.split(" ")[0]}`);
  try {
    write("package.json", JSON.stringify({ dependencies: { astro: "^7.0.0" } }));
    assert.equal(astroDoctorLines(dir, {}).find((l) => /astro.config/.test(l.text)).level, "warn", "ingen astro.config");

    write("astro.config.mjs", 'import { defineConfig } from "astro/config";\nexport default defineConfig({});');
    let lines = astroDoctorLines(dir, {});
    assert.ok(lines.some((l) => l.level === "warn" && /sitecms\(\) saknas/.test(l.text)));
    assert.ok(lines.some((l) => l.level === "info" && /rent statisk/.test(l.text)));

    write(
      "astro.config.mjs",
      'import node from "@astrojs/node";\nimport sitecms from "sitecms-astro/integration";\nexport default defineConfig({ adapter: node({ mode: "standalone" }), integrations: [sitecms()] });',
    );
    lines = astroDoctorLines(dir, {});
    assert.ok(lines.some((l) => l.level === "ok" && /sitecms\(\) finns/.test(l.text)));
    assert.ok(lines.some((l) => l.level === "ok" && /Adapter: node\(\)/.test(l.text)));
    assert.ok(lines.some((l) => l.level === "warn" && /SITECMS_DEPLOY_HOOK_URL saknas/.test(l.text)), "static + adapter utan hook varnas");
    assert.ok(lines.some((l) => l.level === "info" && /allowedDomains/.test(l.text)));

    lines = astroDoctorLines(dir, { SITECMS_DEPLOY_HOOK_URL: "https://hooks.example.test/x" });
    assert.ok(lines.some((l) => l.level === "ok" && /DEPLOY_HOOK_URL är satt/.test(l.text)));
    write(".env.local", "SITECMS_DEPLOY_HOOK_URL=https://hooks.example.test/y\n");
    assert.ok(astroDoctorLines(dir, {}).some((l) => l.level === "ok" && /DEPLOY_HOOK_URL är satt/.test(l.text)), "läses ur .env.local");

    write(
      "astro.config.mjs",
      'import sitecms from "sitecms-astro/integration";\nexport default defineConfig({ output: "server", adapter: node(), integrations: [sitecms()], security: { allowedDomains: [] } });',
    );
    lines = astroDoctorLines(dir, {});
    assert.ok(!lines.some((l) => /DEPLOY_HOOK/.test(l.text) && l.level === "warn"), "output: server behöver ingen hook");
    assert.ok(!lines.some((l) => /allowedDomains/.test(l.text)));
    assert.ok(levels(lines).length > 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// ---------------------------------------------------------------------------
// CLI mot mock-server
// ---------------------------------------------------------------------------

const state = { schemaPages: [], schemaCollections: [], revalidateUrl: null, requests: [], webhook: { configured: false, lastStatus: null, lastAt: null, lastError: null } };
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
        return send(200, { ok: true, site: { name: "Testsajt", slug: "testsajt" }, pages: state.schemaPages.length, lastSchemaSyncAt: null, revalidateUrl: state.revalidateUrl, webhook: state.webhook });
      }
      if (req.method === "GET") return send(200, { version: 1, pages: state.schemaPages, lastSchemaSyncAt: null, collections: state.schemaCollections });
      return send(200, { ok: true, created: { pages: body.pages.length, blocks: 2 }, updated: { pages: 0, blocks: 0 }, orphans: [], revalidateUrl: null });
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
  state.schemaCollections = [];
  state.revalidateUrl = null;
  state.webhook = { configured: false, lastStatus: null, lastAt: null, lastError: null };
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

/** Ett tillfälligt Astro-projekt. sitecms-astro länkas in så att configen kan importera paketet. */
function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-astro-cli-"));
  tempDirs.push(dir);
  for (const [name, content] of Object.entries(files)) {
    const path = join(dir, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  mkdirSync(join(dir, "node_modules"), { recursive: true });
  symlinkSync(PKG_DIR, join(dir, "node_modules", "sitecms-astro"), "dir");
  return dir;
}

const read = (dir, name) => readFileSync(join(dir, name), "utf8");
const snapshot = (dir, names) => Object.fromEntries(names.map((n) => [n, existsSync(join(dir, n)) ? read(dir, n) : null]));

const ASTRO_CONFIG = 'import { defineConfig } from "astro/config";\nimport node from "@astrojs/node";\n\nexport default defineConfig({\n  output: "server",\n  adapter: node({ mode: "standalone" }),\n});\n';
const INDEX_ASTRO = `---
import { getContent, text, image, editable } from "sitecms-astro";
const content = await getContent({ request: Astro });
---
<h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
<img src={image(content, "home", "hero.image")?.src} alt="" />
<p>{text(content, "home", "intro")}</p>
`;
const PKG_JSON = { name: "kund", private: true, scripts: { dev: "astro dev", build: "astro build" }, dependencies: { astro: "^7.4.0", "@astrojs/node": "^11.0.0", "sitecms-astro": "^0.1.0" } };

test("init: integrationen i astro.config, config gissad ur koden, prebuild och sync — och idempotent", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(PKG_JSON, null, 2) + "\n",
    "tsconfig.json": "{}\n",
    "astro.config.mjs": ASTRO_CONFIG,
    "src/pages/index.astro": INDEX_ASTRO,
    ".gitignore": "node_modules\n",
  });

  const first = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(first.code, 0, first.stderr + first.stdout);

  assert.equal(read(dir, ".env.local"), `CMS_API_KEY=${GOOD_KEY}\nCMS_API_URL=${baseUrl}\n`);
  assert.equal(read(dir, ".gitignore"), "node_modules\n.env.local\n");

  const astroConfig = read(dir, "astro.config.mjs");
  assert.match(astroConfig, /^import node from "@astrojs\/node";\nimport sitecms from "sitecms-astro\/integration";$/m);
  assert.match(astroConfig, /^ {2}integrations: \[sitecms\(\)\],$/m);
  assert.match(astroConfig, /output: "server"/, "övrigt orört");
  // Inga route-filer i projektet: integrationen injicerar dem.
  assert.equal(existsSync(join(dir, "src/pages/api")), false);

  const config = read(dir, "sitecms.config.ts");
  assert.match(config, /import \{ defineConfig \} from "sitecms-astro";/);
  assert.match(config, /slug: "home"/);
  assert.match(config, /\{ key: "hero\.title" \}/);
  assert.match(config, /\{ key: "hero\.image", type: "image" \}/);
  assert.match(config, /\{ key: "intro" \}/);
  assert.match(first.stdout, /gissade ur koden — granska den/);

  const pkg = JSON.parse(read(dir, "package.json"));
  assert.equal(pkg.scripts.prebuild, "sitecms-astro sync");
  assert.deepEqual(Object.keys(pkg.scripts), ["dev", "prebuild", "build"]);

  // Synken kördes med nyckel-routen och de gissade sidorna.
  const posts = state.requests.filter((r) => r.method === "POST");
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, "/api/v1/site/schema");
  assert.equal(posts[0].key, GOOD_KEY);
  assert.deepEqual(posts[0].body.pages[0].blocks.map((b) => [b.key, b.type ?? "text"]), [["hero.title", "text"], ["hero.image", "image"], ["intro", "text"]]);

  assert.match(first.stdout, /Hämta innehåll/);
  assert.match(first.stdout, /getContent\(\{ request: Astro \}\)/);
  assert.match(first.stdout, /\/api\/sitecms\/preview, \/events och \/revalidate läggs till av integrationen/);
  assert.match(first.stdout, /Lägg CMS_API_KEY=… och CMS_API_URL=http:\/\/127\.0\.0\.1:\d+ som miljövariabler hos ditt webbhotell/);
  assert.doesNotMatch(first.stdout, /output är inte "server"/, "output: server behöver ingen deploy hook");

  // Andra körningen: inget ändras.
  const files = [".env.local", ".gitignore", "package.json", "astro.config.mjs", "sitecms.config.ts"];
  const before = snapshot(dir, files);
  const second = await run(dir, ["init", "--no-install"]);
  assert.equal(second.code, 0, second.stderr + second.stdout);
  assert.deepEqual(snapshot(dir, files), before);
  assert.match(second.stdout, /sitecms\(\) finns redan/);
  assert.match(second.stdout, /sitecms\.config\.ts \(fanns redan\)/);
});

test("init: strukturen som redan finns i sitecms vinner över gissningen ur koden", async () => {
  reset();
  state.schemaPages = [{ slug: "om-oss", title: "Om oss", description: null, blocks: [{ key: "intro", type: "text", label: "Ingress", help: null }] }];
  const dir = project({
    "package.json": JSON.stringify(PKG_JSON) + "\n",
    "astro.config.mjs": ASTRO_CONFIG,
    "src/pages/index.astro": INDEX_ASTRO,
  });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  const config = read(dir, "sitecms.config.mjs");
  assert.match(config, /slug: "om-oss"/);
  assert.doesNotMatch(config, /hero\.title/);
  assert.match(config, /från strukturen som redan finns i sitecms/);
});

test("init: bara samlingar i sitecms räcker — configen byggs från sitecms (med samlingarna), inte ur koden", async () => {
  reset();
  state.schemaCollections = [
    { key: "faq", label: "FAQ", singular: "FAQ", description: null, titleField: "fraga", slug: false, sortable: false, entryCount: 0, fields: [{ key: "fraga", type: "text", label: "Fråga", help: null, required: true }] },
  ];
  const dir = project({
    "package.json": JSON.stringify(PKG_JSON) + "\n",
    "astro.config.mjs": ASTRO_CONFIG,
    "src/pages/index.astro": INDEX_ASTRO,
  });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  const config = read(dir, "sitecms.config.mjs");
  assert.match(config, /från strukturen som redan finns i sitecms/);
  assert.match(config, /key: "faq"/);
  assert.match(config, /\{ key: "fraga", label: "Fråga", required: true \}/);
  assert.doesNotMatch(config, /hero\.title/);
});

test("init: inget att gissa ur koden → exempelconfig som i den generiska init", async () => {
  reset();
  const dir = project({ "package.json": JSON.stringify(PKG_JSON) + "\n", "astro.config.mjs": ASTRO_CONFIG, "src/pages/index.astro": "<h1>Statiskt</h1>\n" });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.match(read(dir, "sitecms.config.mjs"), /Exempel skapat av `sitecms-astro init`/);
});

test("init: astro.config som inte går att ändra → exakt instruktion, filen orörd", async () => {
  reset();
  const original = 'import config from "./base.mjs";\nexport default config;\n';
  const dir = project({ "package.json": JSON.stringify(PKG_JSON) + "\n", "astro.config.mjs": original });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.equal(read(dir, "astro.config.mjs"), original);
  assert.match(res.stdout, /Kunde inte ändra astro\.config\.mjs automatiskt \(ingen `defineConfig/);
  assert.match(res.stdout, /import sitecms from "sitecms-astro\/integration";/);
  assert.match(res.stdout, /integrations: \[sitecms\(\)\],/);
});

test("init: ingen astro.config → instruktion; ingen adapter → varning om statisk sajt och deploy hook", async () => {
  reset();
  const dir = project({ "package.json": JSON.stringify(PKG_JSON) + "\n" });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /Hittar ingen astro\.config/);
  assert.match(res.stdout, /Ingen adapter hittades — sajten är statisk/);
  assert.match(res.stdout, /deploy hook/);
  assert.match(res.stdout, /npx astro add node/);
});

test("init: statisk output med adapter → tips om SITECMS_DEPLOY_HOOK_URL", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(PKG_JSON) + "\n",
    "astro.config.mjs": 'import { defineConfig } from "astro/config";\nimport vercel from "@astrojs/vercel";\nexport default defineConfig({ adapter: vercel() });\n',
  });
  const res = await run(dir, ["init", GOOD_KEY, "--no-install"]);
  assert.equal(res.code, 0, res.stderr + res.stdout);
  assert.match(res.stdout, /output är inte "server"/);
  assert.match(res.stdout, /SITECMS_DEPLOY_HOOK_URL/);
});

test("init: fel nyckel → 401-fel, inget skrivs", async () => {
  reset();
  const dir = project({ "package.json": JSON.stringify(PKG_JSON) + "\n", "astro.config.mjs": ASTRO_CONFIG, "src/pages/index.astro": INDEX_ASTRO });
  const files = [".env.local", "astro.config.mjs", "sitecms.config.ts", "package.json"];
  const before = snapshot(dir, files);
  const res = await run(dir, ["init", "fel-nyckel", "--no-install"]);
  assert.equal(res.code, 1);
  assert.match(res.stderr, /godkändes inte/);
  assert.deepEqual(snapshot(dir, files), before);
});

test("sync: skickar sitecms.config.ts (importerar defineConfig från sitecms-astro)", async () => {
  reset();
  const dir = project({
    "package.json": JSON.stringify(PKG_JSON) + "\n",
    "sitecms.config.ts": 'import { defineConfig } from "sitecms-astro";\nexport default defineConfig({ pages: [{ slug: "start", title: "Start", blocks: [{ key: "rubrik" }] }] });\n',
  });
  const res = await run(dir, ["sync"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(res.code, 0, res.stderr + res.stdout);
  const post = state.requests.find((r) => r.method === "POST");
  assert.equal(post.url, "/api/v1/site/schema");
  assert.equal(post.body.pages[0].slug, "start");
});

test("doctor: Astro-kontroller före motorns genomgång", async () => {
  reset();
  state.revalidateUrl = "https://kund.se/api/sitecms/revalidate";
  const dir = project({
    "package.json": JSON.stringify({ ...PKG_JSON, scripts: { prebuild: "sitecms-astro sync" } }) + "\n",
    "astro.config.mjs": 'import sitecms from "sitecms-astro/integration";\n' + ASTRO_CONFIG.replace("adapter:", "integrations: [sitecms()],\n  adapter:"),
    "sitecms.config.mjs": 'export default { pages: [{ slug: "home", title: "Start", blocks: [{ key: "a" }] }] };\n',
  });
  const res = await run(dir, ["doctor"], { CMS_API_KEY: GOOD_KEY });
  assert.equal(res.code, 0, res.stderr + res.stdout);
  const astroAt = res.stdout.indexOf("Astro\n");
  const engineAt = res.stdout.indexOf("sitecms-astro doctor");
  assert.ok(astroAt >= 0 && astroAt < engineAt, "Astro-blocket kommer först");
  assert.match(res.stdout, /✔ astro \^7\.4\.0 i package\.json/);
  assert.match(res.stdout, /✔ astro\.config\.mjs: sitecms\(\) finns i integrations/);
  assert.match(res.stdout, /✔ Adapter: node\(\)/);
  assert.match(res.stdout, /Ansluten till "Testsajt"/);
});

test("doctor --help och help skriver hjälptexten utan Astro-blocket", async () => {
  const dir = project({ "package.json": JSON.stringify(PKG_JSON) + "\n" });
  const res = await run(dir, ["doctor", "--help"]);
  assert.equal(res.code, 0);
  assert.match(res.stdout, /sitecms-astro — koppla en Astro-sajt till sitecms/);
  assert.match(res.stdout, /sitecms-astro init \[nyckel\]/);
  assert.match(res.stdout, /\/api\/sitecms\/revalidate, \/events,/);
  assert.doesNotMatch(res.stdout, /^Astro$/m);
});
