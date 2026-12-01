#!/usr/bin/env node
/**
 * e2e-harnessen (docs/RELEASE-1.0.md, Fas 0) — `npm run e2e`.
 *
 *   npm run e2e                       alla scenarier
 *   npm run e2e -- --only blocks      bara scenarier vars namn innehåller "blocks" (flera: --only a,b)
 *   npm run e2e -- --keep             lämna databas, panel och kundsajt igång efter körningen (Ctrl+C städar)
 *   npm run e2e -- --attach           kör scenarier mot en miljö som lämnats igång med --keep (i en annan terminal)
 *   npm run e2e -- --skip-build       återanvänd befintliga .next-byggen (snabbare vid felsökning)
 *   npm run e2e -- --list             lista scenarier
 *
 * Allt görs från noll i en ren container: lokal Postgres (embedded-postgres), bas-
 * schema + migrationer, seed, `next build` + `next start` av panelen, bygge och
 * start av kundsajt-fixturen, och sedan scenarierna under e2e/scenarios/.
 * Exit-kod 0 bara om allt gick igenom.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  ARTIFACT_DIR,
  E2E_DIR,
  FIXTURES_FILE,
  FIXTURE_DIR,
  LOG_DIR,
  OUTBOX_DIR,
  PANEL_HOST,
  ROOT,
  RUN_DIR,
  SITE_HOST,
  cleanEnv,
  freePort,
  randomSecret,
} from "./lib/env.mjs";
import { killAll, run, sleep, start, tailLog, waitForHttp } from "./lib/proc.mjs";
import { startPostgres, withClient } from "./lib/postgres.mjs";
import { ensurePackageBuilt, linkPackageIntoFixture } from "./lib/fixture.mjs";
import { browserDescription, closeBrowser } from "./lib/browser.mjs";
import { T, bold, createContext, dim, fmt, green, red } from "./lib/test.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const only = argv
  .flatMap((a, i) => (a === "--only" ? [argv[i + 1]] : a.startsWith("--only=") ? [a.slice(7)] : []))
  .flatMap((v) => String(v ?? "").split(","))
  .map((v) => v.trim())
  .filter(Boolean);
const KEEP = flag("keep");
const SKIP_BUILD = flag("skip-build");
const ATTACH = flag("attach");
const ENV_FILE = join(RUN_DIR, "env.json");

const NODE_BIN = process.execPath;
const nodeModules = (...p) => join(ROOT, "node_modules", ...p);
const NEXT_BIN = nodeModules("next", "dist", "bin", "next");
const TSX_BIN = nodeModules("tsx", "dist", "cli.mjs");
const DRIZZLE_KIT_BIN = nodeModules("drizzle-kit", "bin.cjs");

const phases = [];
const started = performance.now();
let cleanedUp = false;
const resources = { postgres: null, panel: null, site: null };

async function phase(name, fn) {
  const t0 = performance.now();
  process.stdout.write(`${dim("•")} ${name} … `);
  try {
    const detail = await fn();
    const ms = performance.now() - t0;
    phases.push({ name, ms, ok: true });
    console.log(`${green("ok")} ${dim(`(${fmt(ms)}${detail ? `, ${detail}` : ""})`)}`);
    return detail;
  } catch (err) {
    phases.push({ name, ms: performance.now() - t0, ok: false });
    console.log(red("misslyckades"));
    throw err;
  }
}

async function cleanup() {
  if (cleanedUp) return;
  cleanedUp = true;
  await closeBrowser().catch(() => {});
  await resources.site?.stop().catch(() => {});
  await resources.panel?.stop().catch(() => {});
  await resources.postgres?.stop().catch(() => {});
  killAll();
}

// Signalhanteraren är synkron med flit: embedded-postgres har egna SIGINT-hanterare som anropar
// process.exit, så asynkron städning skulle avbrytas halvvägs.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.prependListener(signal, () => {
    console.log(`\n${signal} — städar …`);
    cleanedUp = true;
    killAll();
    resources.postgres?.stopSync();
    if (!ATTACH) rmSync(RUN_DIR, { recursive: true, force: true });
    process.exit(130);
  });
}

async function discoverScenarios() {
  const files = readdirSync(join(E2E_DIR, "scenarios")).filter((f) => f.endsWith(".mjs")).sort();
  const scenarios = [];
  for (const file of files) {
    const mod = await import(pathToFileURL(join(E2E_DIR, "scenarios", file)).href);
    scenarios.push({ file, name: mod.name, description: mod.description ?? "", run: mod.run });
  }
  return scenarios;
}

async function applyBaseSchema(env, dbUrl) {
  // drizzle-manual/0001+ förutsätter att bastabellerna finns (grundschemat skapades en gång med
  // `drizzle-kit push`). Reproducerbart: SQL exporteras ur lib/db/schema.ts (drizzle-kit export,
  // ingen databasanslutning) och körs först; migrationerna läggs sedan ovanpå (IF NOT EXISTS gör
  // överlappet harmlöst).
  const { out } = await run(NODE_BIN, [DRIZZLE_KIT_BIN, "export", "--sql"], {
    cwd: ROOT,
    env: { ...env, DATABASE_URL_UNPOOLED: dbUrl },
    name: "base-schema-export",
  });
  const start = out.indexOf("CREATE TABLE");
  if (start < 0) throw new Error("drizzle-kit export gav ingen SQL");
  const sql = out.slice(start);
  // En enda flersatsfråga (enkla frågeprotokollet) — körs i en transaktion.
  await withClient(dbUrl, (client) => client.query(`BEGIN;\n${sql}\nCOMMIT;`));
  return `${(sql.match(/^CREATE TABLE /gm) ?? []).length} tabeller`;
}

async function migrate(env, dbUrl, label) {
  const { out } = await run(NODE_BIN, [TSX_BIN, "scripts/migrate.ts"], { cwd: ROOT, env, name: `migrate-${label}` });
  const m = out.match(/klart — (\d+) fil\(er\), (\d+) nya/);
  return m ? `${m[2]} av ${m[1]} migrationer` : "klart";
}

async function runScenarios(scenarios, ctx, startedAt) {
  console.log(`\n${bold("Scenarier")}`);
  const results = [];
  for (const scenario of scenarios) {
    console.log(`\n${bold(`▶ ${scenario.name}`)}${scenario.description ? dim(` — ${scenario.description}`) : ""}`);
    const t = new T(scenario.name, ctx);
    const t0 = performance.now();
    try {
      await scenario.run(t);
    } catch (err) {
      t.steps.push({ name: "(scenariot kraschade)", ok: false, ms: 0, error: err });
      console.log(`  ${red("✗")} scenariot kraschade: ${err?.stack ?? err}`);
    } finally {
      await t.cleanup();
    }
    results.push({ name: scenario.name, steps: t.steps, ms: performance.now() - t0 });
  }

  const failedSteps = results.flatMap((r) => r.steps.filter((s) => !s.ok).map((s) => `${r.name}: ${s.name}`));
  const totalSteps = results.reduce((n, r) => n + r.steps.length, 0);
  const total = performance.now() - startedAt;
  console.log(`\n${bold("Sammanfattning")}`);
  const width = Math.max(...results.map((r) => r.name.length));
  for (const r of results) {
    const failed = r.steps.filter((s) => !s.ok).length;
    const mark = failed === 0 && r.steps.length > 0 ? green("PASS") : red("FAIL");
    console.log(`  ${mark}  ${r.name.padEnd(width)}  ${String(r.steps.length - failed).padStart(2)}/${String(r.steps.length).padEnd(2)} steg  ${dim(fmt(r.ms))}`);
  }
  const setup = phases.reduce((n, p) => n + p.ms, 0);
  console.log(
    dim(
      `  uppstart ${fmt(setup)} · scenarier ${fmt(results.reduce((n, r) => n + r.ms, 0))} · totalt ${fmt(total)}${browserDescription() ? ` · webbläsare ${browserDescription()}` : ""}`,
    ),
  );
  const ok = failedSteps.length === 0 && totalSteps > 0;
  if (ok) console.log(`\n${green(bold(`E2E OK — ${totalSteps} steg i ${results.length} scenario(n)`))}`);
  else {
    console.log(`\n${red(bold(`E2E MISSLYCKADES — ${failedSteps.length} av ${totalSteps} steg`))}`);
    for (const f of failedSteps) console.log(red(`  ✗ ${f}`));
    console.log(dim(`  Loggar och skärmdumpar: ${RUN_DIR}`));
    for (const [name, proc] of [["panel", resources.panel], ["site", resources.site]]) {
      if (proc) console.log(dim(`\n--- ${name}.log (sista raderna) ---\n${tailLog(proc.logPath, 12)}`));
    }
  }
  return ok ? 0 : 1;
}

async function main() {
  if (flag("list")) {
    for (const s of await discoverScenarios()) console.log(`${s.name.padEnd(14)} ${s.description}`);
    return 0;
  }

  const nodeMajor = Number(process.versions.node.split(".")[0]);
  if (nodeMajor < 20) throw new Error(`Node 20 eller senare krävs (kör ${process.versions.node}).`);

  const scenarios = (await discoverScenarios()).filter((s) => only.length === 0 || only.some((o) => s.name.includes(o)));
  if (scenarios.length === 0) throw new Error(`Inget scenario matchar --only ${only.join(",")}. Kör --list.`);

  console.log(
    bold("sitecms e2e") +
      dim(` — node ${process.versions.node}, ${scenarios.length} scenario(n)${KEEP ? ", --keep" : ""}${ATTACH ? ", --attach" : ""}${SKIP_BUILD ? ", --skip-build" : ""}`),
  );

  if (ATTACH) {
    if (!existsSync(ENV_FILE)) throw new Error(`Ingen miljö att koppla mot (${ENV_FILE} saknas). Starta först: npm run e2e -- --keep`);
    const env = JSON.parse(readFileSync(ENV_FILE, "utf8"));
    const fixtures = JSON.parse(readFileSync(FIXTURES_FILE, "utf8"));
    for (const dir of [OUTBOX_DIR, ARTIFACT_DIR]) mkdirSync(dir, { recursive: true });
    await fetch(`${env.panelUrl}/login`).catch(() => {
      throw new Error(`Panelen svarar inte på ${env.panelUrl} — kör --keep fortfarande?`);
    });
    return runScenarios(scenarios, createContext({ ...env, fixtures, env: cleanEnv() }), started);
  }

  rmSync(RUN_DIR, { recursive: true, force: true });
  for (const dir of [LOG_DIR, OUTBOX_DIR, ARTIFACT_DIR]) mkdirSync(dir, { recursive: true });

  const [panelPort, sitePort] = [await freePort(), await freePort()];
  const panelUrl = `http://${PANEL_HOST}:${panelPort}`;
  const siteUrl = `http://${SITE_HOST}:${sitePort}`;
  const base = cleanEnv();
  // Cron-routerna (/api/cron/*) kräver CRON_SECRET; slumpas per körning så att schemaläggnings-
  // scenariot kan anropa GET /api/cron/publish manuellt (i drift väcker QStash routen via POST).
  const cronSecret = randomSecret(24);

  // 1. Postgres -------------------------------------------------------------
  let dbUrl;
  await phase("startar Postgres (embedded-postgres)", async () => {
    resources.postgres = await startPostgres();
    dbUrl = resources.postgres.url;
    return `port ${resources.postgres.port}`;
  });

  const dbEnv = { DATABASE_URL: dbUrl, DATABASE_DRIVER: "pg", SITECMS_E2E: "1" };

  // 2. Schema + migrationer ---------------------------------------------------
  await phase("bas-schema ur lib/db/schema.ts", () => applyBaseSchema(base, dbUrl));
  await phase("migrationer (drizzle-manual/)", () => migrate(cleanEnv(dbEnv), dbUrl, "1"));
  await phase("migrationerna är idempotenta (körs om)", async () => {
    await withClient(dbUrl, (c) => c.query('DELETE FROM "_migrations"'));
    return migrate(cleanEnv(dbEnv), dbUrl, "2");
  });

  // 3. Paket + fixture ---------------------------------------------------------
  await phase("sitecms-next (dist) + länk till fixturen", async () => {
    const state = await ensurePackageBuilt(base);
    linkPackageIntoFixture();
    return state;
  });

  // 4. Seed ----------------------------------------------------------------------
  await phase("seed (sajter, konton, nycklar)", async () => {
    const { out } = await run(NODE_BIN, [TSX_BIN, "e2e/seed.ts"], {
      cwd: ROOT,
      env: cleanEnv({ ...dbEnv, E2E_SITE_ORIGIN: siteUrl, E2E_FIXTURES_FILE: FIXTURES_FILE }),
      name: "seed",
    });
    return out.trim().split("\n").pop()?.replace(/^\[seed\] /, "");
  });
  const fixtures = JSON.parse(readFileSync(FIXTURES_FILE, "utf8"));

  // 5. Panelen ---------------------------------------------------------------------
  const panelEnv = cleanEnv({
    ...dbEnv,
    PORT: String(panelPort),
    AUTH_SECRET: randomSecret(32),
    AUTH_URL: panelUrl,
    AUTH_TRUST_HOST: "true",
    APP_URL: panelUrl,
    SITECMS_E2E_OUTBOX: OUTBOX_DIR,
    SITECMS_E2E_BILLING: "1",
    CRON_SECRET: cronSecret,
  });
  await phase("panelen: next build", async () => {
    if (SKIP_BUILD && existsSync(join(ROOT, ".next", "BUILD_ID"))) return "återanvänd (--skip-build)";
    await run(NODE_BIN, [NEXT_BIN, "build"], { cwd: ROOT, env: { ...panelEnv, NODE_ENV: "production" }, name: "panel-build" });
  });
  await phase("panelen: next start", async () => {
    resources.panel = start(NODE_BIN, [NEXT_BIN, "start", "-p", String(panelPort), "-H", "127.0.0.1"], {
      cwd: ROOT,
      env: { ...panelEnv, NODE_ENV: "production" },
      name: "panel",
    });
    await waitForHttp(`${panelUrl}/login`, { proc: resources.panel, timeout: 60000 });
    return panelUrl;
  });

  // 6. Kundsajten --------------------------------------------------------------------
  const siteEnv = cleanEnv({
    PORT: String(sitePort),
    CMS_API_KEY: fixtures.main.apiKey,
    CMS_API_URL: panelUrl,
    // Panelens alternativa adress i live preview-scenariot (syskonvärdar under *.localhost, se 10-live-preview).
    E2E_PANEL_ORIGINS: `http://panel.e2e.localhost:${panelPort}`,
  });
  const cli = join(ROOT, "packages", "sitecms-next", "dist", "cli.js");
  await phase("kundsajten: sitecms-next sync (CLI)", async () => {
    const { out } = await run(NODE_BIN, [cli, "sync"], { cwd: FIXTURE_DIR, env: siteEnv, name: "site-sync" });
    return out.includes("✔") ? out.split("\n").find((l) => l.includes("✔"))?.replace(/\u001b\[[0-9;]*m/g, "").trim() : "klart";
  });
  await phase("kundsajten: next build", async () => {
    if (SKIP_BUILD && existsSync(join(FIXTURE_DIR, ".next", "BUILD_ID"))) return "återanvänd (--skip-build)";
    await run(NODE_BIN, [NEXT_BIN, "build"], { cwd: FIXTURE_DIR, env: { ...siteEnv, NODE_ENV: "production" }, name: "site-build" });
  });
  await phase("kundsajten: next start", async () => {
    resources.site = start(NODE_BIN, [NEXT_BIN, "start", "-p", String(sitePort), "-H", "127.0.0.1"], {
      cwd: FIXTURE_DIR,
      env: { ...siteEnv, NODE_ENV: "production" },
      name: "site",
    });
    await waitForHttp(`${siteUrl}/`, { proc: resources.site, timeout: 60000 });
    return siteUrl;
  });

  // 7. Scenarier + 8. Sammanfattning --------------------------------------------------
  const ctx = createContext({ panelUrl, siteUrl, dbUrl, cronSecret, fixtures, env: base });
  if (KEEP) writeFileSync(ENV_FILE, JSON.stringify({ panelUrl, siteUrl, dbUrl, cronSecret }));
  const ok = (await runScenarios(scenarios, ctx, started)) === 0;

  if (KEEP) {
    console.log(`\n${bold("--keep: miljön är igång.")} Tryck Ctrl+C för att städa.`);
    console.log(`  Panel:     ${panelUrl}/login`);
    console.log(`  Kundsajt:  ${siteUrl}/`);
    console.log(`  Databas:   ${dbUrl}`);
    console.log(`  Konton:    ${FIXTURES_FILE}  (e-post + lösenord, API-nycklar)`);
    console.log(`  Loggar:    ${LOG_DIR}`);
    // Håll händelseloopen vid liv tills SIGINT/SIGTERM-hanteraren städat klart och avslutar processen
    // (annars kan Node avsluta mitt i städningen när den väntar på en aldrig löst top-level await).
    setInterval(() => {}, 60_000);
    await new Promise(() => {});
  }
  return ok ? 0 : 1;
}

let code = 1;
try {
  code = await main();
} catch (err) {
  console.error(`\n${red(bold("E2E avbröts:"))} ${err?.message ?? err}`);
  code = 1;
} finally {
  await cleanup();
  const failedRun = code !== 0;
  if (!failedRun && !KEEP && !ATTACH) rmSync(RUN_DIR, { recursive: true, force: true });
  else if (failedRun && !ATTACH) console.log(dim(`(körkatalogen sparad för felsökning: ${RUN_DIR})`));
}
process.exit(code);
