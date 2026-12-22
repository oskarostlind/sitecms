export const name = "engelska";
export const description = "Panelen på engelska: ?lang=en, alla sidor utan svenska texter, valet sparas på kontot och byts tillbaka";

/** Vanliga svenska ord i gränssnittet. å, ä och ö räcker för resten. */
const SWEDISH = /[åäöÅÄÖ]|\b(och|att|inte|eller|din|ditt|dina|sidan|sidor|sajt|sajten|sajter|spara|sparar|avbryt|ingen|inga|inget|visa|visas|namn|ta bort|ändra|publicera|utkast|tillbaka|fel|kunde|konto|medlemmar|roller|sen|sedan|klicka|kopiera|med|som|med|det|ett|en gång)\b/i;

/** Synlig text och textattribut på sidan, utom det som kunden själv har skrivit (fältvärden, etiketter, loggrader). */
function collect() {
  const out = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const el = walker.currentNode.parentElement;
    if (!el || el.closest("script,style,textarea,pre,code,[lang=sv],[contenteditable]")) continue;
    const text = walker.currentNode.textContent.trim();
    if (text) out.add(text);
  }
  for (const el of document.querySelectorAll("[aria-label],[title],[placeholder],img[alt]")) {
    for (const attr of ["aria-label", "title", "placeholder", "alt"]) if (el.getAttribute(attr)) out.add(el.getAttribute(attr));
  }
  out.add(document.title);
  return [...out];
}

export async function run(t) {
  const { main, accounts } = t.fixtures;
  const owner = accounts.owner;
  const context = await t.loggedInContext(owner);
  const page = await t.page(context);
  const base = `/admin/sites/${main.id}`;
  const findings = new Map();

  // Allt som finns i databasen är kundens innehåll och ska inte översättas.
  const content = new Set();
  for (const sql of [
    "select title as v from pages", "select slug as v from pages", "select label as v from blocks", "select value as v from blocks", "select alt as v from blocks",
    "select title as v from posts", "select excerpt as v from posts", "select title as v from services", "select description as v from services",
    "select price as v from services", "select name as v from sites", "select name as v from users", "select name as v from site_roles",
    "select description as v from site_roles", "select detail as v from audit_logs", "select title as v from seo_meta", "select description as v from seo_meta",
    "select label as v from collections",
  ]) for (const row of await t.sql(sql).catch(() => [])) if (row.v) content.add(String(row.v).trim());
  // Fältnamn ur kundens sitecms.config, t.ex. "Namn in Swedish".
  const isContent = (text) => / in Swedish$/.test(text) || [...content].some((v) => v.length > 2 && text.includes(v));

  const visit = async (path, target = page) => {
    await target.goto(`${t.panelUrl}${path}`, { waitUntil: "networkidle" });
    const texts = await target.evaluate(collect);
    const swedish = texts.filter((text) => SWEDISH.test(text) && !isContent(text));
    if (swedish.length) findings.set(path.replace(main.id, "<sajt>"), swedish.slice(0, 12));
    return texts;
  };

  try {
    await t.step("?lang=en byter språk och försvinner ur adressen", async () => {
      await page.goto(`${t.panelUrl}/admin?lang=en`, { waitUntil: "networkidle" });
      t.equal(new URL(page.url()).searchParams.has("lang"), false, "parametern är borttagen");
      await page.goto(`${t.panelUrl}${base}`, { waitUntil: "networkidle" });
      await page.getByRole("link", { name: "Settings" }).first().waitFor();
    });

    await t.step("alla sidor i panelen saknar svenska texter", async () => {
      const queue = [
        base, "/admin", "/admin?list=1", "/admin/konto", "/admin/abonnemang", "/admin/sites/new",
        ...["pages", "posts", "posts/new", "services", "forfragningar", "seo", "media", "aktivitet", "medlemmar", "roller", "roller/ny",
          "integration", "installningar", "samlingar", "oversattningar", "historik"].map((s) => `${base}/${s}`),
      ];
      const seen = new Set();
      while (queue.length && seen.size < 60) {
        const path = queue.shift();
        if (seen.has(path)) continue;
        seen.add(path);
        await visit(path);
        for (const href of await page.locator(`main a[href^="${base}/"]`).evaluateAll((as) => as.map((a) => a.getAttribute("href")))) {
          const clean = href.split("#")[0];
          // En sida per slag räcker: samma vy för varje inlägg, sida och post.
          const kind = clean.replace(main.id, "").replace(/[0-9a-f-]{36}/g, "ID").replace(/\?.*/, "");
          if (!seen.has(kind)) {
            seen.add(kind);
            queue.push(clean);
          }
        }
      }
      for (const code of ["locked", "forbidden", "missing", "hobby-solo"]) await visit(`${base}/medlemmar?error=${code}`);
      t.assert(findings.size === 0, `svenska texter kvar: ${JSON.stringify([...findings])}`);
    });

    await t.step("kontosidorna finns på engelska, och ?lang=sv byter tillbaka", async () => {
      findings.clear();
      const visitor = await t.page(await t.browserContext());
      await visit("/signup?lang=en", visitor);
      for (const path of ["/login", "/login?error=invalid", "/login?error=unverified", "/forgot", "/forgot?sent=1", "/reset", "/verify", "/verify?error=invalid", "/invite", "/signup?sent=1&email=a@b.se", "/signup?error=short"]) await visit(path, visitor);
      t.assert(findings.size === 0, `svenska texter kvar:\n${JSON.stringify([...findings], null, 1)}`);
      await visitor.goto(`${t.panelUrl}/login?lang=sv`, { waitUntil: "networkidle" });
      await visitor.getByRole("button", { name: "Logga in", exact: true }).waitFor();
    });

    await t.step("språkknappen sparar valet på kontot, och en ny enhet får samma språk", async () => {
      await page.goto(`${t.panelUrl}/admin/konto`, { waitUntil: "networkidle" });
      const swedish = page.locator("main").getByTestId("language-switch");
      await swedish.click();
      await page.getByRole("heading", { name: "Mitt konto" }).waitFor();
      await page.locator("main").getByTestId("language-switch").click();
      await page.getByRole("heading", { name: "My account" }).waitFor();
      t.equal((await t.sql("select ui_lang from users where id = $1", [owner.id]))[0].ui_lang, "en", "sparat på kontot");
      const other = await t.page(await t.loggedInContext(owner));
      await other.goto(`${t.panelUrl}/admin/konto`, { waitUntil: "networkidle" });
      await other.getByRole("heading", { name: "My account" }).waitFor();
    });

    await t.step("mejlet om nytt lösenord följer kontots språk", async () => {
      const visitor = await t.page(await t.browserContext());
      await visitor.goto(`${t.panelUrl}/forgot?lang=sv`, { waitUntil: "networkidle" });
      await visitor.locator("input[name=email]").fill(owner.email);
      await visitor.locator("form:has(input[name=email]) button[type=submit]").click();
      const mail = await t.waitForMail({ to: owner.email, subject: /password/i });
      t.excludes(mail.text, "lösenord", "mejlet är på engelska");
      t.includes(mail.text, "lang=en", "länken öppnar sidan på engelska");
    });
  } finally {
    await t.sql("update users set ui_lang = null where id = $1", [owner.id]);
  }
}
