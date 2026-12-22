#!/usr/bin/env node
/**
 * Provar startmallarna i templates/ som en ny användare: kopierar mallen till en tom katalog,
 * npm install (paketen från npm), init med nyckel, bygge och start mot en mock av sitecms API.
 *
 *   npm run test:templates                 alla tre, samtidigt
 *   npm run test:templates -- astro next   bara de angivna
 */
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { createServer as createNetServer } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const TEMPLATES = resolve(dirname(fileURLToPath(import.meta.url)), "../templates");
const KEY = "sk_mall_test";
const START = {
  next: (port) => ["node_modules/next/dist/bin/next", "start", "-p", port],
  astro: () => ["dist/server/entry.mjs"],
  sveltekit: (port) => ["node_modules/vite/bin/vite.js", "preview", "--host", "127.0.0.1", "--port", port],
};

const POST = { slug: "forsta", title: "Första inlägget", excerpt: "Kort om det.", coverImage: null, coverImageAlt: null, publishedAt: "2026-12-01T08:00:00.000Z" };
const schemas = [];
const content = {
  site: { name: "Mallsajt", domain: null },
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", type: "text", value: "Rubrik från panelen", alt: null, html: null },
        { key: "hero.image", type: "image", value: "https://img.example/a.jpg", alt: "En bild", html: null },
        { key: "intro.body", type: "richtext", value: "**Fet**", alt: null, html: "<p><strong>Fet</strong></p>" },
        { key: "footer.text", type: "text", value: "Sidfot från panelen", alt: null, html: null },
      ],
    },
  ],
  services: [],
  seo: [],
};

const mock = createServer((req, res) => {
  let raw = "";
  req.on("data", (chunk) => (raw += chunk));
  req.on("end", () => {
    const route = new URL(req.url, "http://mock").pathname.replace("/api/v1/site/", "");
    const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
    if (req.headers["x-api-key"] !== KEY) return send(401, { error: "Ogiltig API-nyckel." });
    if (route === "health") return send(200, { ok: true, site: { name: "Mallsajt", slug: "mall" }, pages: 0, lastSchemaSyncAt: null });
    if (route === "schema" && req.method === "POST") {
      schemas.push(JSON.parse(raw));
      return send(200, { ok: true, created: { pages: 1, blocks: 4 }, updated: { pages: 0, blocks: 0 }, warnings: [] });
    }
    if (route === "schema") return send(200, { pages: [], collections: [] });
    if (route === "content") return send(200, content);
    if (route === "posts") return send(200, { posts: [POST] });
    if (route === "posts/forsta") return send(200, { post: { ...POST, body: "Text", bodyHtml: "<p>Brödtext.</p>" } });
    return send(404, { error: "Hittades inte." });
  });
});

function listen(server) {
  return new Promise((ok, fail) => server.once("error", fail).listen(0, "127.0.0.1", () => ok(server.address().port)));
}

async function freePort() {
  const server = createNetServer();
  const port = await listen(server);
  await new Promise((ok) => server.close(ok));
  return String(port);
}

function run(cmd, args, options) {
  return new Promise((ok, fail) => {
    const child = spawn(cmd, args, { ...options, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    child.stdout.on("data", (d) => (log += d));
    child.stderr.on("data", (d) => (log += d));
    child.on("error", fail);
    child.on("close", (code) => (code === 0 ? ok(log) : fail(new Error(`${cmd} ${args.join(" ")} → ${code}\n${log.slice(-3000)}`))));
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function testTemplate(name, apiUrl) {
  const cwd = mkdtempSync(join(tmpdir(), `sitecms-mall-${name}-`));
  let app;
  try {
    cpSync(join(TEMPLATES, name), cwd, {
      recursive: true,
      filter: (src) => !["node_modules", ".next", ".astro", ".svelte-kit", "dist", "build", ".env.local"].includes(basename(src)),
    });
    const port = await freePort();
    const env = { ...process.env, CMS_API_URL: apiUrl, PORT: port, HOST: "127.0.0.1", NEXT_TELEMETRY_DISABLED: "1", ASTRO_TELEMETRY_DISABLED: "1" };
    delete env.CMS_API_KEY;
    const before = schemas.length;
    await run("npm", ["install", "--no-audit", "--no-fund"], { cwd, env });
    const configBefore = readFileSync(join(cwd, "sitecms.config.ts"), "utf8");
    await run("npx", [`sitecms-${name}`, "init", KEY], { cwd, env });
    assert(existsSync(join(cwd, ".env.local")), "init sparade ingen .env.local");
    assert(readFileSync(join(cwd, "sitecms.config.ts"), "utf8") === configBefore, "init ändrade sitecms.config.ts");
    await run("npm", ["run", "build"], { cwd, env });
    assert(schemas.length > before, "inget schema synkades");
    if (name === "sveltekit") await run("npm", ["run", "check"], { cwd, env });

    const key = { CMS_API_KEY: KEY }; // som hos ett webbhotell
    app = spawn(process.execPath, START[name](port), { cwd, env: { ...env, ...key }, stdio: ["ignore", "pipe", "pipe"] });
    let log = "";
    app.stdout.on("data", (d) => (log += d));
    app.stderr.on("data", (d) => (log += d));
    const base = `http://127.0.0.1:${port}`;
    let home;
    for (let i = 0; i < 60 && !home; i++) {
      assert(app.exitCode === null, `appen avslutades:\n${log}`);
      home = await fetch(base).catch(() => null);
      if (!home) await new Promise((ok) => setTimeout(ok, 250));
    }
    assert(home?.status === 200, `startsidan svarade ${home?.status}\n${log}`);
    const html = await home.text();
    for (const expected of ["Rubrik från panelen", "<strong>Fet</strong>", "https://img.example/a.jpg", "Första inlägget", "Sidfot från panelen"])
      assert(html.includes(expected), `startsidan saknar "${expected}"`);
    assert(!html.includes(KEY), "nyckeln syns i HTML");
    // Astro-paketet sätter CSP:n först när förhandsgranskningens cookie finns.
    if (name !== "astro") assert(/frame-ancestors/.test(home.headers.get("content-security-policy") ?? ""), "CSP frame-ancestors saknas");
    const post = await fetch(`${base}/inlagg/forsta`);
    assert(post.status === 200 && (await post.text()).includes("Brödtext."), "inlägget visas inte");
    assert((await fetch(`${base}/inlagg/finns-inte`)).status === 404, "okänt inlägg gav inte 404");
    const hook = await fetch(`${base}/api/sitecms/revalidate`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    assert(hook.status === 401, `osignerad webhook gav ${hook.status}`);
  } finally {
    app?.kill();
    rmSync(cwd, { recursive: true, force: true });
  }
}

const wanted = process.argv.slice(2);
const names = wanted.length ? wanted : Object.keys(START);
const apiUrl = `http://127.0.0.1:${await listen(mock)}`;
let failed = false;
await Promise.all(
  names.map(async (name) => {
    try {
      await testTemplate(name, apiUrl);
      console.log(`✔ ${name}`);
    } catch (error) {
      failed = true;
      console.log(`✖ ${name}\n${error.message}`);
    }
  }),
);
mock.close();
process.exitCode = failed ? 1 : 0;
