export const name = "auth";
export const description = "Inloggning (formulär + HTTP) och tenant-isolering";

export async function run(t) {
  const { accounts, main, annan, last } = t.fixtures;

  await t.step("oinloggad besökare skickas till /login", async () => {
    const res = await t.anonymous().fetch(`/admin/sites/${main.id}`);
    t.assert([302, 307].includes(res.status), `status för /admin utan inloggning (fick ${res.status})`);
    t.includes(res.headers.get("location"), "/login", "omdirigeringen går till /login");
  });

  await t.step("fel lösenord och okänd adress nekas (HTTP)", async () => {
    for (const [email, password] of [
      [accounts.owner.email, "fel-losenord"],
      ["finns-inte@e2e.test", "vad-som-helst-123"],
    ]) {
      const anon = t.anonymous();
      const { data: csrf } = await anon.json("/api/auth/csrf");
      await anon.fetch("/api/auth/callback/credentials", { method: "POST", form: { csrfToken: csrf.csrfToken, email, password } });
      const session = await anon.json("/api/auth/session");
      t.assert(!session.data?.user, `${email} med fel uppgifter ska inte få någon session`);
    }
  });

  await t.step("alla konton kan logga in via /login-formuläret", async () => {
    for (const [role, account] of [["ägare", accounts.owner], ["redaktör", accounts.editor], ["admin", accounts.admin]]) {
      const context = await t.browserContext();
      const page = await t.page(context);
      await page.goto(`${t.panelUrl}/login`, { waitUntil: "networkidle" });
      await page.locator('input[name="email"]').fill(account.email);
      await page.locator('input[name="password"]').fill(account.password);
      await page.getByRole("button", { name: "Logga in" }).first().click();
      await page.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 20000 });
      const session = await (await context.request.get(`${t.panelUrl}/api/auth/session`)).json();
      t.equal(session?.user?.email, account.email, `${role}: inloggad som rätt konto`);
      await context.close();
    }
  });

  await t.step("formuläret nekar fel lösenord med felmeddelande", async () => {
    const context = await t.browserContext();
    const page = await t.page(context);
    await page.goto(`${t.panelUrl}/login`, { waitUntil: "networkidle" });
    await page.locator('input[name="email"]').fill(accounts.owner.email);
    await page.locator('input[name="password"]').fill("helt-fel-losenord");
    await page.getByRole("button", { name: "Logga in" }).first().click();
    await page.waitForURL((u) => u.searchParams.has("error"), { timeout: 20000 });
    t.assert(page.url().includes("/login"), "stannar på /login");
  });

  await t.step("ägaren ser bara sina egna sajter (inte annans eller den låsta)", async () => {
    const session = await t.login(accounts.owner);
    const home = await session.text("/admin?list=1");
    t.equal(home.status, 200, "status");
    t.includes(home.text, "E2E Testsajt", "egen sajt syns");
    t.excludes(home.text, "Annan kunds sajt", "annans sajt syns inte");
    t.excludes(home.text, "Låst sajt", "låsta sajtens ägare är en annan kund");
    t.excludes(home.text, "HEMLIGT-INNEHALL-ANNAN-SAJT", "inget innehåll från annan sajt");
  });

  await t.step("redaktören kommer åt innehåll men inte ägarsidor", async () => {
    const session = await t.login(accounts.editor);
    for (const path of ["", "/pages", "/posts", "/services", "/seo"]) {
      const res = await session.fetch(`/admin/sites/${main.id}${path}`);
      t.equal(res.status, 200, `redaktör ska nå /admin/sites/…${path}`);
    }
    for (const path of ["/medlemmar", "/integration", "/installningar"]) {
      const res = await session.fetch(`/admin/sites/${main.id}${path}`);
      t.equal(res.status, 307, `redaktör ska stoppas från ${path}`);
      t.includes(res.headers.get("location"), "owner-only", `${path}: owner-only`);
    }
  });

  await t.step("tenant-isolering: varje roll nekas annans sajt (alla sidor, redirect till forbidden)", async () => {
    const attempts = [
      [accounts.owner, annan],
      [accounts.editor, annan],
      [accounts.owner, last],
      [accounts.annanOwner, main],
      [accounts.lastOwner, main],
    ];
    for (const [account, site] of attempts) {
      const session = await t.login(account);
      for (const path of ["", "/pages", "/posts", "/posts/new", "/services", "/seo", "/media", "/aktivitet", "/medlemmar", "/integration", "/installningar", "/forfragningar"]) {
        const res = await session.fetch(`/admin/sites/${site.id}${path}`);
        t.equal(res.status, 307, `${account.email} → ${site.slug}${path}: status`);
        t.includes(res.headers.get("location") ?? "", "forbidden", `${account.email} → ${site.slug}${path}: forbidden`);
      }
    }
  });

  await t.step("tenant-isolering: sid- och block-id från annan sajt går inte att nå via egen sajts URL", async () => {
    const session = await t.login(accounts.owner);
    const [foreignPage] = await t.sql("select id from pages where site_id = $1 limit 1", [annan.id]);
    const res = await session.fetch(`/admin/sites/${main.id}/pages/${foreignPage.id}`);
    t.equal(res.status, 404, "annans sid-id under egen sajt → 404");
    const body = await res.text();
    t.excludes(body, "HEMLIGT-INNEHALL-ANNAN-SAJT", "inget läckt innehåll");
  });

  await t.step("admin ser alla sajter", async () => {
    const session = await t.login(accounts.admin);
    const home = await session.text("/admin?list=1");
    for (const name of ["E2E Testsajt", "Annan kunds sajt", "Låst sajt"]) t.includes(home.text, name, `admin ser ${name}`);
    const users = await session.fetch("/admin/anvandare");
    t.equal(users.status, 200, "admin når /admin/anvandare");
  });

  await t.step("adminvyer är stängda för kunder", async () => {
    const session = await t.login(accounts.owner);
    for (const path of ["/admin/anvandare", "/admin/aktivitet", "/admin/tillvaxt"]) {
      const res = await session.fetch(path);
      t.assert(res.status >= 300 && res.status < 400, `${path} ska omdirigera kunden (fick ${res.status})`);
    }
  });
}
