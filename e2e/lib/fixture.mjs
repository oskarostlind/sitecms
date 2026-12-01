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

/** Bygger packages/sitecms-next/dist om den saknas eller är äldre än src/ (med rotens tsc). */
export async function ensurePackageBuilt(env) {
  const marker = join(PACKAGE_DIR, "dist", "index.js");
  const stale = !existsSync(marker) || statSync(marker).mtimeMs < newestMtime(join(PACKAGE_DIR, "src"));
  if (!stale) return "färsk";
  await run(process.execPath, [join(ROOT, "node_modules", "typescript", "bin", "tsc"), "-p", join(PACKAGE_DIR, "tsconfig.json")], {
    cwd: PACKAGE_DIR,
    env,
    name: "sitecms-next-build",
  });
  return "byggd";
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
