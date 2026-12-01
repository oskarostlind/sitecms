// Integrationen: vilka rutter, middleware och skript som läggs till, den virtuella modulen och .env-inläsning.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import sitecms, { loadDotEnv } from "../dist/integration.js";

/** Kör hooken `astro:config:setup` med falska parametrar och samlar vad integrationen gör. */
function setup(options = {}, { command = "build", adapter, output, root } = {}) {
  const integration = sitecms(options);
  const out = { routes: [], scripts: [], middleware: [], configs: [], warnings: [] };
  integration.hooks["astro:config:setup"]({
    config: { adapter, output, root: pathToFileURL(`${root ?? tmpdir()}/`) },
    command,
    injectRoute: (r) => out.routes.push(r),
    injectScript: (stage, content) => out.scripts.push({ stage, content }),
    addMiddleware: (m) => out.middleware.push(m),
    updateConfig: (c) => out.configs.push(c),
    logger: { warn: (m) => out.warnings.push(m), info() {}, error() {} },
  });
  return out;
}
const nodeAdapter = { name: "@astrojs/node" };
const patterns = (out) => out.routes.map((r) => r.pattern).sort();

test("integrationens namn", () => {
  assert.equal(sitecms().name, "sitecms-astro");
});

test("med adapter: tre rutter, middleware och ett page-skript", () => {
  const out = setup({}, { adapter: nodeAdapter, output: "server" });
  assert.deepEqual(patterns(out), ["/api/sitecms/events", "/api/sitecms/preview", "/api/sitecms/revalidate"]);
  for (const r of out.routes) {
    assert.equal(r.prerender, false);
    assert.match(r.entrypoint, /^sitecms-astro\/routes\/(revalidate|events|preview)$/);
  }
  assert.deepEqual(out.middleware, [{ entrypoint: "sitecms-astro/routes/middleware", order: "pre" }]);
  assert.equal(out.scripts.length, 1);
  assert.equal(out.scripts[0].stage, "page");
  assert.match(out.scripts[0].content, /^import \{ boot \} from "sitecms-astro\/client"; boot\(/);
  const bootArgs = JSON.parse(out.scripts[0].content.match(/boot\((.*)\);$/)[1]);
  assert.deepEqual(bootArgs, { analytics: { endpoint: "/api/sitecms/events" }, preview: { exitPath: "/api/sitecms/preview" } });
  assert.deepEqual(out.warnings, []);
});

test("output: server räcker (adaptern kan komma via annan integration), static + adapter också", () => {
  assert.equal(setup({}, { output: "server" }).routes.length, 3);
  assert.equal(setup({}, { adapter: nodeAdapter, output: "static" }).routes.length, 3);
  assert.equal(setup({}, { adapter: nodeAdapter }).routes.length, 3);
});

test("rent statisk sajt utan adapter: inga rutter, ingen middleware, ingen injicering, tydlig varning", () => {
  const out = setup({}, { command: "build" });
  assert.deepEqual(out.routes, []);
  assert.deepEqual(out.middleware, []);
  assert.deepEqual(out.scripts, []);
  assert.equal(out.warnings.length, 1);
  assert.match(out.warnings[0], /rent statisk/);
  assert.match(out.warnings[0], /deploy hook/);
  assert.match(out.warnings[0], /on-demand-rendering/);
  // Den virtuella modulen och noExternal sätts ändå (inget annat i paketet beror på att rutterna finns).
  assert.equal(out.configs.length, 1);
});

test("astro dev kör alltid rutterna, även utan adapter", () => {
  const out = setup({}, { command: "dev" });
  assert.equal(out.routes.length, 3);
  assert.deepEqual(out.warnings, []);
});

test("alternativ: revalidate/events/preview/analytics/middleware av och på", () => {
  const noEvents = setup({ events: false }, { adapter: nodeAdapter });
  assert.deepEqual(patterns(noEvents), ["/api/sitecms/preview", "/api/sitecms/revalidate"]);
  const bootNoEvents = JSON.parse(noEvents.scripts[0].content.match(/boot\((.*)\);$/)[1]);
  assert.equal("analytics" in bootNoEvents, false, "ingen statistik utan events-route");

  const noAnalytics = setup({ analytics: false }, { adapter: nodeAdapter });
  assert.equal(noAnalytics.routes.length, 3);
  assert.equal("analytics" in JSON.parse(noAnalytics.scripts[0].content.match(/boot\((.*)\);$/)[1]), false);

  const onlyRevalidate = setup({ events: false, preview: false }, { adapter: nodeAdapter });
  assert.deepEqual(patterns(onlyRevalidate), ["/api/sitecms/revalidate"]);
  assert.deepEqual(onlyRevalidate.scripts, [], "inget skript när varken statistik eller förhandsgranskning finns");

  assert.deepEqual(setup({ middleware: false }, { adapter: nodeAdapter }).middleware, []);
  assert.deepEqual(patterns(setup({ revalidate: false }, { adapter: nodeAdapter })), ["/api/sitecms/events", "/api/sitecms/preview"]);
});

test("egna sökvägar saneras och skickas till klientskriptet", () => {
  const out = setup({ routes: { events: "/stat/pixel/", preview: "/cms/preview", revalidate: "//evil.se" } }, { adapter: nodeAdapter });
  assert.deepEqual(patterns(out), ["/api/sitecms/revalidate", "/cms/preview", "/stat/pixel"]);
  const args = JSON.parse(out.scripts[0].content.match(/boot\((.*)\);$/)[1]);
  assert.deepEqual(args, { analytics: { endpoint: "/stat/pixel" }, preview: { exitPath: "/cms/preview" } });
});

test("virtuell modul och Vite-inställningar", () => {
  const out = setup({ deployHookUrl: "https://hooks.example.test/x", panelOrigins: ["https://panel.test"] }, { adapter: nodeAdapter, output: "server" });
  const vite = out.configs[0].vite;
  assert.deepEqual(vite.ssr.noExternal, ["sitecms-astro"]);
  const plugin = vite.plugins[0];
  assert.equal(plugin.resolveId("virtual:sitecms-astro/config"), "\0virtual:sitecms-astro/config");
  assert.equal(plugin.resolveId("annan-modul"), null);
  const source = plugin.load("\0virtual:sitecms-astro/config");
  const config = JSON.parse(source.match(/^export default (.*);$/)[1]);
  assert.deepEqual(config, { staticOutput: false, previewPath: "/api/sitecms/preview", panelOrigins: ["https://panel.test"], deployHookUrl: "https://hooks.example.test/x" });
  assert.equal(plugin.load("annat-id"), null);

  const staticConfig = JSON.parse(setup({}, { adapter: nodeAdapter }).configs[0].vite.plugins[0].load("\0virtual:sitecms-astro/config").match(/^export default (.*);$/)[1]);
  assert.equal(staticConfig.staticOutput, true, "output utelämnad = static");
});

// --- .env -------------------------------------------------------------------

function project(files) {
  const dir = mkdtempSync(join(tmpdir(), "sitecms-astro-env-"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  return dir;
}

test("loadDotEnv: .env.local vinner över .env, läge-filer över båda, miljön vinner över allt", () => {
  const dir = project({
    ".env": "CMS_API_KEY=fran-env\nCMS_API_URL=https://a.test\nANNAT=1\nSITECMS_CACHE_SECONDS=10",
    ".env.local": 'CMS_API_KEY="fran-local"\n# CMS_API_URL=utkommenterad\nSITECMS_DEPLOY_HOOK_URL=https://hook.test/x # kommentar',
    ".env.production": "SITECMS_CACHE_SECONDS=60",
    ".env.development": "SITECMS_CACHE_SECONDS=1",
  });
  try {
    const env = { CMS_API_URL: "https://redan-satt.test" };
    const set = loadDotEnv(dir, "production", env);
    assert.deepEqual(env, {
      CMS_API_URL: "https://redan-satt.test",
      CMS_API_KEY: "fran-local",
      SITECMS_DEPLOY_HOOK_URL: "https://hook.test/x",
      SITECMS_CACHE_SECONDS: "60",
    });
    assert.deepEqual(set.sort(), ["CMS_API_KEY", "SITECMS_CACHE_SECONDS", "SITECMS_DEPLOY_HOOK_URL"]);
    assert.equal("ANNAT" in env, false, "bara sitecms-variabler läses in");

    const dev = {};
    loadDotEnv(dir, "development", dev);
    assert.equal(dev.SITECMS_CACHE_SECONDS, "1");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("loadDotEnv: tom variabel i miljön ersätts, saknade filer och tomma värden hoppas över", () => {
  const dir = project({ ".env.local": "CMS_API_KEY=ny\nCMS_API_URL=" });
  try {
    const env = { CMS_API_KEY: "  " };
    loadDotEnv(dir, "production", env);
    assert.equal(env.CMS_API_KEY, "ny");
    assert.equal("CMS_API_URL" in env, false);
    assert.deepEqual(loadDotEnv(join(dir, "finns-inte"), "production", {}), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("hooken läser .env och sätter process.env (utom när loadEnv: false)", () => {
  const dir = project({ ".env.local": "CMS_API_KEY=sk_fran_fil" });
  const before = process.env.CMS_API_KEY;
  delete process.env.CMS_API_KEY;
  try {
    setup({ loadEnv: false }, { adapter: nodeAdapter, root: dir });
    assert.equal(process.env.CMS_API_KEY, undefined);
    setup({}, { adapter: nodeAdapter, root: dir });
    assert.equal(process.env.CMS_API_KEY, "sk_fran_fil");
  } finally {
    if (before === undefined) delete process.env.CMS_API_KEY;
    else process.env.CMS_API_KEY = before;
    rmSync(dir, { recursive: true, force: true });
  }
});

test("klientskriptet: readPanelOrigin och boot utanför webbläsare", async () => {
  const { readPanelOrigin, boot } = await import("../dist/client.js");
  assert.equal(readPanelOrigin("a=1; sitecms_preview_panel=https%3A%2F%2Fsitecms.se; b=2"), "https://sitecms.se");
  assert.equal(readPanelOrigin("sitecms_preview_panel=http%3A%2F%2Flocalhost%3A3000"), "http://localhost:3000");
  for (const bad of ["", "a=1", "sitecms_preview_panel=", "sitecms_preview_panel=javascript%3Aalert(1)", "sitecms_preview_panel=https%3A%2F%2Fsitecms.se%2Fsokvag", "sitecms_preview_panel=%E0%A4%A", "sitecms_preview_panel=inte-en-url"]) {
    assert.equal(readPanelOrigin(bad), null, bad);
  }
  assert.equal(await boot({ analytics: true }), undefined, "ingen window → ingenting händer");
});
