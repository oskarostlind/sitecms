import { apiBlock, dismissToasts, setDraftModeViaUi, siteText, waitToast } from "../lib/ui.mjs";

export const name = "drafts";
export const description = "Utkastläge: spara → API oförändrat, publicera (webhook), förkasta, konflikt, direktläge + Ångra";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const subtitleId = main.home.blocks["hero.subtitle"];
  const titleId = main.home.blocks["hero.title"];
  const stamp = Date.now().toString(36);
  const editorUrl = `${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`;
  const subtitle = (opts = {}) => apiBlock(t, "hero.subtitle", { apiKey: main.apiKey, ...opts });
  const state = {};

  try {
    await t.step("ägaren slår på utkastläget under Inställningar", async () => {
      state.owner = await t.loggedInContext(accounts.owner);
      state.page = await t.page(state.owner);
      state.page.on("dialog", (d) => d.accept());
      const result = await setDraftModeViaUi(t, state.page, main.id, true);
      t.equal(result, "on", "draftmode=on i URL:en");
      t.includes(await state.page.getByTestId("draft-mode-card").innerText(), "Utkastläget är på", "bekräftelse i kortet");
      t.equal(await state.page.locator("#draftMode").isChecked(), true, "kryssrutan är ikryssad efter omladdning");
      state.liveSubtitle = (await subtitle()).value;
    });

    await t.step("Spara i utkastläge → märket \"Utkast\", API:t och kundsajten oförändrade", async () => {
      const page = state.page;
      state.draftValue = `Utkastvärde ${stamp}`;
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      await page.locator(`[id="${subtitleId}"]`).fill(state.draftValue);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      t.equal((await subtitle()).value, state.liveSubtitle, "content-API:t visar fortfarande det publicerade");
      t.equal(await siteText(t, "/", "hero-subtitle"), state.liveSubtitle, "kundsajten visar fortfarande det publicerade");
      await page.goto(`${t.panelUrl}/admin/sites/${main.id}/pages`, { waitUntil: "networkidle" });
      const badge = page.locator("a, li, tr", { hasText: "Startsida" }).getByTestId("draft-badge").first();
      t.equal((await badge.innerText()).trim(), "Utkast", "sidlistan visar märket Utkast");
    });

    await t.step("Publicera → API:t och kundsajten uppdateras (revalidate-webhook skickad)", async () => {
      const page = state.page;
      const [before] = await t.sql("select last_webhook_at from sites where id = $1", [main.id]);
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      await page.getByTestId("draft-status").filter({ hasText: "Inga opublicerade ändringar" }).waitFor();
      t.equal((await subtitle()).value, state.draftValue, "content-API:t visar utkastets värde");
      const [after] = await t.sql("select last_webhook_status, last_webhook_at, last_webhook_error from sites where id = $1", [main.id]);
      t.equal(after.last_webhook_status, "ok", `webhook-status (fel: ${after.last_webhook_error})`);
      t.assert(!before.last_webhook_at || new Date(after.last_webhook_at) > new Date(before.last_webhook_at), "webhooken skickades vid publiceringen");
      await t.poll(async () => (await siteText(t, "/", "hero-subtitle")) === state.draftValue, {
        timeout: 15000,
        what: "publicerat värde på kundsajten (bara revalidate kan ge det)",
      });
    });

    await t.step("Förkasta → fältet återgår, API:t orört, inget utkast kvar", async () => {
      const page = state.page;
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      await page.locator(`[id="${subtitleId}"]`).fill(`Ska förkastas ${stamp}`);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      await page.getByTestId("draft-discard").click();
      await waitToast(page, "Utkastet är förkastat");
      await page.getByTestId("draft-status").filter({ hasText: "Inga opublicerade ändringar" }).waitFor();
      t.equal(await page.locator(`[id="${subtitleId}"]`).inputValue(), state.draftValue, "fältet visar det publicerade igen");
      t.equal((await subtitle()).value, state.draftValue, "API:t oförändrat");
      await page.reload({ waitUntil: "networkidle" });
      t.equal(await page.locator(`[id="${subtitleId}"]`).inputValue(), state.draftValue, "efter omladdning: publicerat värde");
      t.equal((await page.getByTestId("draft-status").innerText()).trim(), "Inga opublicerade ändringar", "inget utkast efter omladdning");
    });

    await t.step("konflikt: redaktören publicerar emellan → ägaren får \"Någon annan har publicerat\" och Visa skillnad", async () => {
      const page = state.page;
      // Ägaren har redigeraren öppen (laddad mot nuvarande revision) …
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      // … medan redaktören sparar och publicerar en annan ändring.
      const editorCtx = await t.loggedInContext(accounts.editor);
      const ep = await t.page(editorCtx);
      ep.on("dialog", (d) => d.accept());
      await ep.goto(editorUrl, { waitUntil: "networkidle" });
      state.editorTitle = `Redaktörens rubrik ${stamp}`;
      await ep.locator(`[id="${titleId}"]`).fill(state.editorTitle);
      await ep.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(ep, "Utkast sparat");
      await dismissToasts(ep);
      await ep.getByTestId("draft-publish").click();
      await waitToast(ep, "Publicerat");
      t.equal((await apiBlock(t, "hero.title", { apiKey: main.apiKey })).value, state.editorTitle, "redaktörens ändring är publicerad");

      state.ownerValue = `Ägarens underrubrik ${stamp}`;
      await page.locator(`[id="${subtitleId}"]`).fill(state.ownerValue);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      const dialog = page.getByTestId("conflict-dialog");
      await dialog.getByText("Någon annan har publicerat ändringar").waitFor();
      t.equal((await subtitle()).value, state.draftValue, "inget publicerat medan konflikten visas");
      await dialog.getByTestId("conflict-diff").click();
      const items = dialog.getByTestId("change-item");
      await items.first().waitFor();
      const text = await dialog.getByTestId("change-list").innerText();
      t.includes(text, state.ownerValue, "skillnaden visar ägarens utkast");
    });

    await t.step("\"Publicera ändå\" → ägarens utkast publiceras (API + kundsajt)", async () => {
      const page = state.page;
      await page.getByTestId("conflict-force").click();
      await waitToast(page, "Publicerat");
      t.equal((await subtitle()).value, state.ownerValue, "API:t visar ägarens värde");
      await t.poll(async () => (await siteText(t, "/", "hero-subtitle")) === state.ownerValue, { timeout: 15000, what: "ägarens värde på kundsajten" });
      const revs = await t.sql(
        "select kind from content_revisions where site_id = $1 and entity_type = 'page' and entity_id = $2 order by created_at desc limit 2",
        [main.id, main.home.id],
      );
      t.equal(revs.map((r) => r.kind).join(","), "publish,publish", "två publiceringar i historiken");
    });

    await t.step("utkastläget av → Spara går live direkt och \"Ångra\" i sparraden återställer", async () => {
      const page = state.page;
      t.equal(await setDraftModeViaUi(t, page, main.id, false), "off", "draftmode=off (inga utkast kvar)");
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("draft-bar").count(), 0, "ingen utkastrad i direktläge");
      const direct = `Direkt ${stamp}`;
      await page.locator(`[id="${subtitleId}"]`).fill(direct);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await page.getByText("Sparat på sajten").first().waitFor();
      t.equal((await subtitle()).value, direct, "API:t uppdaterat direkt");
      await dismissToasts(page);
      await page.getByRole("button", { name: "Ångra", exact: true }).click();
      await t.poll(async () => (await subtitle()).value === state.ownerValue, { what: "ångrat värde i API:t" });
      await t.poll(async () => (await siteText(t, "/", "hero-subtitle")) === state.ownerValue, { timeout: 15000, what: "ångrat värde på kundsajten" });
      const drafts = await t.sql("select count(*)::int as n from content_drafts where site_id = $1", [main.id]);
      t.equal(drafts[0].n, 0, "inga utkastrader skapades i direktläge");
    });
  } finally {
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
