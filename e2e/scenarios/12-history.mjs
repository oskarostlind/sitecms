import { apiBlock, dismissToasts, setDraftModeViaUi, waitToast } from "../lib/ui.mjs";

export const name = "history";
export const description = "Versionshistorik: lista, fältvis jämförelse, Återställ (direkt och som utkast) → API visar gamla värdet";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const subtitleId = main.home.blocks["hero.subtitle"];
  const stamp = Date.now().toString(36);
  const editorUrl = `${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`;
  const subtitle = async () => (await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value;
  const state = { a: `Version A ${stamp}`, b: `Version B ${stamp}` };

  try {
    await t.step("två sparningar i direktläge ger två versioner", async () => {
      await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
      state.ctx = await t.loggedInContext(accounts.owner);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      const page = state.page;
      for (const value of [state.a, state.b]) {
        await page.goto(editorUrl, { waitUntil: "networkidle" });
        await page.locator(`[id="${subtitleId}"]`).fill(value);
        await page.getByRole("button", { name: "Spara hela sidan" }).click();
        await page.getByText("Sparat på sajten").first().waitFor();
        await dismissToasts(page);
      }
      t.equal(await subtitle(), state.b, "API:t visar senaste versionen");
    });

    await t.step("Historik-knappen → listan visar versionerna (typ, vem) med senaste markerad \"Nu\"", async () => {
      const page = state.page;
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      await page.getByTestId("history-link").first().click();
      await page.waitForURL((u) => u.pathname.endsWith("/historik"), { timeout: 20000 });
      const items = page.getByTestId("history-item");
      t.assert((await items.count()) >= 2, "minst två versioner listas");
      const first = await items.nth(0).innerText();
      t.includes(first, "Nu", "senaste versionen är markerad Nu");
      t.includes(first, accounts.owner.email, "vem som sparade");
      t.equal(await items.nth(0).getAttribute("data-kind"), "direct", "typ: direkt sparning");
      t.includes(await page.getByTestId("history-list").innerText(), "Sparad", "typen visas i klartext");
      t.equal(await page.getByTestId("history-restore").count(), 0, "senaste versionen kan inte återställas (den är redan publicerad)");
    });

    await t.step("välj föregående version → fältvis jämförelse \"Publicerat nu\" → \"Den här versionen\"", async () => {
      const page = state.page;
      await page.getByTestId("history-item").nth(1).click();
      await page.waitForURL((u) => u.searchParams.has("version"), { timeout: 20000 });
      const item = page.locator('[data-testid="change-item"][data-field="hero.subtitle"]');
      await item.waitFor();
      const text = await item.innerText();
      t.includes(text, "Underrubrik", "fältets namn (blockets etikett)");
      t.includes(text, state.b, "publicerat nu = B");
      t.includes(text, state.a, "den här versionen = A");
      t.equal(await page.getByTestId("change-item").count(), 1, "bara det ändrade fältet listas");
    });

    await t.step("\"Återställ den här versionen\" (direktläge) → API:t och kundsajten visar A, ny revision restore", async () => {
      const page = state.page;
      await page.getByTestId("history-restore").click();
      await page.waitForURL((u) => u.searchParams.get("restored") === "direct", { timeout: 20000 });
      t.includes(await page.locator("body").innerText(), "Versionen är återställd", "bekräftelse i historiken");
      t.equal(await subtitle(), state.a, "API:t visar den återställda versionen");
      await t.poll(async () => t.testids((await t.site("/")).text, "hero-subtitle")[0] === state.a, { timeout: 15000, what: "A på kundsajten" });
      t.equal(await page.getByTestId("history-item").nth(0).getAttribute("data-kind"), "restore", "översta versionen är en återställning");
    });

    await t.step("inlägg i utkastläge: Återställ blir ett utkast som syns först efter Publicera", async () => {
      const page = state.page;
      t.equal(await setDraftModeViaUi(t, page, main.id, true), "on", "utkastläge på");
      const postUrl = `${t.panelUrl}/admin/sites/${main.id}/posts/${main.posts.published}`;
      const api = async () => (await t.api("/posts/valkommen", { key: main.apiKey })).data.post.title;
      state.postTitle = await api();
      const newTitle = `Ny titel ${stamp}`;
      await page.goto(postUrl, { waitUntil: "networkidle" });
      await page.locator("#title").fill(newTitle);
      await page.locator("form:has(input[name=title]) button[type=submit]").click();
      await page.waitForURL((u) => u.searchParams.has("draftsaved"), { timeout: 20000 });
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      await t.poll(async () => (await api()) === newTitle, { what: "ny titel i API:t" });

      await page.getByTestId("history-link").first().click();
      await page.waitForURL((u) => u.pathname.endsWith("/historik"), { timeout: 20000 });
      await page.getByTestId("history-item").nth(1).click();
      await page.waitForURL((u) => u.searchParams.has("version"), { timeout: 20000 });
      const diff = await page.locator('[data-testid="change-item"][data-field="title"]').innerText();
      t.includes(diff, state.postTitle, "jämförelsen visar den gamla titeln");
      await page.getByTestId("history-restore").click();
      await page.waitForURL((u) => u.searchParams.get("restored") === "draft", { timeout: 20000 });
      t.includes(await page.locator("body").innerText(), "Versionen är återställd som utkast", "återställd som utkast");
      t.equal(await api(), newTitle, "API:t oförändrat tills utkastet publiceras");

      await page.getByRole("link", { name: "Gå till utkastet" }).click();
      await page.waitForURL((u) => u.pathname.endsWith(`/posts/${main.posts.published}`), { timeout: 20000 });
      t.equal(await page.locator("#title").inputValue(), state.postTitle, "redigeraren visar den återställda titeln");
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      await t.poll(async () => (await api()) === state.postTitle, { what: "gamla titeln i API:t efter publicering" });
    });
  } finally {
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
