export const name = "live-preview";
export const description = "Live-förhandsgranskning i headless Chromium: osparade ändringar syns i iframen men inte publikt";

/**
 * Cookies gäller per värd och SameSite=Lax skickas inte till en iframe på en annan *site*. Därför kan
 * panelen och kundsajten inte ligga på localhost + 127.0.0.1 (cross-site) eller båda på localhost
 * (panelen raderar då sajtens draft-cookie). Lösning: syskonvärdar under samma registrerbara domän,
 * `panel.e2e.localhost` och `site.e2e.localhost`. Chromium löser *.localhost till loopback utan DNS,
 * och de är same-site men olika värdar. Servrarna lyssnar på 127.0.0.1 och nås med sina vanliga adresser
 * av allt utom webbläsaren i det här scenariot.
 */
export async function run(t) {
  const { accounts, main } = t.fixtures;
  const heroTitleId = main.home.blocks["hero.title"];
  const stamp = Date.now().toString(36);
  const state = {};

  const panelPort = new URL(t.panelUrl).port;
  const sitePort = new URL(t.siteUrl).port;
  const panelBrowser = `http://panel.e2e.localhost:${panelPort}`;
  const siteBrowser = `http://site.e2e.localhost:${sitePort}`;
  const [{ preview_url: originalPreviewUrl }] = await t.sql("select preview_url from sites where id = $1", [main.id]);

  async function finish() {
    await t.sql("update sites set preview_url = $1 where id = $2", [originalPreviewUrl, main.id]);
  }

  try {
    await t.step("förhandsgranskningen startas i sidredigeraren och visar kundens riktiga sajt i en iframe", async () => {
      await t.sql("update sites set preview_url = $1 where id = $2", [siteBrowser, main.id]);
      // Node (APIRequestContext) kan inte slå upp *.localhost; logga in mot localhost och kopiera sessionscookien.
      state.context = await t.loggedInContext(accounts.owner);
      const session = (await state.context.cookies()).filter((c) => c.name.includes("session-token"));
      t.assert(session.length > 0, "sessionscookie finns");
      await state.context.addCookies(
        session.map((c) => ({ name: c.name, value: c.value, url: panelBrowser, httpOnly: true, sameSite: "Lax" })),
      );
      state.page = await t.page(state.context);
      await state.page.goto(`${panelBrowser}/admin/sites/${main.id}/pages/${main.home.id}`, { waitUntil: "networkidle" });
      await state.page.getByRole("button", { name: "Förhandsgranska" }).click();
      state.frame = state.page.frameLocator('iframe[src*="/api/sitecms/preview"]');
      state.saved = (await t.sql("select value from blocks where id = $1", [heroTitleId]))[0].value;
      await state.frame.locator('[data-testid="hero-title"]').filter({ hasText: state.saved }).waitFor({ timeout: 30000 });
      const sessions = await t.sql("select count(*)::int as n from preview_sessions where site_id = $1", [main.id]);
      t.assert(sessions[0].n >= 1, "en preview-session finns i databasen");
      // Handskakningen (ready → overlays) måste vara klar innan sajten tar emot patchar.
      await state.page.waitForTimeout(2500);
    });

    await t.step("osparad text syns direkt i iframen men varken i databasen eller på den publika sajten", async () => {
      const unsaved = `Osparad ${stamp}`;
      await state.page.locator(`[id="${heroTitleId}"]`).fill(unsaved);
      await state.frame.locator('[data-testid="hero-title"]').filter({ hasText: unsaved }).waitFor({ timeout: 10000 });
      t.equal((await t.sql("select value from blocks where id = $1", [heroTitleId]))[0].value, state.saved, "databasen är orörd");
      const publicHome = await t.site("/");
      t.equal(t.testids(publicHome.text, "hero-title")[0], state.saved, "den publika sajten visar sparat värde");
    });

    await t.step("osparad formaterad text (richtext) visas efter att sajten renderat om med sessionens värden", async () => {
      const editor = state.page.locator('[data-block-key="intro.body"] [contenteditable="true"]').first();
      await editor.click();
      await state.page.keyboard.press("Control+End");
      await state.page.keyboard.type(` Förhandsvisad ${stamp}`);
      await state.frame.locator('[data-testid="intro"]').filter({ hasText: `Förhandsvisad ${stamp}` }).waitFor({ timeout: 20000 });
      const publicHome = await t.site("/");
      t.excludes(publicHome.text, `Förhandsvisad ${stamp}`, "ej synlig publikt");
    });

    await t.step("serverrenderad förhandsgranskning överlever omladdning av iframen (draft-cookien når sajten)", async () => {
      const frame = state.page.frames().find((f) => f.url().startsWith(siteBrowser));
      t.assert(frame, "iframe-ramen finns");
      const navigated = frame.waitForNavigation({ timeout: 20000 });
      await frame.evaluate(() => void setTimeout(() => location.reload(), 0));
      await navigated;
      await state.frame.locator('[data-testid="intro"]').filter({ hasText: `Förhandsvisad ${stamp}` }).waitFor({ timeout: 20000 });
      await state.frame.locator('[data-testid="hero-title"]').filter({ hasText: `Osparad ${stamp}` }).waitFor({ timeout: 20000 });
    });

    await t.step("klick på ett markerat element i sajten hoppar till fältet i editorn", async () => {
      await state.frame.locator('[data-testid="hero-subtitle"]').click();
      await t.poll(
        async () =>
          (await state.page.evaluate(() => document.activeElement?.closest("[data-block-key]")?.getAttribute("data-block-key"))) ===
          "hero.subtitle",
        { timeout: 10000, what: "fokus på fältet hero.subtitle" },
      );
    });

    await t.step("Spara → databasen och den publika sajten får värdet", async () => {
      await state.page.getByRole("button", { name: "Spara hela sidan" }).click();
      await state.page.getByText("Sparat på sajten").first().waitFor();
      t.includes((await t.sql("select value from blocks where id = $1", [heroTitleId]))[0].value, `Osparad ${stamp}`, "sparat i databasen");
      await t.poll(async () => t.testids((await t.site("/")).text, "hero-title")[0] === `Osparad ${stamp}`, {
        timeout: 15000,
        what: "sparat värde på publika sajten",
      });
    });

    await t.step("Stäng förhandsgranskningen → sessionen avslutas", async () => {
      await state.page.getByRole("button", { name: "Stäng förhandsgranskning" }).click();
      await t.poll(async () => (await t.sql("select count(*)::int as n from preview_sessions where site_id = $1", [main.id]))[0].n === 0, {
        timeout: 10000,
        what: "preview-sessionen borttagen",
      });
    });
  } finally {
    await finish();
  }
}
