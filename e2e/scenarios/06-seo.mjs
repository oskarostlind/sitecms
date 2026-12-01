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

  await t.step("ny sajt utan sparad poäng: översikten och Dina sajter visar innehållspoängen direkt", async () => {
    // Som createSite: sajt + ägarskap + startsida, ingen rad i seo_scores.
    const [owner] = await t.sql("select id from users where email = $1", [accounts.owner.email]);
    const [site] = await t.sql(
      "insert into sites (name, slug, created_by_user_id, draft_mode) values ($1, $2, $3, true) returning id",
      [`Ny SEO ${stamp}`, `ny-seo-${stamp}`, owner.id],
    );
    try {
      await t.sql("insert into memberships (user_id, site_id, role) values ($1, $2, 'owner')", [owner.id, site.id]);
      await t.sql("insert into pages (site_id, slug, title, sort_order) values ($1, 'home', 'Startsida', 0)", [site.id]);
      const session = await t.login(accounts.owner);
      const overview = (await session.text(`/admin/sites/${site.id}`)).text;
      t.includes(overview, "Bara innehåll · Google mäts i natt", "översiktens poängkort");
      t.excludes(overview, "Beräknas i natt", "inget streck i väntan på cronen");
      const list = (await session.text("/admin?list=1")).text;
      t.assert(/SEO-poäng \d+ av 100/.test(list), "Dina sajter visar poäng");
      t.excludes(list, "Ingen SEO-poäng beräknad ännu", "ingen av ägarens sajter visar SEO –");
      const rows = await t.sql("select count(*)::int as n from seo_scores where site_id = $1", [site.id]);
      t.equal(rows[0].n, 0, "ingen rad skrevs (poängen räknas direkt)");
    } finally {
      await t.sql("delete from sites where id = $1", [site.id]);
    }
  });
}
