/**
 * Webbläsarkörning av egna roller (fas 4) mot `next start` + lokal Postgres.
 *
 *   npx tsx scripts/e2e-permissions-fixtures.ts | grep '^{' > /tmp/perm-fixtures.json
 *   BASE_URL=http://localhost:3561 FIXTURES=/tmp/perm-fixtures.json \
 *     CHROME=/usr/bin/google-chrome node scripts/e2e-permissions-browser.cjs
 *
 * Steg: Skribent ser bara sina delar i menyn och listorna; direkt-URL till
 * förbjuden sida → forbidden-permission/owner-only; Skribent sparar utkast på
 * home men kan inte publicera och ser "Begär publicering"; ägaren ser
 * begäran på översikten, publicerar, och begäran försvinner.
 */
const { chromium } = require("playwright");
const fs = require("node:fs");

const BASE = process.env.BASE_URL || "http://localhost:3561";
const F = JSON.parse(fs.readFileSync(process.env.FIXTURES || "/tmp/perm-fixtures.json", "utf8"));
const SHOTS = process.env.SHOTS || "/tmp/perm-e2e-shots";
fs.mkdirSync(SHOTS, { recursive: true });

let failures = 0;
let step = 0;
const ok = (n, d = "") => console.log(`PASS ${n}${d ? " — " + d : ""}`);
const fail = (n, d) => {
  failures += 1;
  console.log(`FAIL ${n} — ${d}`);
};
const check = (cond, n, d = "") => (cond ? ok(n, d) : fail(n, d || "villkoret uppfylldes inte"));
async function shot(page, name) {
  step += 1;
  await page.screenshot({ path: `${SHOTS}/${String(step).padStart(2, "0")}-${name}.png`, fullPage: true });
}

async function login(browser, email) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const { csrfToken } = await (await context.request.get(`${BASE}/api/auth/csrf`)).json();
  const res = await context.request.post(`${BASE}/api/auth/callback/credentials`, {
    form: { csrfToken, email, password: F.password },
    maxRedirects: 0,
  });
  if (res.status() >= 400) throw new Error(`inloggning ${email}: ${res.status()}`);
  return context;
}

async function navLabels(page) {
  return page.$$eval("nav a", (els) => els.map((e) => e.textContent.trim()).filter(Boolean));
}

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true });
  const site = `${BASE}/admin/sites/${F.siteId}`;
  try {
    // ---------------- Skribent ----------------
    const writer = await login(browser, F.writerEmail);
    const p = await writer.newPage();
    await p.goto(site, { waitUntil: "networkidle" });
    await shot(p, "skribent-oversikt");
    const nav = await navLabels(p);
    check(nav.includes("Sidor") && nav.includes("Inlägg"), "1 meny: Skribent ser Sidor och Inlägg", nav.join(", "));
    const hidden = ["Tjänster & priser", "Förfrågningar", "SEO & Trafik", "Media", "Medlemmar", "Roller", "Integration", "Inställningar", "Samlingar"];
    check(hidden.every((h) => !nav.includes(h)), "2 meny: inga Tjänster/Förfrågningar/SEO/Media/ägarsaker/Samlingar", nav.join(", "));
    const overviewText = await p.textContent("main");
    check(!/Kalle Kund/.test(overviewText), "3 översikt: inga namn ur förfrågningar i loggen/översikten");

    await p.goto(`${site}/pages`, { waitUntil: "networkidle" });
    const pageList = await p.textContent("main");
    check(/Startsida/.test(pageList) && !/Om oss/.test(pageList), "4 sidlistan: bara Startsida (pages.edit:[home])");

    for (const [path, expect, label] of [
      [`/pages/${F.aboutId}`, "forbidden-permission", "5 direkt-URL om-oss"],
      ["/services", "forbidden-permission", "6 direkt-URL tjänster"],
      ["/forfragningar", "forbidden-permission", "7 direkt-URL förfrågningar"],
      ["/media", "forbidden-permission", "8 direkt-URL media"],
      [`/historik?typ=page&id=${F.aboutId}`, "forbidden-permission", "9 direkt-URL historik för om-oss"],
      ["/medlemmar", "owner-only", "10 direkt-URL medlemmar (ägarsak)"],
    ]) {
      await p.goto(`${site}${path}`, { waitUntil: "networkidle" });
      const url = p.url();
      const alert = await p.textContent("main");
      check(url.includes(`error=${expect}`), label, url.replace(BASE, ""));
      if (expect === "forbidden-permission") check(/ger inte behörighet/.test(alert), `${label}: meddelandet visas`);
    }
    await shot(p, "skribent-forbjuden");

    // Utkast på home
    await p.goto(`${site}/pages/${F.homeId}`, { waitUntil: "networkidle" });
    await p.fill(`[id="${F.homeBlockId}"]`, "Välkommen — utkast från Sara");
    await p.getByRole("button", { name: /Spara hela sidan/ }).click();
    await p.waitForSelector('[data-testid="draft-bar"][data-draft-state="draft"]', { timeout: 15000 });
    await shot(p, "skribent-utkast-sparat");
    check((await p.locator('[data-testid="draft-publish"]').count()) === 0, "11 sparraden: ingen Publicera-knapp för Skribent");
    check((await p.locator('[data-testid="draft-schedule"]').count()) === 0, "12 sparraden: ingen Schemalägg-knapp för Skribent");
    const requestBtn = p.locator('[data-testid="draft-request-publish"]');
    check((await requestBtn.count()) === 1, "13 sparraden: Begär publicering visas");
    await requestBtn.click();
    await p.waitForSelector('[data-testid="draft-request-status"]', { timeout: 15000 });
    const badge = await p.textContent('[data-testid="draft-request-status"]');
    check(/Publicering begärd av Sara Skribent/.test(badge), "14 märket: Publicering begärd av Sara Skribent", badge.trim());
    await shot(p, "skribent-begard");
    await p.reload({ waitUntil: "networkidle" });
    check((await p.locator('[data-testid="draft-request-status"]').count()) === 1, "15 märket finns kvar efter omladdning");

    // Direkt POST till server actionen publishContent (förbi UI:t) med Skribentens cookie.
    const direct = await p.evaluate(async ({ siteId, homeId }) => {
      const srcs = [...document.querySelectorAll("script[src]")].map((s) => s.src);
      let id = null;
      for (const src of srcs) {
        const text = await (await fetch(src)).text();
        const m = text.match(/createServerReference\)\("([0-9a-f]+)",[^;]{0,120}"publishContent"\)/);
        if (m) { id = m[1]; break; }
      }
      if (!id) return { id: null };
      const res = await fetch(location.pathname, {
        method: "POST",
        headers: { "Next-Action": id, "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component" },
        body: JSON.stringify([{ siteId, type: "page", entityId: homeId }, {}]),
      });
      return { id, status: res.status, body: (await res.text()).slice(0, 2000) };
    }, { siteId: F.siteId, homeId: F.homeId });
    check(Boolean(direct.id), "15b actionens id hittades i klientbunten");
    check(/"code":"forbidden"/.test(direct.body || ""), "15c direkt POST till publishContent som Skribent → forbidden", (direct.body || "").match(/\{"ok":false[^}]*\}/)?.[0] || `status ${direct.status}`);
    await writer.close();

    // ---------------- Ägaren ----------------
    const owner = await login(browser, F.ownerEmail);
    const o = await owner.newPage();
    await o.goto(site, { waitUntil: "networkidle" });
    await shot(o, "agare-oversikt");
    const requests = o.locator('[data-testid="publish-request-row"]');
    check((await requests.count()) === 1, "16 översikten: Väntar på publicering har en rad");
    const rowText = (await requests.first().textContent()) || "";
    check(/Startsida/.test(rowText) && /Sara Skribent/.test(rowText), "17 raden: Startsida, begärd av Sara Skribent", rowText.trim());
    await requests.first().getByRole("link", { name: "Granska" }).click();
    await o.waitForURL(`**/pages/${F.homeId}`);
    await o.waitForSelector('[data-testid="draft-publish"]');
    check(
      /Publicering begärd av Sara Skribent/.test((await o.textContent('[data-testid="draft-request-status"]')) || ""),
      "18 ägaren ser märket i sparraden",
    );
    await o.click('[data-testid="draft-publish"]');
    await o.waitForSelector('[data-testid="draft-bar"][data-draft-state="none"]', { timeout: 15000 });
    await shot(o, "agare-publicerat");
    ok("19 ägaren publicerade utkastet");
    await o.goto(site, { waitUntil: "networkidle" });
    check((await o.locator('[data-testid="publish-requests"]').count()) === 0, "20 översikten: begäran är borta efter publicering");
    const ownerNav = await navLabels(o);
    check(["Tjänster & priser", "Förfrågningar", "Medlemmar", "Roller"].every((h) => ownerNav.includes(h)), "21 ägarens meny som förut");
    await shot(o, "agare-efter");
    await owner.close();
  } catch (err) {
    fail("körningen", err && err.stack ? err.stack.split("\n").slice(0, 3).join(" | ") : String(err));
  } finally {
    await browser.close();
  }
  console.log(failures === 0 ? "ALLA STEG GRÖNA" : `${failures} STEG RÖDA`);
  process.exit(failures === 0 ? 0 : 1);
})();
