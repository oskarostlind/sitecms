/**
 * Förberedelser för kundsajt-fixturen (e2e/fixtures/next): bygger sitecms-next
 * (dist är inte incheckad) och länkar in paketet som `node_modules/sitecms-next`.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { FIXTURE_DIR, PACKAGE_DIR, ROOT } from "./env.mjs";
import { run } from "./proc.mjs";

function newestMtime(dir) {
  let newest = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    newest = Math.max(newest, entry.isDirectory() ? newestMtime(path) : statSync(path).mtimeMs);
  }
  return newest;
}

const CORE_DIR = join(ROOT, "packages", "sitecms-js");

/** Bygger ett paket (dist/ med rotens tsc) om dist saknas eller är äldre än src/. */
async function buildIfStale(dir, name, env) {
  const marker = join(dir, "dist", "index.js");
  const stale = !existsSync(marker) || statSync(marker).mtimeMs < newestMtime(join(dir, "src"));
  if (!stale) return false;
  await run(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", join(dir, "tsconfig.json")], {
    cwd: dir,
    env,
    name: `${name}-build`,
  });
  return true;
}

/**
 * Bygger packages/sitecms-next/dist om den saknas eller är äldre än src/ (med rotens tsc).
 * sitecms-next importerar `sitecms-js` (via packages/node_modules → packages/sitecms-js), vars
 * dist inte heller är incheckad — kärnan byggs därför först, annars faller en ren start.
 */
export async function ensurePackageBuilt(env) {
  if (!existsSync(join(ROOT, "packages", "node_modules", "sitecms-js"))) {
    throw new Error("packages/node_modules saknas — kör `npm ci` i packages/ först.");
  }
  const core = await buildIfStale(CORE_DIR, "sitecms-js", env);
  const next = (await buildIfStale(PACKAGE_DIR, "sitecms-next", env)) || core;
  if (core && !next) return "kärnan byggd";
  return core ? "kärnan + paketet byggda" : next ? "byggd" : "färsk";
}

/** node_modules/sitecms-next → packages/sitecms-next (symlänk, så att dist används som vid npm install). */
export function linkPackageIntoFixture() {
  const modules = join(FIXTURE_DIR, "node_modules");
  const link = join(modules, "sitecms-next");
  mkdirSync(modules, { recursive: true });
  rmSync(link, { recursive: true, force: true });
  symlinkSync(PACKAGE_DIR, link, "dir");
  return link;
}
