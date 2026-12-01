import { apiBlock, apiRaw, dismissToasts, setDraftModeViaUi, siteText, waitToast } from "../lib/ui.mjs";

export const name = "locales";
export const description = "Språk: lägg till engelska, språkväljare, översättning som utkast (läcker inte), publicera, fallback, 400, preview på valt språk";

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const editorUrl = `${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`;
  const postUrl = `${t.panelUrl}/admin/sites/${main.id}/posts/${main.posts.published}`;
  const block = (key, query = "") => apiBlock(t, key, { apiKey: main.apiKey, query });
  const state = { enTitle: `Welcome ${stamp}`, enDraft: `English draft ${stamp}`, enPostTitle: `Hello blog ${stamp}` };
  const GOLDEN_PATHS = ["/content", "/posts", "/posts/valkommen", "/collections", "/collections/medarbetare"];

  const panelPort = new URL(t.panelUrl).port;
  const sitePort = new URL(t.siteUrl).port;
  const panelBrowser = `http://panel.e2e.localhost:${panelPort}`;
  const siteBrowser = `http://site.e2e.localhost:${sitePort}`;
  const [{ preview_url: originalPreviewUrl }] = await t.sql("select preview_url from sites where id = $1", [main.id]);

  try {
    await t.step("före: svaren utan ?locale sparas som byte-referens; ett språk → ingen språkväljare", async () => {
      state.golden = {};
      for (const path of GOLDEN_PATHS) state.golden[path] = (await apiRaw(t, path, main.apiKey)).text;
      state.ctx = await t.loggedInContext(accounts.owner);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      const [site] = await t.sql("select locales from sites where id = $1", [main.id]);
      if (site.locales.length === 1) {
        await state.page.goto(editorUrl, { waitUntil: "networkidle" });
        t.equal(await state.page.getByTestId("locale-switcher").count(), 0, "sajt med ett språk: ingen språkväljare");
      }
    });

    await t.step("ägaren lägger till engelska under Inställningar → Språk", async () => {
      const page = state.page;
      await page.goto(`${t.panelUrl}/admin/sites/${main.id}/installningar#sprak`, { waitUntil: "networkidle" });
      if ((await page.getByTestId("locale-row-en").count()) === 0) {
        await page.locator("#newLocale").fill("en");
        await page.getByTestId("locale-add-form").getByRole("button", { name: "Lägg till språk" }).click();
        await page.getByTestId("locale-row-en").waitFor();
      }
      const [site] = await t.sql("select locales, default_locale from sites where id = $1", [main.id]);
      t.equal(site.default_locale, "sv", "standardspråket är kvar");
      t.assert(site.locales.includes("en"), "en finns bland språken");
      const sv = await t.api("/content?locale=sv", { key: main.apiKey });
      t.equal(sv.status, 200, "?locale=sv");
      t.equal(sv.data.defaultLocale, "sv", "defaultLocale");
      t.assert(sv.data.locales.includes("en"), "locales i svaret");
    });

    await t.step("språkväljaren i sidredigeraren → engelska visar översättningsfält med svensk referens", async () => {
      const page = state.page;
      t.equal(await setDraftModeViaUi(t, page, main.id, true), "on", "utkastläge på");
      await page.goto(editorUrl, { waitUntil: "networkidle" });
      const switcher = page.getByTestId("locale-switcher");
      t.equal(await switcher.getByTestId("locale-option-sv").getAttribute("aria-current"), "page", "svenska vald från början");
      await switcher.getByTestId("locale-option-en").click();
      await page.waitForURL((u) => u.searchParams.get("locale") === "en", { timeout: 20000 });
      await page.getByTestId("translation-editor").waitFor();
      const svTitle = (await block("hero.title")).value;
      state.svTitle = svTitle;
      t.includes(await page.getByTestId("translation-field-block:hero.title").getByTestId("translation-reference").innerText(), svTitle, "svenska texten som referens");
    });

    await t.step("översättningen sparas som utkast och läcker inte till API:t", async () => {
      const page = state.page;
      await page.getByTestId("translation-input-block:hero.title").fill(state.enTitle);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      const en = await block("hero.title", "?locale=en");
      t.equal(en.value, state.svTitle, "?locale=en visar svenskan (lånad)");
      t.equal(en.fallback, true, "fallback: true");
      const raw = await apiRaw(t, "/content?locale=en", main.apiKey);
      t.excludes(raw.text, state.enTitle, "utkastet syns inte i API:t");
      t.excludes((await apiRaw(t, "/content", main.apiKey)).text, state.enTitle, "…inte heller utan ?locale");
    });

    await t.step("Publicera (engelska) → ?locale=en visar översättningen med fallback:false, svenskan orörd", async () => {
      const page = state.page;
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      const res = await t.api("/content?locale=en", { key: main.apiKey });
      t.equal(res.data.locale, "en", "locale i svaret");
      const home = res.data.pages.find((p) => p.slug === "home");
      const title = home.blocks.find((b) => b.key === "hero.title");
      t.equal(title.value, state.enTitle, "engelsk rubrik");
      t.equal(title.fallback, false, "fallback: false");
      const subtitle = home.blocks.find((b) => b.key === "hero.subtitle");
      t.equal(subtitle.fallback, true, "oöversatt block lånar svenskan (fallback: true)");
      t.equal((await block("hero.title")).value, state.svTitle, "svenska svaret oförändrat");
      t.equal(await siteText(t, "/", "hero-title"), state.svTitle, "kundsajten (svenska) oförändrad");
    });

    await t.step("inlägg: bara titeln översatt → fältvis fallback (fallbackFields) efter publicering", async () => {
      const page = state.page;
      await page.goto(`${postUrl}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-editor").waitFor();
      await page.getByTestId("translation-input-title").fill(state.enPostTitle);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      t.equal((await t.api("/posts/valkommen?locale=en", { key: main.apiKey })).data.post.fallbackFields.includes("title"), true, "före publicering: titeln lånas");
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      const post = (await t.api("/posts/valkommen?locale=en", { key: main.apiKey })).data.post;
      const sv = (await t.api("/posts/valkommen", { key: main.apiKey })).data.post;
      t.equal(post.title, state.enPostTitle, "engelsk titel");
      t.equal(post.excerpt, sv.excerpt, "utdraget lånat från svenskan");
      t.equal(post.fallback, true, "fallback: true (något lånades)");
      t.assert(!post.fallbackFields.includes("title"), "titeln är inte lånad");
      t.assert(post.fallbackFields.includes("excerpt") && post.fallbackFields.includes("body"), `utdrag och brödtext lånade (${post.fallbackFields})`);
      const list = await t.api("/posts?locale=en", { key: main.apiKey });
      t.equal(list.data.posts.find((p) => p.slug === "valkommen").title, state.enPostTitle, "listan på engelska");
    });

    await t.step("okänt språk → 400 locale_unknown (content, posts, collections)", async () => {
      for (const path of ["/content?locale=de", "/posts?locale=de", "/posts/valkommen?locale=de", "/collections/medarbetare?locale=de"]) {
        const res = await t.api(path, { key: main.apiKey });
        t.equal(res.status, 400, `${path} status`);
        t.equal(res.data.code, "locale_unknown", `${path} code`);
      }
    });

    await t.step("svaren utan ?locale är byte-identiska med före språket", async () => {
      for (const path of GOLDEN_PATHS) {
        t.equal((await apiRaw(t, path, main.apiKey)).text, state.golden[path], `GET ${path} byte-identiskt`);
      }
    });

    await t.step("förhandsgranskning på engelska i kundsajt-fixturen visar engelska utkastet, publikt svenska", async () => {
      // Samma syskonvärdar som 10-live-preview (cookies i iframen kräver same-site).
      await t.sql("update sites set preview_url = $1 where id = $2", [siteBrowser, main.id]);
      const page = state.page;
      await page.goto(`${editorUrl}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-input-block:hero.title").fill(state.enDraft);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });

      const session = (await state.ctx.cookies()).filter((c) => c.name.includes("session-token"));
      await state.ctx.addCookies(session.map((c) => ({ name: c.name, value: c.value, url: panelBrowser, httpOnly: true, sameSite: "Lax" })));
      const pp = await t.page(state.ctx);
      await pp.goto(`${panelBrowser}/admin/sites/${main.id}/pages/${main.home.id}?locale=en`, { waitUntil: "networkidle" });
      await pp.getByRole("button", { name: "Förhandsgranska" }).click();
      const frame = pp.frameLocator('iframe[src*="/api/sitecms/preview"]');
      await frame.locator('[data-testid="hero-title"]').filter({ hasText: state.enDraft }).waitFor({ timeout: 30000 });
      t.equal(await siteText(t, "/", "hero-title"), state.svTitle, "den publika sajten visar svenskan");
      t.excludes((await apiRaw(t, "/content?locale=en", main.apiKey)).text, state.enDraft, "utkastet läcker inte till API:t");
      await pp.getByRole("button", { name: "Stäng förhandsgranskning" }).click().catch(() => {});
    });
  } finally {
    await t.sql("update sites set preview_url = $1 where id = $2", [originalPreviewUrl, main.id]);
    await t.sql("delete from preview_sessions where site_id = $1", [main.id]);
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
