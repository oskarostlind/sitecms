export const name = "locked";
export const description = "Låst sajt (betalstatus i databasen): skrivning nekas, content-API svarar";

const QUOTE = {
  name: "Test Testsson",
  phone: "070-123 45 67",
  email: "kund@example.com",
  jobType: "Takbyte",
  description: "Vi vill ha offert på ett nytt tak.",
  consent: true,
};

export async function run(t) {
  const { accounts, last } = t.fixtures;
  const heroId = last.home.blocks["hero.title"];
  const setStatus = (status) =>
    t.sql("update billing_accounts set status = $1, updated_at = now() where user_id = $2", [status, accounts.lastOwner.id]);
  const hero = async () => (await t.sql("select value from blocks where id = $1", [heroId]))[0].value;
  const state = {};

  await t.step("utgångsläge: betalkontot är aktivt och sajten går att redigera", async () => {
    await setStatus("active");
    const [row] = await t.sql("select status from billing_accounts where user_id = $1", [accounts.lastOwner.id]);
    t.equal(row.status, "active", "betalstatus");
    const context = await t.loggedInContext(accounts.lastOwner);
    const page = await t.page(context);
    state.context = context;
    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/pages/${last.home.id}`, { waitUntil: "networkidle" });
    await page.locator(`[id="${heroId}"]`).fill("Sparat medan sajten var olåst");
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sparat på sajten").first().waitFor();
    t.equal(await hero(), "Sparat medan sajten var olåst", "värdet sparat");
  });

  await t.step("betalstatus sätts till avslutad direkt i databasen → panelen visar låst-banner", async () => {
    await setStatus("canceled");
    const session = await t.login(accounts.lastOwner);
    const page = await session.text(`/admin/sites/${last.id}`);
    t.equal(page.status, 200, "läsning fungerar fortfarande på en låst sajt");
    t.includes(page.text, "panelen är låst", "banner om låst panel");
  });

  await t.step("skrivning i sidredigeraren nekas och värdet är oförändrat", async () => {
    const page = await t.page(state.context);
    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/pages/${last.home.id}`, { waitUntil: "networkidle" });
    await page.locator(`[id="${heroId}"]`).fill("Det här ska inte sparas");
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sajten är låst").first().waitFor();
    t.equal(await hero(), "Sparat medan sajten var olåst", "databasen är orörd");
  });

  await t.step("server actions (tjänst, inlägg, medlem, nyckel) nekas med ?error=locked", async () => {
    const page = await t.page(state.context);
    page.on("dialog", (d) => d.accept());

    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/services`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Lägg till tjänst" }).first().click();
    await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
    t.equal((await t.sql("select count(*)::int as n from services where site_id = $1", [last.id]))[0].n, 0, "ingen tjänst skapad");

    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/posts/new`, { waitUntil: "networkidle" });
    await page.locator("#title").fill("Nekas på låst sajt");
    await page.locator("form:has(input[name=title]) button[type=submit]").click();
    await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
    t.equal((await t.sql("select count(*)::int as n from posts where site_id = $1 and title like 'Nekas på låst sajt%'", [last.id]))[0].n, 0, "inget inlägg skapat");

    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/medlemmar`, { waitUntil: "networkidle" });
    await page.locator("#invite-email").fill("nekas@e2e.test");
    await page.getByRole("button", { name: "Skicka inbjudan" }).click();
    await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
    t.equal((await t.sql("select count(*)::int as n from auth_tokens where email = 'nekas@e2e.test'"))[0].n, 0, "ingen inbjudan skapad");
  });

  await t.step("content-API:t lever på den låsta sajten (content, posts, health)", async () => {
    const content = await t.api("/content", { key: last.apiKey });
    t.equal(content.status, 200, "content");
    t.includes(JSON.stringify(content.data), "Sparat medan sajten var olåst", "senast sparade innehållet levereras");
    const posts = await t.api("/posts", { key: last.apiKey });
    t.equal(posts.status, 200, "posts");
    t.equal(posts.data.posts.length, 1, "publicerat inlägg levereras");
    t.equal((await t.api("/health", { key: last.apiKey })).status, 200, "health");
  });

  await t.step("offertförfrågningar tas fortfarande emot (besökares förfrågningar tappas aldrig)", async () => {
    const count = async () => (await t.sql("select count(*)::int as n from quote_requests where site_id = $1", [last.id]))[0].n;
    const before = await count();
    const res = await t.api("/quote-requests", { key: last.apiKey, method: "POST", json: QUOTE });
    t.equal(res.status, 201, `POST /quote-requests (fick ${JSON.stringify(res.data)})`);
    t.equal(await count(), before + 1, "förfrågan sparad");
  });

  await t.step("schema-sync på låst sajt svarar 200 { ok, locked } och skriver inget (CLI-bygget bryts aldrig)", async () => {
    const res = await t.api("/schema", {
      key: last.apiKey,
      method: "POST",
      json: { version: 1, pages: [{ slug: "ny-sida", title: "Ny sida", blocks: [{ key: "a.b" }] }] },
    });
    t.equal(res.status, 200, "status");
    t.equal(res.data.ok, true, "ok");
    t.equal(res.data.locked, true, "locked");
    t.equal((await t.sql("select count(*)::int as n from pages where site_id = $1 and slug = 'ny-sida'", [last.id]))[0].n, 0, "ingen sida skapad");
  });

  await t.step("säkerhetsventilen: att ta bort åtkomst går även på en låst sajt", async () => {
    const [{ id: keyId }] = await t.sql("insert into api_keys (site_id, key_hash, key_hint, name) values ($1, $2, 'abcd', 'Slängnyckel') returning id", [
      last.id,
      `e2e-hash-${Date.now()}`,
    ]);
    const context = state.context;
    const page = await t.page(context);
    page.on("dialog", (d) => d.accept());
    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/integration`, { waitUntil: "networkidle" });
    await page.locator("tr", { hasText: "Slängnyckel" }).getByRole("button", { name: "Ta bort" }).click();
    await t.poll(async () => (await t.sql("select 1 from api_keys where id = $1", [keyId])).length === 0, { what: "nyckeln borttagen" });
  });

  await t.step("betalstatus tillbaka till aktiv → skrivning fungerar igen", async () => {
    await setStatus("active");
    const page = await t.page(state.context);
    await page.goto(`${t.panelUrl}/admin/sites/${last.id}/pages/${last.home.id}`, { waitUntil: "networkidle" });
    await page.locator(`[id="${heroId}"]`).fill("Sparat efter upplåsning");
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sparat på sajten").first().waitFor();
    t.equal(await hero(), "Sparat efter upplåsning", "värdet sparat efter upplåsning");
  });
}
