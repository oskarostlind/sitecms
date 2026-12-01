#!/usr/bin/env node
/**
 * Publiceringsordningen för npm-paketen under packages/ (npm workspaces).
 *
 *   node scripts/publish-order.mjs
 *       Skriver ut paketkatalogerna (en per rad) i beroendeordning: ett paket
 *       som beror på ett annat paket i repot (dependencies/peerDependencies)
 *       kommer alltid efter det — sitecms-js före adaptrarna.
 *
 *   node scripts/publish-order.mjs --wait-deps <katalog>
 *       Väntar tills varje beroende i repot finns på npm i en version som
 *       uppfyller paketets versionsintervall (t.ex. sitecms-js@^0.1.0), så
 *       att en adapter aldrig publiceras innan kärnan den kräver gick att
 *       installera. Avbryter med exit 1 efter ~3 minuter.
 *
 *   node scripts/publish-order.mjs --blocked-by <katalog> [misslyckad …]
 *       Skriver ut de av paketets beroenden i repot (direkta eller
 *       indirekta) som finns bland de misslyckade/överhoppade katalogerna,
 *       en per rad. Tomt = paketet kan publiceras. Så hoppar workflowen över
 *       de paket som beror på ett misslyckat, men publicerar de oberoende.
 *
 * Bara paketen i "workspaces" räknas (inte t.ex. en platshållare under
 * packages/ som inte är en workspace). Inga beroenden; körs av
 * .github/workflows/publish-packages.yml.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf8"));
}

/** { dir, name, version, internal: [{ name, range }] } för varje workspace. */
export function workspaces(root = ROOT) {
  const dirs = readJson(join(root, "package.json")).workspaces ?? [];
  const pkgs = dirs.map((dir) => ({ dir, ...readJson(join(root, dir, "package.json")) }));
  const names = new Set(pkgs.map((p) => p.name));
  return pkgs
    .filter((p) => !p.private)
    .map((p) => {
      const deps = { ...(p.peerDependencies ?? {}), ...(p.dependencies ?? {}) };
      return {
        dir: p.dir,
        name: p.name,
        version: p.version,
        internal: Object.entries(deps)
          .filter(([name]) => names.has(name))
          .map(([name, range]) => ({ name, range })),
      };
    });
}

/** Topologisk ordning (stabil: annars ordningen i "workspaces"). Kastar vid cirkelberoenden. */
export function publishOrder(pkgs) {
  const byName = new Map(pkgs.map((p) => [p.name, p]));
  const order = [];
  const state = new Map();
  const visit = (p, path) => {
    if (state.get(p.name) === "done") return;
    if (state.get(p.name) === "visiting") throw new Error(`Cirkelberoende: ${[...path, p.name].join(" → ")}`);
    state.set(p.name, "visiting");
    for (const dep of p.internal) {
      const target = byName.get(dep.name);
      if (target) visit(target, [...path, p.name]);
    }
    state.set(p.name, "done");
    order.push(p);
  };
  for (const p of pkgs) visit(p, []);
  return order;
}

/** Alla beroenden i repot (transitivt) för paketet `dir`, som kataloger. */
export function internalDepsOf(pkgs, dir) {
  const byName = new Map(pkgs.map((p) => [p.name, p]));
  const start = pkgs.find((p) => p.dir === dir || p.name === dir);
  if (!start) throw new Error(`Okänt paket: ${dir}`);
  const seen = new Set();
  const walk = (p) => {
    for (const dep of p.internal) {
      const target = byName.get(dep.name);
      if (target && !seen.has(target.dir)) {
        seen.add(target.dir);
        walk(target);
      }
    }
  };
  walk(start);
  return [...seen];
}

/** De av `failed` (kataloger eller namn) som `dir` beror på i repot. */
export function blockedBy(pkgs, dir, failed) {
  const deps = internalDepsOf(pkgs, dir);
  const failedDirs = new Set(
    failed.map((f) => pkgs.find((p) => p.dir === f || p.name === f)?.dir ?? f).filter(Boolean),
  );
  return deps.filter((d) => failedDirs.has(d));
}

function onNpm(spec) {
  try {
    const out = execFileSync("npm", ["view", spec, "version", "--json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
    return out.trim() !== "" && out.trim() !== "[]";
  } catch {
    return false;
  }
}

async function waitForDeps(dir) {
  const pkg = workspaces().find((p) => p.dir === dir || p.name === dir);
  if (!pkg) throw new Error(`Okänt paket: ${dir}`);
  for (const dep of pkg.internal) {
    const spec = `${dep.name}@${dep.range}`;
    let ok = false;
    for (let attempt = 1; attempt <= 18 && !ok; attempt++) {
      ok = onNpm(spec);
      if (!ok) {
        console.log(`${pkg.name}: väntar på ${spec} på npm (försök ${attempt}/18) …`);
        await new Promise((r) => setTimeout(r, 10_000));
      }
    }
    if (!ok) {
      console.error(
        `${pkg.name} kräver ${spec}, men ingen sådan version finns på npm. ` +
          `Publicera ${dep.name} först (höj dess version) eller ändra intervallet i ${pkg.dir}/package.json.`,
      );
      process.exit(1);
    }
    console.log(`${pkg.name}: ${spec} finns på npm.`);
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const i = process.argv.indexOf("--wait-deps");
  const b = process.argv.indexOf("--blocked-by");
  if (i >= 0) {
    await waitForDeps(process.argv[i + 1]);
  } else if (b >= 0) {
    for (const dir of blockedBy(workspaces(), process.argv[b + 1], process.argv.slice(b + 2))) console.log(dir);
  } else {
    for (const p of publishOrder(workspaces())) console.log(p.dir);
  }
}
