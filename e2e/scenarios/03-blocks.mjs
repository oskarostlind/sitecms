export const name = "blocks";
export const description = "Redigera block i panelen → värdet syns på kundsajten efter revalidate";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const heroTitleId = main.home.blocks["hero.title"];
  const subtitleId = main.home.blocks["hero.subtitle"];
  const stamp = Date.now().toString(36);
  const newTitle = `Ny rubrik ${stamp}`;
  const newSubtitle = `Ny underrubrik ${stamp}`;

  await t.step("kundsajten visar startvärdena (renderat från content-API:t)", async () => {
    const home = await t.site("/");
    t.equal(home.status, 200, "status");
    t.equal(t.testids(home.text, "hero-title")[0], "Välkommen till E2E-sajten", "rubrik");
    t.includes(home.text, "<strong>testföretaget</strong>", "richtext renderas som html");
    const about = await t.site("/om-oss");
    t.equal(t.testids(about.text, "about-title")[0], "Om oss i testläge", "om-oss-rubrik");
  });

  await t.step("kundsajten är cachad: en ändring direkt i databasen syns INTE utan webhook", async () => {
    await t.sql("update blocks set value = $1 where id = $2", ["Direkt i databasen", subtitleId]);
    await t.sleep(500);
    const home = await t.site("/");
    t.equal(
      t.testids(home.text, "hero-subtitle")[0],
      "Startvärde för underrubriken",
      "sajten ska visa gammalt värde (annars bevisar scenariot ingenting om revalidate)",
    );
  });

  const ctx = { current: null };
  await t.step("ägaren redigerar rubrik och underrubrik i sidredigeraren och sparar", async () => {
    ctx.current = await t.loggedInContext(accounts.owner);
    const page = await t.page(ctx.current);
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`, { waitUntil: "networkidle" });
    await page.locator(`[id="${heroTitleId}"]`).fill(newTitle);
    await page.locator(`[id="${subtitleId}"]`).fill(newSubtitle);
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sparat på sajten").first().waitFor();
    ctx.page = page;
  });

  await t.step("panelen skickade webhooken och kundsajten tog emot den", async () => {
    const [site] = await t.sql("select last_webhook_status, last_webhook_error from sites where id = $1", [main.id]);
    t.equal(site.last_webhook_status, "ok", `webhook-status (fel: ${site.last_webhook_error})`);
  });

  await t.step("kundsajten visar de nya värdena", async () => {
    const seen = await t.poll(
      async () => {
        const home = await t.site("/");
        return t.testids(home.text, "hero-title")[0] === newTitle && t.testids(home.text, "hero-subtitle")[0] === newSubtitle ? home : null;
      },
      { timeout: 15000, what: "nya värden på kundsajten" },
    );
    t.includes(seen.text, newTitle, "rubriken finns i HTML");
  });

  await t.step("formaterad text (richtext) i editorn → <strong>/<li> i kundsajtens html", async () => {
    const page = ctx.page;
    await page.reload({ waitUntil: "networkidle" });
    const editor = page.locator('[data-block-key="intro.body"] [contenteditable="true"]').first();
    await editor.click();
    await page.keyboard.press("Control+End");
    await page.keyboard.type(` Tillagt ${stamp}`);
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sparat på sajten").first().waitFor();
    const home = await t.poll(
      async () => {
        const res = await t.site("/");
        return t.testids(res.text, "intro")[0]?.includes(`Tillagt ${stamp}`) ? res : null;
      },
      { timeout: 15000, what: "richtext på kundsajten" },
    );
    t.includes(home.text, "<strong>testföretaget</strong>", "befintlig formatering bevaras");
    t.includes(home.text, "<li>Punkt ett</li>", "listan bevaras");
  });

  await t.step("content-API:t och aktivitetsloggen visar ändringen", async () => {
    const res = await t.api("/content", { key: main.apiKey });
    const home = res.data.pages.find((p) => p.slug === "home");
    t.equal(home.blocks.find((b) => b.key === "hero.title").value, newTitle, "API-värde");
    const log = await t.sql("select detail from audit_logs where site_id = $1 and action = 'blocks.update' order by created_at desc limit 1", [main.id]);
    t.assert(log[0]?.detail?.includes("block"), "blocks.update loggad");
  });

  await t.step("redaktören får också redigera, och ångra återställer värdet", async () => {
    const editorCtx = await t.loggedInContext(accounts.editor);
    const page = await t.page(editorCtx);
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`, { waitUntil: "networkidle" });
    await page.locator(`[id="${heroTitleId}"]`).fill("Redaktörens rubrik");
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await page.getByText("Sparat på sajten").first().waitFor();
    await page.getByLabel("Aviseringar").getByRole("button", { name: "Ångra", exact: true }).click();
    await t.poll(async () => (await t.sql("select value from blocks where id = $1", [heroTitleId]))[0].value === newTitle, { what: "ångrat värde i databasen" });
    await t.poll(async () => t.testids((await t.site("/")).text, "hero-title")[0] === newTitle, { timeout: 15000, what: "ångrat värde på kundsajten" });
  });
}
