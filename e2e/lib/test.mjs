/**
 * Minimal testkörare för scenarierna (ingen extern testdependens): ett scenario
 * är en modul som exporterar `name`, `description` och `run(t)`. `t.step()` kör ett
 * namngivet steg; ett fel i ett steg markerar steget som misslyckat men
 * scenariot fortsätter (beroende steg kan då också fallera). Webbläsarsidor som
 * skapats via `t.page()` fotas automatiskt när ett steg misslyckas.
 */
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ARTIFACT_DIR, OUTBOX_DIR } from "./env.mjs";
import { Session, loginSession } from "./http.mjs";
import { getBrowser } from "./browser.mjs";
import { sleep, waitFor } from "./proc.mjs";
import { withClient } from "./postgres.mjs";

export class AssertionError extends Error {}

const useColor = process.stdout.isTTY;
const paint = (code, s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : s);
export const green = (s) => paint(32, s);
export const red = (s) => paint(31, s);
export const dim = (s) => paint(2, s);
export const bold = (s) => paint(1, s);

export function fmt(ms) {
  return ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`;
}

export function createContext({ panelUrl, siteUrl, dbUrl, cronSecret, fixtures, env }) {
  return { panelUrl, siteUrl, dbUrl, cronSecret, fixtures, env, outboxDir: OUTBOX_DIR };
}

/** Testobjektet som ett scenario får. */
export class T {
  constructor(scenario, ctx) {
    this.scenario = scenario;
    this.ctx = ctx;
    this.panelUrl = ctx.panelUrl;
    this.siteUrl = ctx.siteUrl;
    this.fixtures = ctx.fixtures;
    this.steps = [];
    this._contexts = [];
    this._pages = [];
  }

  // --- kontroller ---------------------------------------------------------
  assert(cond, message) {
    if (!cond) throw new AssertionError(message);
  }

  equal(actual, expected, message) {
    if (actual !== expected) {
      throw new AssertionError(`${message}\n      förväntade: ${JSON.stringify(expected)}\n      fick:       ${JSON.stringify(actual)}`);
    }
  }

  includes(haystack, needle, message) {
    if (!String(haystack).includes(needle)) {
      throw new AssertionError(`${message}\n      saknar: ${JSON.stringify(needle)}\n      i:      ${JSON.stringify(String(haystack).slice(0, 300))}`);
    }
  }

  excludes(haystack, needle, message) {
    if (String(haystack).includes(needle)) {
      throw new AssertionError(`${message}\n      innehåller oväntat: ${JSON.stringify(needle)}`);
    }
  }

  /** Pollar tills fn() ger ett sant värde (returneras) eller tiden går ut. */
  poll(fn, { timeout = 15000, interval = 300, what = "villkoret" } = {}) {
    return waitFor(fn, { timeout, interval, what });
  }

  sleep(ms) {
    return sleep(ms);
  }

  // --- steg ----------------------------------------------------------------
  async step(name, fn) {
    const t0 = performance.now();
    const step = { name, ok: true, ms: 0, error: null };
    try {
      await fn();
    } catch (err) {
      step.ok = false;
      step.error = err;
      await this._screenshots(name).catch(() => {});
    }
    step.ms = performance.now() - t0;
    this.steps.push(step);
    const line = `  ${step.ok ? green("✓") : red("✗")} ${name} ${dim(`(${fmt(step.ms)})`)}`;
    console.log(line);
    if (!step.ok) {
      const message = String(step.error?.stack ?? step.error).split("\n").slice(0, step.error instanceof AssertionError ? 4 : 8);
      console.log(red(message.map((l) => `      ${l.trim() === "" ? "" : l}`).join("\n")));
    }
    return step.ok;
  }

  // --- HTTP ---------------------------------------------------------------
  /** Ny, utloggad session mot panelen. */
  anonymous() {
    return new Session(this.panelUrl);
  }

  login(account) {
    return loginSession(this.panelUrl, account.email, account.password);
  }

  /** GET mot kundsajten. */
  async site(path = "/", opts = {}) {
    const res = await fetch(`${this.siteUrl}${path}`, { redirect: "manual", signal: AbortSignal.timeout(30000), ...opts });
    return { status: res.status, headers: res.headers, text: await res.text() };
  }

  /** Läs `data-testid`-element ur kundsajtens HTML (innerHTML, taggar bort). */
  testids(html, testid) {
    const re = new RegExp(`<([a-z0-9]+)[^>]*data-testid="${testid}"[^>]*>([\\s\\S]*?)</\\1>`, "g");
    return [...html.matchAll(re)].map((m) => decode(m[2].replace(/<[^>]+>/g, "")).trim());
  }

  /** Content-API med API-nyckel. */
  async api(path, { key, method = "GET", json, headers = {} } = {}) {
    const res = await fetch(`${this.panelUrl}/api/v1/site${path}`, {
      method,
      headers: { "x-api-key": key, ...(json !== undefined ? { "content-type": "application/json" } : {}), ...headers },
      body: json !== undefined ? JSON.stringify(json) : undefined,
      signal: AbortSignal.timeout(30000),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {
      // inte JSON
    }
    return { status: res.status, data, headers: res.headers };
  }

  // --- databas ------------------------------------------------------------
  /** Kör SQL direkt mot testdatabasen (setup/verifiering, aldrig via panelen). */
  sql(text, params = []) {
    return withClient(this.ctx.dbUrl, async (client) => (await client.query(text, params)).rows);
  }

  // --- mejl (test-outbox, se lib/e2e.ts) ----------------------------------
  mails() {
    let files = [];
    try {
      files = readdirSync(OUTBOX_DIR).filter((f) => f.endsWith(".json")).sort();
    } catch {
      return [];
    }
    return files.map((f) => JSON.parse(readFileSync(join(OUTBOX_DIR, f), "utf8")));
  }

  /** Väntar på ett mejl till `to` som kom efter `since` (ISO) och som matchar `subject` (valfritt, regex). */
  async waitForMail({ to, subject, since = new Date(0).toISOString() }) {
    return this.poll(
      () =>
        this.mails()
          .reverse()
          .find((m) => m.to.toLowerCase() === to.toLowerCase() && m.at >= since && (!subject || subject.test(m.subject))),
      { timeout: 15000, what: `mejl till ${to}` },
    );
  }

  /** Första länken i mejlet vars sökväg matchar `pathRe` (t.ex. /\/invite\?token=/). */
  mailLink(mail, pathRe) {
    const links = `${mail.text}\n${mail.html}`.match(/https?:\/\/[^\s"'<>)]+/g) ?? [];
    const link = links.map((l) => l.replace(/&amp;/g, "&")).find((l) => pathRe.test(l));
    if (!link) throw new AssertionError(`Ingen länk som matchar ${pathRe} i mejlet "${mail.subject}"`);
    return link;
  }

  // --- webbläsare ---------------------------------------------------------
  async browserContext(options = {}) {
    const browser = await getBrowser(this.ctx.env);
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, ...options });
    this._contexts.push(context);
    return context;
  }

  /** Ny sida (registreras för skärmdump vid fel). */
  async page(context) {
    const page = await context.newPage();
    this._pages.push(page);
    page.setDefaultTimeout(20000);
    return page;
  }

  /** Inloggad webbläsarkontext via Auth.js-endpoints (delar cookieburk med sidor i kontexten). */
  async loggedInContext(account, options, base = this.panelUrl) {
    const context = await this.browserContext(options);
    const { csrfToken } = await (await context.request.get(`${base}/api/auth/csrf`)).json();
    await context.request.post(`${base}/api/auth/callback/credentials`, {
      form: { csrfToken, email: account.email, password: account.password, callbackUrl: `${base}/admin` },
      maxRedirects: 0,
    });
    const session = await (await context.request.get(`${base}/api/auth/session`)).json();
    if (session?.user?.email?.toLowerCase() !== account.email.toLowerCase()) {
      throw new AssertionError(`Webbläsarinloggningen som ${account.email} misslyckades`);
    }
    return context;
  }

  async _screenshots(stepName) {
    mkdirSync(ARTIFACT_DIR, { recursive: true });
    let n = 0;
    for (const page of this._pages) {
      if (page.isClosed()) continue;
      n += 1;
      const file = `${this.scenario}-${stepName.replace(/[^a-z0-9åäö]+/gi, "-").slice(0, 50)}-${n}.png`;
      await page.screenshot({ path: join(ARTIFACT_DIR, file), timeout: 5000 }).catch(() => {});
    }
  }

  async cleanup() {
    for (const context of this._contexts) await context.close().catch(() => {});
    this._contexts = [];
    this._pages = [];
  }
}

function decode(s) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'");
}

export function ensureDirs(...dirs) {
  for (const d of dirs) mkdirSync(d, { recursive: true });
}
