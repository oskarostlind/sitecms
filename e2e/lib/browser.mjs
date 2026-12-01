/**
 * Chromium för webbläsarscenarier. Ordning: Playwrights egen Chromium → om den
 * saknas `playwright install chromium` (npm-registret/CDN) → systemets Chrome
 * (`channel: "chrome"`) → tydligt fel med båda felmeddelandena.
 */
import { join } from "node:path";
import { chromium } from "playwright";
import { ROOT } from "./env.mjs";
import { run } from "./proc.mjs";

let browserPromise = null;
let how = null;

async function launch(env) {
  const errors = [];
  const tryLaunch = async (options, label) => {
    try {
      const browser = await chromium.launch({ headless: true, ...options });
      how = `${label} ${browser.version()}`;
      return browser;
    } catch (err) {
      errors.push(`${label}: ${String(err.message).split("\n")[0]}`);
      return null;
    }
  };

  let browser = await tryLaunch({}, "playwright-chromium");
  if (!browser) {
    try {
      await run(process.execPath, [join(ROOT, "node_modules", "playwright", "cli.js"), "install", "chromium"], { cwd: ROOT, env, name: "playwright-install" });
    } catch (err) {
      errors.push(`playwright install chromium: ${String(err.message).split("\n")[0]}`);
    }
    browser = await tryLaunch({}, "playwright-chromium (efter install)");
  }
  if (!browser) browser = await tryLaunch({ channel: "chrome" }, "system-chrome");
  if (!browser) throw new Error(`Ingen webbläsare gick att starta:\n  - ${errors.join("\n  - ")}`);
  return browser;
}

export function getBrowser(env) {
  browserPromise ??= launch(env);
  return browserPromise;
}

export function browserDescription() {
  return how;
}

export async function closeBrowser() {
  if (!browserPromise) return;
  const browser = await browserPromise.catch(() => null);
  browserPromise = null;
  await browser?.close().catch(() => {});
}
