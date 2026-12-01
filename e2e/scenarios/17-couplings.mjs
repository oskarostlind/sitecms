import { apiRaw, dismissToasts, setDraftModeViaUi, waitToast } from "../lib/ui.mjs";

export const name = "couplings";
export const description = "Kopplingar: post × utkast × språk, radering städar utkast/översättningar, sajt med ett språk utan språkväljare";

export async function run(t) {
  const { accounts, main, annan } = t.fixtures;
  const stamp = Date.now().toString(36);
  const listUrl = `${t.panelUrl}/admin/sites/${main.id}/samlingar/medarbetare`;
  const api = (path) => t.api(path, { key: main.apiKey });
  const state = { namn: `Cecilia ${stamp}`, roll: "Målare", rollEn: `Painter ${stamp}`, rollSvDraft: `Målarmästare ${stamp}` };

  try {
    await t.step("förutsättningar: samlingen medarbetare och engelska finns (scenarierna 14 och 15)", async () => {
      const [site] = await t.sql("select locales from sites where id = $1", [main.id]);
      t.assert(site.locales.includes("en"), "huvudsajten har engelska");
      t.equal((await api("/collections/medarbetare")).status, 200, "samlingen finns");
    });

    await t.step("ny post publiceras i direktläge, sedan slås utkastläget på", async () => {
      state.ctx = await t.loggedInContext(accounts.owner);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      const page = state.page;
      await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
      await page.goto(`${listUrl}/ny`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-namn").fill(state.namn);
      await page.locator("#entry-field-roll").fill(state.roll);
      await page.getByTestId("entry-publish").click();
      await waitToast(page, "Publicerad");
      await page.waitForURL((u) => !u.pathname.endsWith("/ny"), { timeout: 20000 });
      state.id = page.url().split("/").pop().split("?")[0];
      state.slug = (await t.sql("select slug from entries where id = $1", [state.id]))[0].slug;
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).data.entry.data.roll, state.roll, "publicerad");
      t.equal(await setDraftModeViaUi(t, page, main.id, true), "on", "utkastläge på");
    });

    await t.step("engelsk översättning av posten sparas som utkast → läcker inte till ?locale=en", async () => {
      const page = state.page;
      await page.goto(`${listUrl}/${state.id}`, { waitUntil: "networkidle" });
      await page.getByTestId("locale-switcher").getByTestId("locale-option-en").click();
      await page.waitForURL((u) => u.searchParams.get("locale") === "en", { timeout: 20000 });
      await page.getByTestId("translation-editor").waitFor();
      t.includes(await page.getByTestId("translation-field-entry:roll").getByTestId("translation-reference").innerText(), state.roll, "svensk referens");
      await page.getByTestId("translation-input-entry:roll").fill(state.rollEn);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      const en = (await api(`/collections/medarbetare/${state.slug}?locale=en`)).data.entry;
      t.equal(en.data.roll, state.roll, "?locale=en lånar svenskan");
      t.assert(en.fallbackFields.includes("roll"), "roll i fallbackFields");
      t.excludes((await apiRaw(t, "/collections/medarbetare?locale=en", main.apiKey)).text, state.rollEn, "utkastet syns inte i listan");
    });

    await t.step("Publicera (engelska) → ?locale=en visar översättningen, svenskan orörd", async () => {
      const page = state.page;
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      const en = (await api(`/collections/medarbetare/${state.slug}?locale=en`)).data.entry;
      t.equal(en.data.roll, state.rollEn, "engelsk roll");
      t.assert(!en.fallbackFields.includes("roll"), "roll inte lånad");
      t.equal(en.title, state.namn, "titelfältet (oöversatt) lånas");
      const list = await api("/collections/medarbetare?locale=en");
      t.equal(list.data.locale, "en", "listan anger språket");
      t.equal(list.data.entries.find((e) => e.id === state.id).data.roll, state.rollEn, "listan på engelska");
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).data.entry.data.roll, state.roll, "utan ?locale: svenska");
    });

    await t.step("schemalagt utkast för posten publiceras av /api/cron/publish efter tiden", async () => {
      const page = state.page;
      const scheduledRoll = `Schemalagd roll ${stamp}`;
      await page.goto(`${listUrl}/${state.id}`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-roll").fill(scheduledRoll);
      await page.getByTestId("entry-save").click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      await page.getByTestId("draft-schedule").click();
      await page.getByTestId("schedule-summary").filter({ hasText: "Publiceras" }).waitFor();
      await page.getByTestId("schedule-confirm").click();
      await waitToast(page, "Publiceringen är schemalagd");
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).data.entry.data.roll, state.roll, "före tiden: oförändrat");
      // Panelen publicerar också latent vid varje sidladdning för sajten — lämna panelen (och vänta ut en
      // ev. router.refresh efter schemaläggningen) så att det är cronen som publicerar.
      await page.goto("about:blank");
      await t.sleep(500);
      await t.sql("update content_drafts set scheduled_at = now() - interval '1 minute' where site_id = $1 and entity_id = $2", [main.id, state.id]);
      const res = await fetch(`${t.panelUrl}/api/cron/publish`, { headers: { authorization: `Bearer ${t.ctx.cronSecret}` } });
      t.equal((await res.json()).published, 1, "cronen publicerade posten");
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).data.entry.data.roll, scheduledRoll, "API:t visar den schemalagda rollen");
      t.equal((await api(`/collections/medarbetare/${state.slug}?locale=en`)).data.entry.data.roll, state.rollEn, "engelskan påverkas inte");
      state.roll = scheduledRoll;
    });

    await t.step("svenskt utkast + nytt engelskt utkast på posten (inget publiceras)", async () => {
      const page = state.page;
      await page.goto(`${listUrl}/${state.id}`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-roll").fill(state.rollSvDraft);
      await page.getByTestId("entry-save").click();
      await waitToast(page, "Utkast sparat");
      await page.goto(`${listUrl}/${state.id}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-input-entry:roll").fill(`Unpublished ${stamp}`);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      const drafts = await t.sql("select locale from content_drafts where site_id = $1 and entity_type = 'entry' and entity_id = $2 order by locale", [main.id, state.id]);
      t.equal(drafts.map((d) => d.locale).join(","), ",en", "utkast på svenska ('') och engelska");
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).data.entry.data.roll, state.roll, "API:t oförändrat");
      await page.goto(listUrl, { waitUntil: "networkidle" });
      const row = page.locator(`[data-testid="collection-entry-row"][data-entry-id="${state.id}"]`);
      t.equal(await row.getByTestId("draft-badge").getAttribute("data-draft-state"), "draft", "listan visar utkastmärket");
    });

    await t.step("radera posten → utkast (alla språk) och översättningar städas, API 404 på alla språk", async () => {
      const page = state.page;
      await page.goto(`${listUrl}/${state.id}`, { waitUntil: "networkidle" });
      await page.getByTestId("entry-delete").click();
      await page.waitForURL((u) => u.pathname.endsWith("/samlingar/medarbetare"), { timeout: 20000 });
      t.equal((await api(`/collections/medarbetare/${state.slug}`)).status, 404, "404 utan språk");
      t.equal((await api(`/collections/medarbetare/${state.slug}?locale=en`)).status, 404, "404 på engelska");
      const left = await t.sql(
        `select (select count(*)::int from content_drafts where site_id = $1 and entity_id = $2) as drafts,
                (select count(*)::int from content_translations where site_id = $1 and entity_id = $2) as translations,
                (select count(*)::int from publish_requests where site_id = $1 and entity_id = $2) as requests,
                (select count(*)::int from content_revisions where site_id = $1 and entity_id = $2) as revisions`,
        [main.id, state.id],
      );
      t.equal(left[0].drafts, 0, "inga utkast kvar");
      t.equal(left[0].translations, 0, "inga översättningar kvar");
      t.equal(left[0].requests, 0, "inga publiceringsbegäranden kvar");
      t.assert(left[0].revisions > 0, "revisionerna ligger kvar (historik)");
      t.excludes((await apiRaw(t, "/collections/medarbetare?locale=en", main.apiKey)).text, state.rollEn, "översättningen borta ur listan");
    });

    await t.step("sajt med ett språk: ingen språkväljare och ingen menyrad Översättningar", async () => {
      const [site] = await t.sql("select locales from sites where id = $1", [annan.id]);
      t.equal(site.locales.length, 1, "annan sajt har ett språk");
      const [page0] = await t.sql("select id from pages where site_id = $1 and slug = 'home'", [annan.id]);
      const ctx = await t.loggedInContext(accounts.annanOwner);
      const page = await t.page(ctx);
      await page.goto(`${t.panelUrl}/admin/sites/${annan.id}/pages/${page0.id}`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Spara hela sidan" }).waitFor();
      t.equal(await page.getByTestId("locale-switcher").count(), 0, "ingen språkväljare i sidredigeraren");
      const nav = await page.getByRole("navigation", { name: "Sajtmeny" }).first().getByRole("link").allInnerTexts();
      t.assert(!nav.map((s) => s.trim()).includes("Översättningar"), "menyn saknar Översättningar");
      await page.goto(`${t.panelUrl}/admin/sites/${annan.id}/pages/${page0.id}?locale=en`, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("translation-editor").count(), 0, "?locale=en ger ingen översättningsvy (okänt språk → standardspråket)");
      // Huvudsajten (två språk) har däremot väljaren.
      const mainPage = await t.page(state.ctx);
      await mainPage.goto(`${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`, { waitUntil: "networkidle" });
      t.equal(await mainPage.getByTestId("locale-switcher").count(), 1, "huvudsajten: språkväljaren finns");
    });
  } finally {
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
