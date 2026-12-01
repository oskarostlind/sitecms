export const name = "seo";
export const description = "SEO-titel och -beskrivning → <title>/<meta> på kundsajten";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const title = `SEO ${stamp} | E2E`;
  const description = `Beskrivning ${stamp} för sökmotorer`;

  const head = async () => {
    const html = (await t.site("/")).text;
    return {
      title: html.match(/<title>([^<]*)<\/title>/)?.[1],
      description: html.match(/<meta name="description" content="([^"]*)"/)?.[1],
    };
  };

  await t.step("kundsajtens <title> och <meta description> kommer från sitecms SEO-fält", async () => {
    const api = await t.api("/content", { key: main.apiKey });
    const entry = api.data.seo.find((s) => s.pageSlug === "home");
    t.assert(entry?.title, "seed lade in en SEO-titel");
    const seen = await head();
    t.equal(seen.title, entry.title, "title");
    t.equal(seen.description, entry.description, "description");
  });

  await t.step("ändra SEO i panelen → API:t och kundsajtens <head> följer", async () => {
    const context = await t.loggedInContext(accounts.owner);
    const page = await t.page(context);
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/seo/${main.seoHomeId}`, { waitUntil: "networkidle" });
    await page.locator("#title").fill(title);
    await page.locator("#description").fill(description);
    await page.getByRole("button", { name: "Spara", exact: true }).click();
    await t.poll(async () => (await t.sql("select title from seo_meta where id = $1", [main.seoHomeId]))[0].title === title, { what: "SEO sparad i databasen" });
    const api = await t.api("/content", { key: main.apiKey });
    const entry = api.data.seo.find((s) => s.pageSlug === "home");
    t.equal(entry.title, title, "title i API:t");
    t.equal(entry.description, description, "description i API:t");
    await t.poll(async () => ((await head()).title === title ? true : null), { timeout: 15000, what: "ny <title> på kundsajten" });
    t.equal((await head()).description, description, "meta description på kundsajten");
  });

  await t.step("SEO-listan i panelen visar sidan, och annan kunds SEO är oåtkomlig", async () => {
    const session = await t.login(accounts.owner);
    const own = await session.text(`/admin/sites/${main.id}/seo`);
    t.equal(own.status, 200, "egen SEO-sida");
    const foreign = await session.fetch(`/admin/sites/${t.fixtures.annan.id}/seo`);
    t.assert(foreign.status >= 300, `annans SEO-sida ska nekas (fick ${foreign.status})`);
  });
}
