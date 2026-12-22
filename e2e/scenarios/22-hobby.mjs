export const name = "hobby";
export const description = "Gratisnivån Hobby: en sajt och ensam medlem redigerar gratis, inbjudan nekas, en medlem till låser";

export async function run(t) {
  const { accounts, annan, editor } = { ...t.fixtures, editor: t.fixtures.accounts.editor };
  const owner = accounts.annanOwner;
  const base = `${t.panelUrl}/admin/sites/${annan.id}`;
  const setStatus = (status) => t.sql("update billing_accounts set status = $1, updated_at = now() where user_id = $2", [status, owner.id]);
  const invites = async () => (await t.sql("select count(*)::int as n from auth_tokens where email = 'hobby@e2e.test'"))[0].n;

  try {
    await setStatus("trialing"); // provperioden är passerad i seeden
    const context = await t.loggedInContext(owner);
    const page = await t.page(context);

    await t.step("provperioden slut, en sajt, ensam → Hobby och inget lås", async () => {
      await page.goto(`${t.panelUrl}/admin/abonnemang`, { waitUntil: "networkidle" });
      t.includes(await page.locator("main").innerText(), "gratis för en sajt så länge ingen annan är medlem", "Hobby visas");
      const overview = await (await t.login(owner)).text(`/admin/sites/${annan.id}`);
      t.equal(overview.text.includes("panelen är låst"), false, "ingen låst-banner");
    });

    await t.step("tjänst går att skapa", async () => {
      await page.goto(`${base}/services`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Lägg till tjänst" }).first().click();
      await t.poll(async () => (await t.sql("select count(*)::int as n from services where site_id = $1", [annan.id]))[0].n === 1, { what: "tjänsten skapad" });
    });

    await t.step("inbjudan nekas med förklaring", async () => {
      await page.goto(`${base}/medlemmar`, { waitUntil: "networkidle" });
      await page.locator("#invite-email").fill("hobby@e2e.test");
      await page.getByRole("button", { name: "Skicka inbjudan" }).click();
      await page.waitForURL((u) => u.searchParams.get("error") === "hobby-solo", { timeout: 20000 });
      t.equal(await invites(), 0, "ingen inbjudan skapad");
    });

    await t.step("en andra sajt nekas", async () => {
      await page.goto(`${t.panelUrl}/admin/sites/new`, { waitUntil: "networkidle" });
      await page.locator("input[name=name]").fill("Andra hobbysajten");
      await page.locator("form:has(input[name=name]) button[type=submit]").click();
      await page.waitForURL((u) => u.searchParams.get("error") === "site-limit", { timeout: 20000 });
    });

    await t.step("en medlem till → låst; borttagen → upplåst", async () => {
      await t.sql("insert into memberships (user_id, site_id, role) values ($1, $2, 'editor')", [editor.id, annan.id]);
      const session = await t.login(owner);
      t.includes((await session.text(`/admin/sites/${annan.id}`)).text, "panelen är låst", "låst med två medlemmar");
      await t.sql("delete from memberships where user_id = $1 and site_id = $2", [editor.id, annan.id]);
      t.equal((await session.text(`/admin/sites/${annan.id}`)).text.includes("panelen är låst"), false, "upplåst igen");
    });
  } finally {
    await t.sql("delete from memberships where user_id = $1 and site_id = $2", [editor.id, annan.id]);
    await t.sql("delete from services where site_id = $1", [annan.id]);
    await setStatus("active");
  }
}
