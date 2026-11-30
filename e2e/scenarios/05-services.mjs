export const name = "services";
export const description = "Tjänster & priser: lägg till, ändra, dölj, ta bort";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const title = `Ny tjänst ${stamp}`;
  const state = {};

  const titles = async () => t.testids((await t.site("/tjanster")).text, "service-title");

  await t.step("kundsajten listar de två synliga tjänsterna (inte den dolda)", async () => {
    t.equal((await titles()).join("|"), "Takläggning|Fasadmålning", "tjänster");
  });

  await t.step("lägg till och fyll i en tjänst → syns på kundsajten med pris", async () => {
    state.context = await t.loggedInContext(accounts.owner);
    const page = await t.page(state.context);
    state.page = page;
    page.on("dialog", (d) => d.accept());
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/services`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Lägg till tjänst" }).first().click();
    await page.waitForLoadState("networkidle");
    const row = page.locator('form[aria-label$=": Ny tjänst"]');
    await row.waitFor();
    await row.locator('input[name="title"]').fill(title);
    await row.locator('input[name="description"]').fill("Beskrivning från e2e");
    await row.locator('input[name="price"]').fill("1 234 kr");
    await row.getByRole("button", { name: "Spara" }).click();
    const service = await t.poll(async () => (await t.sql("select id, price, visible from services where site_id = $1 and title = $2", [main.id, title]))[0], {
      what: "tjänsten sparad i databasen",
    });
    state.id = service.id;
    const api = await t.api("/content", { key: main.apiKey });
    t.equal(api.data.services.at(-1).price, "1 234 kr", "pris i API:t");
    await t.poll(async () => ((await titles()).includes(title) ? true : null), { timeout: 15000, what: "tjänsten på kundsajten" });
    const prices = t.testids((await t.site("/tjanster")).text, "service-price");
    t.equal(prices.at(-1), "1 234 kr", "pris på kundsajten");
  });

  await t.step("dölj tjänsten → försvinner från API:t och kundsajten", async () => {
    const page = state.page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/services`, { waitUntil: "networkidle" });
    const row = page.locator(`form[aria-label$="${title}"]`);
    await row.getByLabel("Synlig på sajten").uncheck();
    await row.getByRole("button", { name: "Spara" }).click();
    await t.poll(async () => (await t.sql("select visible from services where id = $1", [state.id]))[0].visible === false, { what: "tjänsten dold i databasen" });
    const api = await t.api("/content", { key: main.apiKey });
    t.excludes(JSON.stringify(api.data.services), title, "dold tjänst i API:t");
    await t.poll(async () => ((await titles()).includes(title) ? null : true), { timeout: 15000, what: "tjänsten borta från kundsajten" });
  });

  await t.step("ta bort tjänsten", async () => {
    const page = state.page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/services`, { waitUntil: "networkidle" });
    const li = page.locator("li", { has: page.locator(`form[aria-label$="${title}"]`) });
    await li.getByRole("button", { name: "Ta bort" }).click();
    await t.poll(async () => (await t.sql("select id from services where id = $1", [state.id])).length === 0, { what: "raden borta ur databasen" });
  });
}
