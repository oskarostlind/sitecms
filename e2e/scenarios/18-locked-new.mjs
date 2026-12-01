import { apiAt, apiBlock, captureServerAction, dismissToasts, replayServerAction, waitToast } from "../lib/ui.mjs";

export const name = "locked-new";
export const description = "Låst sajt × release 1.0: publicera, poster, översättningar, roller och språk blockeras — API:t svarar";

export async function run(t) {
  const { accounts, last } = t.fixtures;
  const stamp = Date.now().toString(36);
  const base = `${t.panelUrl}/admin/sites/${last.id}`;
  const heroId = last.home.blocks["hero.title"];
  const setStatus = (status) => t.sql("update billing_accounts set status = $1, updated_at = now() where user_id = $2", [status, accounts.lastOwner.id]);
  const api = (path) => t.api(path, { key: last.apiKey });
  const state = {};

  try {
    await t.step("förberedelse (olåst): utkastläge, engelska, samling via schema-sync v2, publicerad post, sidutkast", async () => {
      await setStatus("active");
      await t.sql("update sites set draft_mode = true, locales = '{sv,en}' where id = $1", [last.id]);
      const sync = await api("/schema");
      t.equal(sync.status, 200, "GET /schema");
      const res = await t.api("/schema", {
        key: last.apiKey,
        method: "POST",
        json: {
          version: 2,
          pages: [{ slug: "home", title: "Startsida", blocks: [{ key: "hero.title", label: "Rubrik" }] }],
          collections: [
            { key: "projekt", label: "Projekt", titleField: "namn", slug: true, fields: [{ key: "namn", type: "text", required: true }, { key: "plats", type: "text" }] },
          ],
        },
      });
      t.equal(res.status, 200, `POST /schema v2 (${JSON.stringify(res.data)})`);
      t.equal(res.data.collections.created, 1, "samlingen skapad");

      state.ctx = await t.loggedInContext(accounts.lastOwner);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      const page = state.page;
      await page.goto(`${base}/samlingar/projekt/ny`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-namn").fill(`Bygget ${stamp}`);
      await page.locator("#entry-field-plats").fill("Luleå");
      await page.getByTestId("entry-save").click();
      await page.waitForURL((u) => !u.pathname.endsWith("/ny"), { timeout: 20000 });
      state.entryId = page.url().split("/").pop().split("?")[0];
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      state.entrySlug = (await t.sql("select slug, published from entries where id = $1", [state.entryId]))[0].slug;
      t.equal((await api(`/collections/projekt/${state.entrySlug}`)).status, 200, "posten är publicerad");

      state.liveHero = (await apiBlock(t, "hero.title", { apiKey: last.apiKey })).value;
      await page.goto(`${base}/pages/${last.home.id}`, { waitUntil: "networkidle" });
      await page.locator(`[id="${heroId}"]`).fill(`Utkast på låst ${stamp}`);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      // Publiceringsanropet fångas (släpps inte iväg) för att skickas igen när sajten är låst.
      state.publishAction = await captureServerAction(page, () => page.getByTestId("draft-publish").click());
    });

    await t.step("trial slut: provperioden passerad och inget abonnemang → panelen visar låst-banner", async () => {
      await t.sql(
        "update billing_accounts set status = 'trialing', trial_ends_at = now() - interval '1 day', current_period_end = null, updated_at = now() where user_id = $1",
        [accounts.lastOwner.id],
      );
      const page = state.page;
      await page.goto(base, { waitUntil: "networkidle" });
      t.includes(await page.locator("body").innerText(), "panelen är låst", "låst-banner");
    });

    await t.step("Publicera: knappen är avstängd och samma server action nekas (utkastet ligger kvar)", async () => {
      const page = state.page;
      await page.goto(`${base}/pages/${last.home.id}`, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("draft-publish").isDisabled(), true, "Publicera avstängd");
      const session = await t.login(accounts.lastOwner);
      const res = await replayServerAction(t, session, state.publishAction);
      t.includes(res.text, "låst", "svaret säger att sajten är låst");
      t.equal((await apiBlock(t, "hero.title", { apiKey: last.apiKey })).value, state.liveHero, "API:t oförändrat");
      t.equal((await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_id = $2", [last.id, last.home.id]))[0].n, 1, "utkastet finns kvar");
    });

    await t.step("poster: ändra och spara nekas, ny post skapas inte", async () => {
      const page = state.page;
      await page.goto(`${base}/samlingar/projekt/${state.entryId}`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-plats").fill("Kiruna");
      await page.getByTestId("entry-save").click();
      await waitToast(page, "Sajten är låst");
      t.equal((await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_id = $2", [last.id, state.entryId]))[0].n, 0, "inget utkast");
      await page.goto(`${base}/samlingar/projekt/ny`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-namn").fill(`Nekas ${stamp}`);
      await page.getByTestId("entry-save").click();
      await waitToast(page, "Sajten är låst");
      t.equal((await t.sql("select count(*)::int as n from entries where site_id = $1 and data->>'namn' = $2", [last.id, `Nekas ${stamp}`]))[0].n, 0, "ingen ny post");
    });

    await t.step("översättning: Spara (engelska) nekas med ?error=locked", async () => {
      const page = state.page;
      await page.goto(`${base}/pages/${last.home.id}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-input-block:hero.title").fill(`Locked ${stamp}`);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
      const n = await t.sql("select (select count(*)::int from content_drafts where site_id = $1 and locale = 'en') + (select count(*)::int from content_translations where site_id = $1) as n", [last.id]);
      t.equal(n[0].n, 0, "varken utkast eller översättning sparad");
    });

    await t.step("roller och språk (ägarsaker): skapa roll och lägga till språk nekas", async () => {
      const page = state.page;
      await page.goto(`${base}/roller/ny`, { waitUntil: "networkidle" });
      await page.locator("#role-name").fill(`Låst roll ${stamp}`);
      await page.locator("#perm-posts-edit").check();
      await page.locator("#perm-content-publish").check();
      await page.getByRole("button", { name: "Skapa rollen" }).click();
      await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
      t.equal((await t.sql("select count(*)::int as n from site_roles where site_id = $1", [last.id]))[0].n, 0, "ingen roll skapad");
      await page.goto(`${base}/installningar#sprak`, { waitUntil: "networkidle" });
      await page.locator("#newLocale").fill("fi");
      await page.getByTestId("locale-add-form").getByRole("button", { name: "Lägg till språk" }).click();
      await page.waitForURL((u) => u.searchParams.get("error") === "locked", { timeout: 20000 });
      const [site] = await t.sql("select locales from sites where id = $1", [last.id]);
      t.equal(site.locales.join(","), "sv,en", "språken oförändrade");
    });

    await t.step("API:t svarar på den låsta sajten (content, ?locale=en, collections, post)", async () => {
      t.equal((await api("/content")).status, 200, "content");
      const en = await api("/content?locale=en");
      t.equal(en.status, 200, "content?locale=en");
      t.equal(en.data.locale, "en", "språket i svaret");
      t.equal((await api("/collections")).status, 200, "collections");
      const list = await api("/collections/projekt");
      t.equal(list.status, 200, "collections/projekt");
      t.equal(list.data.entries[0].data.plats, "Luleå", "posten levereras oförändrad");
      t.equal((await apiAt(t, `/api/v1/sites/${last.slug}/collections/projekt/${state.entrySlug}`, last.apiKey)).status, 200, "post via /sites/<slug>");
    });

    await t.step("abonnemanget aktivt igen → samma Publicera fungerar", async () => {
      await setStatus("active");
      const page = state.page;
      await page.goto(`${base}/pages/${last.home.id}`, { waitUntil: "networkidle" });
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      t.equal((await apiBlock(t, "hero.title", { apiKey: last.apiKey })).value, `Utkast på låst ${stamp}`, "publicerat efter upplåsning");
    });
  } finally {
    await setStatus("active");
    await t.sql("delete from content_drafts where site_id = $1", [last.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [last.id]);
  }
}
