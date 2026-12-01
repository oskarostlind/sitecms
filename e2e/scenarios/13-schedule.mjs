import { apiBlock, dismissToasts, setDraftModeViaUi, siteText, waitToast } from "../lib/ui.mjs";

export const name = "schedule";
export const description = "Schemaläggning: /api/cron/publish efter tiden, lat publicering vid API-anrop, låst sajt väntar";

/** Datum + tid i svensk tid (det panelens schemaläggning tar emot) för `ms` millisekunder fram. */
function stockholmInputs(msAhead) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Stockholm",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(Date.now() + msAhead))
      .map((p) => [p.type, p.value]),
  );
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
}

export async function run(t) {
  const { accounts, main, last } = t.fixtures;
  const subtitleId = main.home.blocks["hero.subtitle"];
  const stamp = Date.now().toString(36);
  const editorUrl = `${t.panelUrl}/admin/sites/${main.id}/pages/${main.home.id}`;
  const subtitle = async () => (await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value;
  const cron = (auth) =>
    fetch(`${t.panelUrl}/api/cron/publish`, { headers: auth ? { authorization: auth } : {}, signal: AbortSignal.timeout(30000) });
  // Panelen publicerar också latent vid varje sidladdning för sajten. Före "tiden passeras" lämnas panelen
  // (about:blank, och en ev. router.refresh efter schemaläggningen får landa) så att det är cronen
  // respektive API-anropet som publicerar — annars kan en sen omladdning hinna före.
  const makeDue = async (siteId, ...pages) => {
    for (const p of pages) await p.goto("about:blank");
    await t.sleep(500);
    await t.sql("update content_drafts set scheduled_at = now() - interval '1 minute' where site_id = $1 and scheduled_at is not null", [siteId]);
  };
  const state = {};

  async function saveAndSchedule(page, url, fieldId, value) {
    await page.goto(url, { waitUntil: "networkidle" });
    await page.locator(`[id="${fieldId}"]`).fill(value);
    await page.getByRole("button", { name: "Spara hela sidan" }).click();
    await waitToast(page, "Utkast sparat");
    await dismissToasts(page);
    await page.getByTestId("draft-schedule").click();
    const when = stockholmInputs(30 * 60_000);
    await page.getByTestId("schedule-date").fill(when.date);
    await page.getByTestId("schedule-time").fill(when.time);
    await page.getByTestId("schedule-summary").filter({ hasText: "Publiceras" }).waitFor();
    await page.getByTestId("schedule-confirm").click();
    await waitToast(page, "Publiceringen är schemalagd");
    await page.getByTestId("draft-status").filter({ hasText: "Schemalagd" }).waitFor();
    return when;
  }

  try {
    await t.step("ägaren sparar ett utkast och schemalägger det 30 min fram (svensk tid)", async () => {
      state.ctx = await t.loggedInContext(accounts.owner);
      state.page = await t.page(state.ctx);
      state.page.on("dialog", (d) => d.accept());
      t.equal(await setDraftModeViaUi(t, state.page, main.id, true), "on", "utkastläge på");
      state.before = await subtitle();
      state.value = `Schemalagd ${stamp}`;
      const when = await saveAndSchedule(state.page, editorUrl, subtitleId, state.value);
      const [draft] = await t.sql("select scheduled_at from content_drafts where site_id = $1 and entity_id = $2", [main.id, main.home.id]);
      const minutes = (new Date(draft.scheduled_at).getTime() - Date.now()) / 60_000;
      t.assert(minutes > 28 && minutes < 31, `scheduled_at ≈ 30 min fram i UTC (${minutes.toFixed(1)} min, angivet ${when.date} ${when.time} svensk tid)`);
      await state.page.goto(`${t.panelUrl}/admin/sites/${main.id}/pages`, { waitUntil: "networkidle" });
      const badge = state.page.getByTestId("draft-badge").first();
      t.equal(await badge.getAttribute("data-draft-state"), "scheduled", "sidlistan: märket Schemalagd");
      t.includes(await badge.innerText(), when.time, "märket visar svensk tid");
    });

    await t.step("före tiden: API:t (lat publicering) och cronen publicerar inget", async () => {
      t.equal(await subtitle(), state.before, "API:t oförändrat");
      const res = await cron(`Bearer ${t.ctx.cronSecret}`);
      t.equal(res.status, 200, "cron svarar");
      t.equal((await res.json()).published, 0, "inget förfallet");
      t.equal(await subtitle(), state.before, "fortfarande oförändrat");
    });

    await t.step("/api/cron/publish kräver CRON_SECRET", async () => {
      t.equal((await cron()).status, 401, "utan Authorization");
      t.equal((await cron("Bearer fel-hemlighet")).status, 401, "fel hemlighet");
    });

    await t.step("tiden passeras (scheduled_at flyttas bakåt i DB) → cronen publicerar → API + kundsajt", async () => {
      await makeDue(main.id, state.page);
      const res = await cron(`Bearer ${t.ctx.cronSecret}`);
      const body = await res.json();
      t.equal(body.published, 1, `cron publicerade ett utkast (${JSON.stringify(body)})`);
      t.equal(await subtitle(), state.value, "API:t visar det schemalagda värdet");
      await t.poll(async () => (await siteText(t, "/", "hero-subtitle")) === state.value, { timeout: 15000, what: "värdet på kundsajten (webhook)" });
      const [rev] = await t.sql(
        "select kind from content_revisions where site_id = $1 and entity_id = $2 order by created_at desc limit 1",
        [main.id, main.home.id],
      );
      t.equal(rev.kind, "scheduled", "revision av typen scheduled");
      await state.page.goto(editorUrl, { waitUntil: "networkidle" });
      t.equal((await state.page.getByTestId("draft-status").innerText()).trim(), "Inga opublicerade ändringar", "redigeraren: inget utkast kvar");
    });

    await t.step("lat publicering: förfallet utkast publiceras av själva API-anropet (utan cron)", async () => {
      state.lazy = `Lat ${stamp}`;
      await saveAndSchedule(state.page, editorUrl, subtitleId, state.lazy);
      await makeDue(main.id, state.page);
      t.equal(await subtitle(), state.lazy, "första API-anropet efter tiden visar det nya värdet");
      const left = await t.sql("select count(*)::int as n from content_drafts where site_id = $1", [main.id]);
      t.equal(left[0].n, 0, "utkastet är förbrukat");
      const res = await cron(`Bearer ${t.ctx.cronSecret}`);
      t.equal((await res.json()).published, 0, "cronen hittar inget kvar (ingen dubbelpublicering)");
    });

    await t.step("opublicerat inlägg schemaläggs → lat publicering via posts-API:t sätter published", async () => {
      const page = state.page;
      const postUrl = `${t.panelUrl}/admin/sites/${main.id}/posts/${main.posts.draft}`;
      t.equal((await t.api("/posts/utkast", { key: main.apiKey })).status, 404, "inlägget är opublicerat");
      await page.goto(postUrl, { waitUntil: "networkidle" });
      t.equal((await page.getByTestId("post-live-status").innerText()).trim(), "Inte publicerad", "panelen: inte publicerad");
      await page.getByTestId("draft-schedule").click();
      const when = stockholmInputs(30 * 60_000);
      await page.getByTestId("schedule-date").fill(when.date);
      await page.getByTestId("schedule-time").fill(when.time);
      await page.getByTestId("schedule-confirm").click();
      await waitToast(page, "Publiceringen är schemalagd");
      t.equal((await t.api("/posts/utkast", { key: main.apiKey })).status, 404, "före tiden: 404");
      await makeDue(main.id, page);
      const res = await t.api("/posts/utkast", { key: main.apiKey });
      t.equal(res.status, 200, "efter tiden: posts-API:t publicerar latent");
      t.assert(res.data.post.publishedAt, "publishedAt satt");
      const [row] = await t.sql("select published from posts where id = $1", [main.posts.draft]);
      t.equal(row.published, true, "posts.published = true");
    });

    await t.step("låst sajt: schemalagt utkast publiceras inte och markeras \"väntar – sajten är låst\"", async () => {
      const lastHero = last.home.blocks["hero.title"];
      const lastUrl = `${t.panelUrl}/admin/sites/${last.id}/pages/${last.home.id}`;
      const lastHeroApi = async () => (await apiBlock(t, "hero.title", { apiKey: last.apiKey })).value;
      await t.sql("update sites set draft_mode = true where id = $1", [last.id]);
      const ctx = await t.loggedInContext(accounts.lastOwner);
      const page = await t.page(ctx);
      state.lastBefore = await lastHeroApi();
      state.lastValue = `Väntar på låst ${stamp}`;
      await saveAndSchedule(page, lastUrl, lastHero, state.lastValue);
      await t.sql("update billing_accounts set status = 'canceled' where user_id = $1", [accounts.lastOwner.id]);
      await makeDue(last.id, page);
      const res = await cron(`Bearer ${t.ctx.cronSecret}`);
      const body = await res.json();
      t.assert(body.skippedLocked >= 1, `cronen hoppar över den låsta sajten (${JSON.stringify(body)})`);
      t.equal(await lastHeroApi(), state.lastBefore, "API:t (lat publicering) publicerar inte heller");
      await page.goto(lastUrl, { waitUntil: "networkidle" });
      const bar = page.getByTestId("draft-bar");
      t.equal(await bar.getAttribute("data-draft-state"), "waiting-locked", "sparraden: väntar");
      t.includes(await page.getByTestId("draft-status").innerText(), "väntar – sajten är låst", "texten i sparraden");
      t.equal(await page.getByTestId("draft-publish").isDisabled(), true, "Publicera nu är avstängd");
      state.lastPage = page;
    });

    await t.step("sajten låses upp → nästa cron publicerar det väntande utkastet", async () => {
      await t.sql("update billing_accounts set status = 'active' where user_id = $1", [accounts.lastOwner.id]);
      const res = await cron(`Bearer ${t.ctx.cronSecret}`);
      t.equal((await res.json()).published, 1, "publicerat efter upplåsning");
      t.equal((await apiBlock(t, "hero.title", { apiKey: last.apiKey })).value, state.lastValue, "API:t visar värdet");
    });
  } finally {
    await t.sql("update billing_accounts set status = 'active' where user_id = $1", [accounts.lastOwner.id]);
    await t.sql("delete from content_drafts where site_id = any($1)", [[main.id, last.id]]);
    await t.sql("update sites set draft_mode = false where id = any($1)", [[main.id, last.id]]);
  }
}
