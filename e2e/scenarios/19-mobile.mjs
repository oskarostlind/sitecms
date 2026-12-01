import { dismissToasts, horizontalOverflow, setDraftModeViaUi, waitToast } from "../lib/ui.mjs";

export const name = "mobile";
export const description = "375 px: redigera inlägg och post i utkastläge + publicera, utan horisontell scroll";

const MOBILE = { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const base = `${t.panelUrl}/admin/sites/${main.id}`;
  const state = {};

  async function noHorizontalScroll(page, where) {
    const overflow = await horizontalOverflow(page);
    t.assert(overflow <= 0, `${where}: ingen horisontell scroll (scrollWidth − clientWidth = ${overflow} px)`);
  }

  try {
    await t.step("mobil (375 px): ägaren slår på utkastläget, inställningssidan scrollar inte i sidled", async () => {
      state.ctx = await t.loggedInContext(accounts.owner, MOBILE);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      t.equal(await setDraftModeViaUi(t, state.page, main.id, true), "on", "utkastläge på");
      await noHorizontalScroll(state.page, "Inställningar");
    });

    await t.step("inlägg: redigera titel och spara utkast i 375 px", async () => {
      const page = state.page;
      state.title = `Mobiltitel ${stamp}`;
      await page.goto(`${base}/posts`, { waitUntil: "networkidle" });
      await noHorizontalScroll(page, "inläggslistan");
      await page.goto(`${base}/posts/${main.posts.published}`, { waitUntil: "networkidle" });
      await noHorizontalScroll(page, "inläggsredigeraren");
      await page.locator("#title").fill(state.title);
      await page.locator("form:has(input[name=title]) button[type=submit]").click();
      await page.waitForURL((u) => u.searchParams.has("draftsaved"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      t.assert((await t.api("/posts/valkommen", { key: main.apiKey })).data.post.title !== state.title, "API:t oförändrat före publicering");
      await noHorizontalScroll(page, "efter sparat utkast");
    });

    await t.step("inlägg: Publicera (tryck) → API:t och kundsajten uppdateras", async () => {
      const page = state.page;
      await dismissToasts(page);
      const publish = page.getByTestId("draft-publish");
      await publish.scrollIntoViewIfNeeded();
      const box = await publish.boundingBox();
      t.assert(box && box.x >= 0 && box.x + box.width <= 375, "Publicera ryms inom skärmen");
      await publish.tap();
      await waitToast(page, "Publicerat");
      t.equal((await t.api("/posts/valkommen", { key: main.apiKey })).data.post.title, state.title, "API:t visar mobiltiteln");
      await t.poll(async () => (await t.site("/nyheter")).text.includes(state.title), { timeout: 15000, what: "titeln på kundsajtens /nyheter" });
      await noHorizontalScroll(page, "efter publicering");
    });

    await t.step("post i samling: redigera + publicera i 375 px", async () => {
      const page = state.page;
      const [entry] = await t.sql(
        "select e.id, e.slug from entries e join collections c on c.id = e.collection_id where c.site_id = $1 and c.key = 'medarbetare' and e.published order by e.sort_order limit 1",
        [main.id],
      );
      t.assert(entry, "det finns en publicerad post (scenario 14)");
      await page.goto(`${base}/samlingar/medarbetare`, { waitUntil: "networkidle" });
      await noHorizontalScroll(page, "samlingens lista");
      await page.goto(`${base}/samlingar/medarbetare/${entry.id}`, { waitUntil: "networkidle" });
      await noHorizontalScroll(page, "postredigeraren");
      const roll = `Mobilroll ${stamp}`;
      await page.locator("#entry-field-roll").fill(roll);
      await page.getByTestId("entry-save").tap();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      await page.getByTestId("draft-publish").scrollIntoViewIfNeeded();
      await page.getByTestId("draft-publish").tap();
      await waitToast(page, "Publicerat");
      t.equal((await t.api(`/collections/medarbetare/${entry.slug}`, { key: main.apiKey })).data.entry.data.roll, roll, "API:t visar ändringen");
      await noHorizontalScroll(page, "efter publicering av posten");
    });

    await t.step("historiken i 375 px scrollar inte i sidled", async () => {
      const page = state.page;
      await page.goto(`${base}/historik?typ=post&id=${main.posts.published}`, { waitUntil: "networkidle" });
      await page.getByTestId("history-list").waitFor();
      await noHorizontalScroll(page, "historiken");
    });
  } finally {
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
  }
}
