export const name = "posts";
export const description = "Skapa + publicera inlägg → syns i API och på kundsajten";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const title = `Testinlägg ${stamp}`;
  const slug = `testinlagg-${stamp}`;
  const state = {};

  await t.step("nytt inlägg skapas som utkast (ej publicerat) i panelen", async () => {
    state.context = await t.loggedInContext(accounts.owner);
    const page = await t.page(state.context);
    state.page = page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/posts/new`, { waitUntil: "networkidle" });
    await page.locator("#title").fill(title);
    await page.locator("#excerpt").fill(`Utdrag ${stamp}`);
    await page.locator('[contenteditable="true"]').first().click();
    await page.keyboard.type(`Brödtext ${stamp}`);
    await page.locator("form:has(input[name=title]) button[type=submit]").click();
    await page.waitForURL((u) => /\/posts$/.test(u.pathname), { timeout: 20000 });
    const [row] = await t.sql("select id, published, slug from posts where site_id = $1 and title = $2", [main.id, title]);
    t.assert(row, "inlägget finns i databasen");
    t.equal(row.published, false, "oublicerat");
    t.equal(row.slug, slug, "slug genererad från titeln");
    state.id = row.id;
  });

  await t.step("utkastet syns varken i API:t eller på kundsajten", async () => {
    const api = await t.api("/posts", { key: main.apiKey });
    t.excludes(JSON.stringify(api.data), title, "API:t listar inte utkastet");
    t.equal((await t.api(`/posts/${slug}`, { key: main.apiKey })).status, 404, "…och ger 404 för det");
    const list = await t.site("/nyheter");
    t.excludes(list.text, title, "kundsajten listar inte utkastet");
  });

  await t.step("publicera → inlägget syns i API:t", async () => {
    const page = state.page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/posts/${state.id}`, { waitUntil: "networkidle" });
    await page.getByLabel("Publicerad").check();
    await page.locator("form:has(input[name=title]) button[type=submit]").click();
    await page.waitForURL((u) => /\/posts$/.test(u.pathname), { timeout: 20000 });
    const api = await t.api(`/posts/${slug}`, { key: main.apiKey });
    t.equal(api.status, 200, "status för publicerat inlägg");
    t.equal(api.data.post.title, title, "titel i API:t");
    t.includes(api.data.post.bodyHtml, `Brödtext ${stamp}`, "brödtext i API:t");
    const list = await t.api("/posts", { key: main.apiKey });
    t.equal(list.data.posts[0].slug, slug, "nyast först i listan");
  });

  await t.step("…och på kundsajten (lista + detaljsida) efter revalidate", async () => {
    const listed = await t.poll(async () => ((await t.site("/nyheter")).text.includes(title) ? true : null), {
      timeout: 15000,
      what: "inlägget i kundsajtens lista",
    });
    t.assert(listed, "listad");
    const detail = await t.poll(
      async () => {
        const res = await t.site(`/nyheter/${slug}`);
        return res.status === 200 ? res : null;
      },
      { timeout: 15000, what: "kundsajtens detaljsida" },
    );
    t.equal(t.testids(detail.text, "post-heading")[0], title, "rubrik på detaljsidan");
    t.includes(detail.text, `Brödtext ${stamp}`, "brödtext på detaljsidan");
  });

  await t.step("avpublicera → försvinner från API:t och kundsajten", async () => {
    const page = state.page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/posts/${state.id}`, { waitUntil: "networkidle" });
    await page.getByLabel("Publicerad").uncheck();
    await page.locator("form:has(input[name=title]) button[type=submit]").click();
    await page.waitForURL((u) => /\/posts$/.test(u.pathname), { timeout: 20000 });
    t.equal((await t.api(`/posts/${slug}`, { key: main.apiKey })).status, 404, "API ger 404");
    await t.poll(async () => ((await t.site("/nyheter")).text.includes(title) ? null : true), { timeout: 15000, what: "inlägget borta från kundsajten" });
  });
}
