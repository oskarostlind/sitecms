export const name = "members";
export const description = "Medlemsinbjudan: mejl (test-outbox) → länk → konto → redaktörsrättigheter";

export async function run(t) {
  const { accounts, main, annan } = t.fixtures;
  const stamp = Date.now().toString(36);
  const inviteeEmail = `ny.redaktor.${stamp}@e2e.test`;
  const inviteePassword = `losenord-${stamp}-123`;
  const state = { since: new Date().toISOString() };

  await t.step("ägaren bjuder in en ny redaktör på medlemssidan", async () => {
    const context = await t.loggedInContext(accounts.owner);
    const page = await t.page(context);
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/medlemmar`, { waitUntil: "networkidle" });
    await page.locator("#invite-email").fill(inviteeEmail);
    await page.locator("#invite-role").selectOption("editor");
    await page.getByRole("button", { name: "Skicka inbjudan" }).click();
    await page.waitForURL((u) => u.searchParams.has("invited"), { timeout: 20000 });
    t.excludes(page.url(), "mailFailed", "mejlet gick till outboxen");
    const [pending] = await t.sql("select id, membership_role from auth_tokens where email = $1 and type = 'invite' and used_at is null", [inviteeEmail]);
    t.assert(pending, "väntande inbjudan finns");
    t.equal(pending.membership_role, "editor", "rollen i inbjudan");
    const members = await t.sql("select 1 from memberships m join users u on u.id = m.user_id where u.email = $1", [inviteeEmail]);
    t.equal(members.length, 0, "medlemskapet skapas först vid accept");
  });

  await t.step("inbjudningsmejlet ligger i test-outboxen med en länk", async () => {
    state.mail = await t.waitForMail({ to: inviteeEmail, subject: /bjudit in/i, since: state.since });
    state.link = t.mailLink(state.mail, /\/invite\?token=/);
    t.includes(state.link, t.panelUrl, "länken pekar på panelen (APP_URL)");
    t.includes(state.mail.text, "E2E Testsajt", "mejlet nämner sajten");
  });

  await t.step("en anonym besökare accepterar via länken (namn + lösenord) och landar inloggad", async () => {
    const context = await t.browserContext();
    const page = await t.page(context);
    state.inviteeContext = context;
    await page.goto(state.link, { waitUntil: "networkidle" });
    t.includes(await page.locator("body").innerText(), "E2E Testsajt", "inbjudningssidan visar sajtens namn");
    await page.locator("#name").fill("Ny Redaktör");
    await page.locator("#password").fill(inviteePassword);
    await page.getByRole("button", { name: "Acceptera" }).click();
    await page.waitForURL((u) => u.pathname.startsWith("/admin"), { timeout: 20000 });
    const [m] = await t.sql(
      "select m.role from memberships m join users u on u.id = m.user_id where u.email = $1 and m.site_id = $2",
      [inviteeEmail, main.id],
    );
    t.equal(m?.role, "editor", "medlemskap som redaktör skapat");
    const [user] = await t.sql("select email_verified_at, password_hash from users where email = $1", [inviteeEmail]);
    t.assert(user.email_verified_at, "e-post bekräftad via inbjudan");
    t.assert(user.password_hash, "lösenord satt");
    const log = await t.sql("select 1 from audit_logs where site_id = $1 and action = 'members.accept'", [main.id]);
    t.assert(log.length > 0, "members.accept loggad");
  });

  await t.step("länken är engångs: den kan inte användas igen", async () => {
    const context = await t.browserContext();
    const page = await t.page(context);
    await page.goto(state.link, { waitUntil: "networkidle" });
    t.assert(page.url().includes("error=invalid") || !(await page.locator("#password").count()), "andra användningen ger ogiltig-sida, inte ett nytt formulär");
  });

  await t.step("den nya redaktören har redaktörsrättigheter: innehåll ja, ägarsidor nej, annans sajt nej", async () => {
    const session = await t.login({ email: inviteeEmail, password: inviteePassword });
    t.equal((await session.fetch(`/admin/sites/${main.id}/pages`)).status, 200, "sidor nås");
    const members = await session.fetch(`/admin/sites/${main.id}/medlemmar`);
    t.equal(members.status, 307, "medlemmar stängd");
    t.includes(members.headers.get("location"), "owner-only", "owner-only");
    const foreign = await session.fetch(`/admin/sites/${annan.id}/pages`);
    t.includes(foreign.headers.get("location") ?? "", "forbidden", "annans sajt nekas");
  });

  await t.step("medlemssidan visar den nya medlemmen och ägaren kan ta bort den", async () => {
    const context = await t.loggedInContext(accounts.owner);
    const page = await t.page(context);
    page.on("dialog", (d) => d.accept());
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/medlemmar`, { waitUntil: "networkidle" });
    t.includes(await page.locator("body").innerText(), inviteeEmail, "medlemmen listas");
    await page.getByRole("button", { name: "Ta bort Ny Redaktör" }).click();
    await t.poll(
      async () => (await t.sql("select 1 from memberships m join users u on u.id = m.user_id where u.email = $1 and m.site_id = $2", [inviteeEmail, main.id])).length === 0,
      { what: "medlemskapet borttaget" },
    );
  });
}
