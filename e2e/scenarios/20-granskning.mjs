import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import bcrypt from "bcryptjs";
import { run as runCommand } from "../lib/proc.mjs";
import { FIXTURE_DIR, PACKAGE_DIR, RUN_DIR } from "../lib/env.mjs";
import { apiAt, apiBlock, apiRaw, dismissToasts, setDraftModeViaUi, siteText, stockholmInputs, waitToast } from "../lib/ui.mjs";
import { STAFF_CONFIG } from "./14-collections.mjs";

export const name = "granskning";
export const description =
  "Granskningens rättningar i webbläsaren: sparning utan publiceringsrätt tar bort schemaläggningen, förhandsgranskning per behörighet, lat publicering i samlings-API:t, stoppad schemaläggning, Begär publicering på engelska + kvot, översatta tjänster och SEO";

const CLI = join(PACKAGE_DIR, "dist", "cli.js");

/**
 * Docs/RELEASE-1.0.md "Granskning och rättningar". Medlemmen med egen roll (bara sidan Startsida, utan
 * Publicera) och rollen skapas med SQL i början — UI-vägen dit provas i 16-roles. Allt annat görs med
 * riktiga klick och anrop; SQL används bara för att låta tiden passera (scheduled_at bakåt) och för kontroller.
 */
export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const base = `${t.panelUrl}/admin/sites/${main.id}`;
  const homeUrl = `${base}/pages/${main.home.id}`;
  const subtitleId = main.home.blocks["hero.subtitle"];
  const omTitleId = main.about.blocks["om.title"];
  const listUrl = `${base}/samlingar/medarbetare`;
  const api = (path) => t.api(path, { key: main.apiKey });
  const subtitle = async () => (await apiBlock(t, "hero.subtitle", { apiKey: main.apiKey })).value;
  const cron = async () => {
    const res = await fetch(`${t.panelUrl}/api/cron/publish`, { headers: { authorization: `Bearer ${t.ctx.cronSecret}` }, signal: AbortSignal.timeout(30000) });
    t.equal(res.status, 200, "cron svarar");
    return res.json();
  };
  // Samma som 13-schedule: lämna panelen före "tiden passeras" så att det är cronen/API-anropet som publicerar.
  const makeDue = async (...pages) => {
    for (const p of pages) await p.goto("about:blank");
    await t.sleep(500);
    await t.sql("update content_drafts set scheduled_at = now() - interval '1 minute' where site_id = $1 and scheduled_at is not null", [main.id]);
  };
  const sync = async (config, label) => {
    const dir = join(RUN_DIR, "granskning");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, `${label}.json`);
    writeFileSync(file, JSON.stringify(config));
    const res = await runCommand(process.execPath, [CLI, "sync", "--config", file], {
      cwd: FIXTURE_DIR,
      env: { ...t.ctx.env, CMS_API_KEY: main.apiKey, CMS_API_URL: t.panelUrl },
      name: `cli-sync-${label}`,
      check: false,
    });
    t.equal(res.code, 0, `schema-sync ${label} (${res.out.replace(/\u001b\[[0-9;]*m/g, "").trim().slice(-300)})`);
  };

  const panelPort = new URL(t.panelUrl).port;
  const sitePort = new URL(t.siteUrl).port;
  const panelBrowser = `http://panel.e2e.localhost:${panelPort}`;
  const siteBrowser = `http://site.e2e.localhost:${sitePort}`;
  const [{ preview_url: originalPreviewUrl, locales: originalLocales }] = await t.sql("select preview_url, locales from sites where id = $1", [main.id]);

  const member = { email: `granskning.${stamp}@e2e.test`, password: `losenord-${stamp}-granskning`, name: `Granskad Skribent ${stamp}` };
  const state = { syncedRequired: false };

  /** Kopierar inloggningen till panel.e2e.localhost (se 10-live-preview) och öppnar förhandsgranskningen. */
  async function openPreview(ctx) {
    const session = (await ctx.cookies()).filter((c) => c.name.includes("session-token"));
    await ctx.addCookies(session.map((c) => ({ name: c.name, value: c.value, url: panelBrowser, httpOnly: true, sameSite: "Lax" })));
    const page = await t.page(ctx);
    await page.goto(`${panelBrowser}/admin/sites/${main.id}/pages/${main.home.id}`, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Förhandsgranska" }).click();
    const frameLocator = page.frameLocator('iframe[src*="/api/sitecms/preview"]');
    await frameLocator.locator('[data-testid="hero-title"]').waitFor({ timeout: 30000 });
    return { page, frameLocator };
  }

  /** Navigerar förhandsgranskningens iframe (kundsajten) till `path` och väntar på `testid`. */
  async function previewNavigate(page, frameLocator, path, testid) {
    const frame = page.frames().find((f) => f.url().startsWith(siteBrowser));
    t.assert(frame, "förhandsgranskningens ram finns");
    await frame.goto(`${siteBrowser}${path}`, { waitUntil: "load" });
    const el = frameLocator.locator(`[data-testid="${testid}"]`);
    await el.waitFor({ timeout: 20000 });
    return (await el.innerText()).trim();
  }

  try {
    await t.step("förutsättningar: migrering 0017 (kvottabellen), engelska, samlingen medarbetare, medlem med egen roll", async () => {
      const applied = await t.sql(`select name from "_migrations" where name like '0017%'`);
      t.equal(applied.length, 1, "0017 registrerad i _migrations");
      const idx = await t.sql("select indexdef from pg_indexes where tablename = 'publish_request_quota' and indexname = 'publish_request_quota_site_user_idx'");
      t.equal(idx.length, 1, "unikt index på (site_id, user_id)");
      t.includes(idx[0].indexdef, "UNIQUE", "indexet är unikt");
      if (!originalLocales.includes("en")) await t.sql("update sites set locales = $1 where id = $2", [[...originalLocales, "en"], main.id]);
      if ((await api("/collections/medarbetare")).status !== 200) await sync(STAFF_CONFIG, "staff");
      t.equal((await api("/collections/medarbetare")).status, 200, "samlingen finns");
      const [role] = await t.sql(
        "insert into site_roles (site_id, name, description, permissions) values ($1, $2, 'Bara startsidan', $3) returning id",
        [main.id, `Granskning ${stamp}`, JSON.stringify({ "pages.edit": ["home"] })],
      );
      const [user] = await t.sql(
        "insert into users (email, name, role, password_hash, email_verified_at) values ($1, $2, 'customer', $3, now()) returning id",
        [member.email, member.name, await bcrypt.hash(member.password, 10)],
      );
      await t.sql("insert into memberships (user_id, site_id, role, custom_role_id) values ($1, $2, 'editor', $3)", [user.id, main.id, role.id]);
      state.roleId = role.id;
      state.memberId = user.id;
    });

    await t.step("ägaren publicerar en ny medarbetare (direktläge) och slår på utkastläget", async () => {
      state.owner = await t.loggedInContext(accounts.owner);
      state.op = await t.page(state.owner);
      state.op.on("dialog", (d) => d.accept());
      const page = state.op;
      await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
      state.entry = { namn: `Granskning ${stamp}`, roll: "Snickare" };
      await page.goto(`${listUrl}/ny`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-namn").fill(state.entry.namn);
      await page.locator("#entry-field-roll").fill(state.entry.roll);
      await page.getByTestId("entry-publish").click();
      await waitToast(page, "Publicerad");
      await page.waitForURL((u) => !u.pathname.endsWith("/ny"), { timeout: 20000 });
      state.entry.id = page.url().split("/").pop().split("?")[0];
      state.entry.slug = (await t.sql("select slug from entries where id = $1", [state.entry.id]))[0].slug;
      t.equal((await api(`/collections/medarbetare/${state.entry.slug}`)).data.entry.data.roll, "Snickare", "publicerad");
      t.equal(await setDraftModeViaUi(t, page, main.id, true), "on", "utkastläge på");
    });

    // ---------------------------------------------------------------------------------------------
    // (a) Granskningens blockerande fynd (1)
    // ---------------------------------------------------------------------------------------------
    await t.step("ägaren sparar ett utkast på Startsida och schemalägger det 30 min fram", async () => {
      const page = state.op;
      state.liveSubtitle = await subtitle();
      state.ownerValue = `Ägarens schemalagda text ${stamp}`;
      await page.goto(homeUrl, { waitUntil: "networkidle" });
      await page.locator(`[id="${subtitleId}"]`).fill(state.ownerValue);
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
      const [draft] = await t.sql("select scheduled_at from content_drafts where site_id = $1 and entity_id = $2 and locale = ''", [main.id, main.home.id]);
      t.assert(draft?.scheduled_at, "scheduled_at satt");
      await page.goto("about:blank");
    });

    await t.step("medlem utan publiceringsrätt sparar i samma utkast → märket \"Schemalagd\" försvinner direkt", async () => {
      state.member = await t.loggedInContext(member);
      state.mp = await t.page(state.member);
      state.mp.on("dialog", (d) => d.accept());
      const page = state.mp;
      await page.goto(homeUrl, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("draft-bar").getAttribute("data-draft-state"), "scheduled", "medlemmen ser att utkastet är schemalagt");
      t.equal(await page.locator(`[id="${subtitleId}"]`).inputValue(), state.ownerValue, "medlemmen redigerar ägarens utkast");
      state.memberValue = `Medlemmens ogranskade text ${stamp}`;
      await page.locator(`[id="${subtitleId}"]`).fill(state.memberValue);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      // Sparsvaret (draft.scheduledAt = null) uppdaterar sparraden utan omladdning.
      await t.poll(async () => (await page.getByTestId("draft-bar").getAttribute("data-draft-state")) === "draft", { what: "sparraden lämnar läget scheduled" });
      t.excludes(await page.getByTestId("draft-status").innerText(), "Schemalagd", "märket Schemalagd är borta");
      await page.goto(`${base}/pages`, { waitUntil: "networkidle" });
      const badge = page.locator('[data-testid="draft-badge"]').first();
      t.equal(await badge.getAttribute("data-draft-state"), "draft", "sidlistan: Utkast, inte Schemalagd");
      const [draft] = await t.sql("select scheduled_at, scheduled_by from content_drafts where site_id = $1 and entity_id = $2 and locale = ''", [main.id, main.home.id]);
      t.equal(draft.scheduled_at, null, "scheduled_at nollad");
      t.equal(draft.scheduled_by, null, "scheduled_by nollad");
    });

    await t.step("efter tiden: cronen och API:t (lat publicering) publicerar INTE den ogranskade texten", async () => {
      await makeDue(state.mp, state.op);
      const left = await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and scheduled_at is not null", [main.id]);
      t.equal(left[0].n, 0, "inget schemalagt utkast kvar som tiden kan passera");
      const body = await cron();
      t.equal(body.published, 0, `cronen publicerade inget (${JSON.stringify(body)})`);
      t.equal(await subtitle(), state.liveSubtitle, "API:t oförändrat");
      t.equal(await siteText(t, "/", "hero-subtitle"), state.liveSubtitle, "kundsajten oförändrad");
      t.equal((await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_id = $2", [main.id, main.home.id]))[0].n, 1, "utkastet finns kvar");
    });

    await t.step("ägaren ser aktivitetsraden och att utkastet inte längre är schemalagt", async () => {
      const page = state.op;
      await page.goto(`${base}/aktivitet`, { waitUntil: "networkidle" });
      t.includes(
        await page.locator("main").innerText(),
        "Schemaläggningen togs bort: Startsida ändrades av någon utan publiceringsrätt",
        "aktivitetsloggen",
      );
      await page.goto(homeUrl, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("draft-bar").getAttribute("data-draft-state"), "draft", "ägarens sparrad: utkast");
      t.equal(await page.locator(`[id="${subtitleId}"]`).inputValue(), state.memberValue, "ägaren ser medlemmens text att granska");
    });

    // ---------------------------------------------------------------------------------------------
    // (b) Förhandsgranskningen filtreras på behörighet (fynd 6)
    // ---------------------------------------------------------------------------------------------
    await t.step("förhandsgranskning: medlemmen (bara Startsida) ser INTE ägarens utkast för Om oss — ägaren gör det", async () => {
      await t.sql("update sites set preview_url = $1 where id = $2", [siteBrowser, main.id]);
      const page = state.op;
      state.liveOm = (await apiBlock(t, "om.title", { apiKey: main.apiKey, slug: "om-oss" })).value;
      state.omDraft = `Ägarens hemliga Om oss ${stamp}`;
      await page.goto(`${base}/pages/${main.about.id}`, { waitUntil: "networkidle" });
      await page.locator(`[id="${omTitleId}"]`).fill(state.omDraft);
      await page.getByRole("button", { name: "Spara hela sidan" }).click();
      await waitToast(page, "Utkast sparat");
      await page.goto("about:blank");

      const mine = await openPreview(state.member);
      // Kontroll: medlemmens eget sparade utkast (Startsida) syns i förhandsgranskningen.
      await mine.frameLocator.locator('[data-testid="hero-subtitle"]').filter({ hasText: state.memberValue }).waitFor({ timeout: 30000 });
      const omForMember = await previewNavigate(mine.page, mine.frameLocator, "/om-oss", "about-title");
      t.equal(omForMember, state.liveOm, "medlemmen ser publicerad Om oss-rubrik i förhandsgranskningen");
      t.excludes(omForMember, state.omDraft, "…inte ägarens utkast");

      const owners = await openPreview(state.owner);
      const omForOwner = await previewNavigate(owners.page, owners.frameLocator, "/om-oss", "about-title");
      t.equal(omForOwner, state.omDraft, "ägaren ser utkastet (mekanismen fungerar)");
      t.equal(await siteText(t, "/om-oss", "about-title"), state.liveOm, "den publika sajten är orörd");
      for (const p of [mine.page, owners.page]) {
        await p.getByRole("button", { name: "Stäng förhandsgranskning" }).click().catch(() => {});
        await p.close();
      }
    });

    // ---------------------------------------------------------------------------------------------
    // (d) Begär publicering på ett översättningsspråk + kvoten (fynd 8, migration 0017)
    // ---------------------------------------------------------------------------------------------
    await t.step("medlemmen sparar en engelsk översättning av Startsida och begär publicering → mejl, märke, kvot 1", async () => {
      const page = state.mp;
      state.enTitle = `Member welcome ${stamp}`;
      await page.goto(`${homeUrl}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-editor").waitFor();
      await page.getByTestId("translation-input-block:hero.title").fill(state.enTitle);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      t.equal(await page.getByTestId("draft-publish").count(), 0, "ingen Publicera-knapp på engelska heller");
      t.excludes((await apiRaw(t, "/content?locale=en", main.apiKey)).text, state.enTitle, "utkastet läcker inte");
      const since = new Date().toISOString();
      await dismissToasts(page);
      await page.getByTestId("draft-request-publish").click();
      await waitToast(page, "De som kan publicera har fått ett mejl");
      await page.getByTestId("draft-request-status").filter({ hasText: `Publicering begärd av ${member.name}` }).waitFor();
      const mail = await t.waitForMail({ to: accounts.owner.email, subject: /vill publicera/i, since });
      t.includes(mail.subject, member.name, "mejlet nämner medlemmen");
      const [request] = await t.sql("select locale, requested_by from publish_requests where site_id = $1 and entity_id = $2 and locale = 'en'", [main.id, main.home.id]);
      t.assert(request, "begäran lagrad med locale = 'en'");
      t.equal(request.requested_by, state.memberId, "begärd av medlemmen");
      const [quota] = await t.sql("select count from publish_request_quota where site_id = $1 and user_id = $2", [main.id, state.memberId]);
      t.equal(quota?.count, 1, "kvoten räknade ett utskick");
    });

    await t.step("kvoten slut (10 utskick denna timme) → Begär publicering sparas ändå men inget mejl skickas", async () => {
      await t.sql("update publish_request_quota set count = 10 where site_id = $1 and user_id = $2", [main.id, state.memberId]);
      const page = state.mp;
      const since = new Date().toISOString();
      await page.goto(homeUrl, { waitUntil: "networkidle" });
      await dismissToasts(page);
      await page.getByTestId("draft-request-publish").click();
      await waitToast(page, "Den syns för dem som kan publicera på översikten");
      await page.getByTestId("draft-request-status").filter({ hasText: `Publicering begärd av ${member.name}` }).waitFor();
      const [request] = await t.sql("select 1 from publish_requests where site_id = $1 and entity_id = $2 and locale = ''", [main.id, main.home.id]);
      t.assert(request, "begäran (svenska) sparad");
      await t.sleep(1000);
      const mails = t.mails().filter((m) => m.at >= since && /vill publicera/i.test(m.subject));
      t.equal(mails.length, 0, "inget mejl till någon publicerare");
      const [quota] = await t.sql("select count from publish_request_quota where site_id = $1 and user_id = $2", [main.id, state.memberId]);
      t.equal(quota.count, 10, "kvoten räknades inte upp");
    });

    await t.step("ägaren ser båda begärandena, publicerar den engelska → ?locale=en visar den, svenskan orörd", async () => {
      const page = state.op;
      await page.goto(base, { waitUntil: "networkidle" });
      const rows = page.getByTestId("publish-request-row").filter({ hasText: member.name });
      await rows.first().waitFor();
      const texts = await rows.allInnerTexts();
      t.assert(texts.some((x) => x.includes("Startsida (en)")), `en rad för Startsida (en) (${texts.join(" | ")})`);
      t.assert(texts.some((x) => x.includes("Startsida") && !x.includes("(en)")), "och en för svenska Startsida");
      await page.goto(`${homeUrl}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("draft-request-status").filter({ hasText: member.name }).waitFor();
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      t.equal((await apiBlock(t, "hero.title", { apiKey: main.apiKey, query: "?locale=en" })).value, state.enTitle, "engelska rubriken publicerad");
      t.equal(await subtitle(), state.liveSubtitle, "svenska underrubriken fortfarande opublicerad");
      const left = await t.sql("select locale from publish_requests where site_id = $1 order by locale", [main.id]);
      t.equal(left.length, 1, "en begäran kvar");
      t.equal(left[0].locale, "", "den svenska");
    });

    // ---------------------------------------------------------------------------------------------
    // (e) Översättning av tjänster och SEO-fält
    // ---------------------------------------------------------------------------------------------
    await t.step("tjänster på engelska: utkast läcker inte → Publicera → ?locale=en, svenskan orörd", async () => {
      const page = state.op;
      const visible = await t.sql("select id, title from services where site_id = $1 and visible order by sort_order", [main.id]);
      t.assert(visible.length > 0, "minst en synlig tjänst");
      const service = visible[0];
      state.enService = `Service ${stamp}`;
      await page.goto(`${base}/services?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-editor").waitFor();
      t.includes(await page.getByTestId(`translation-field-service:${service.id}:title`).getByTestId("translation-reference").innerText(), service.title, "svensk referens");
      await page.getByTestId(`translation-input-service:${service.id}:title`).fill(state.enService);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      const before = (await api("/content?locale=en")).data.services[0];
      t.equal(before.title, service.title, "före publicering: svenska titeln lånas");
      t.excludes((await apiRaw(t, "/content?locale=en", main.apiKey)).text, state.enService, "utkastet läcker inte");
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      const after = (await api("/content?locale=en")).data.services[0];
      t.equal(after.title, state.enService, "engelsk tjänstetitel");
      t.assert(!(after.fallbackFields ?? []).includes("title"), `titeln är inte lånad (${JSON.stringify(after)})`);
      t.equal((await api("/content")).data.services[0].title, service.title, "utan ?locale: svenska");
    });

    await t.step("SEO på engelska: titel + beskrivning som utkast → Publicera → ?locale=en, svenskan orörd", async () => {
      const page = state.op;
      const [seo] = await t.sql("select id, title, description from seo_meta where site_id = $1 and page_slug = 'home'", [main.id]);
      state.enSeo = { title: `English SEO ${stamp}`, description: `English description ${stamp}` };
      await page.goto(`${base}/seo/${seo.id}?locale=en`, { waitUntil: "networkidle" });
      await page.getByTestId("translation-editor").waitFor();
      await page.getByTestId("translation-input-title").fill(state.enSeo.title);
      await page.getByTestId("translation-input-description").fill(state.enSeo.description);
      await page.getByTestId("translation-save").click();
      await page.waitForURL((u) => u.searchParams.has("translationdraft"), { timeout: 20000 });
      await page.getByTestId("draft-status").filter({ hasText: "Utkast sparat" }).waitFor();
      t.excludes((await apiRaw(t, "/content?locale=en", main.apiKey)).text, state.enSeo.title, "utkastet läcker inte");
      await dismissToasts(page);
      await page.getByTestId("draft-publish").click();
      await waitToast(page, "Publicerat");
      const en = (await api("/content?locale=en")).data.seo.find((s) => s.pageSlug === "home");
      t.equal(en.title, state.enSeo.title, "engelsk SEO-titel");
      t.equal(en.description, state.enSeo.description, "engelsk SEO-beskrivning");
      const sv = (await api("/content")).data.seo.find((s) => s.pageSlug === "home");
      t.equal(sv.title, seo.title, "svensk SEO-titel orörd");
      t.equal(sv.description, seo.description, "svensk SEO-beskrivning orörd");
    });

    // ---------------------------------------------------------------------------------------------
    // (c) Lat publicering i samlings-API:t (fynd 7) och stoppad schemaläggning (fynd 3)
    // ---------------------------------------------------------------------------------------------
    async function scheduleEntry(roll) {
      const page = state.op;
      await page.goto(`${listUrl}/${state.entry.id}`, { waitUntil: "networkidle" });
      await page.locator("#entry-field-roll").fill(roll);
      await page.getByTestId("entry-save").click();
      await waitToast(page, "Utkast sparat");
      await dismissToasts(page);
      await page.getByTestId("draft-schedule").click();
      await page.getByTestId("schedule-summary").filter({ hasText: "Publiceras" }).waitFor();
      await page.getByTestId("schedule-confirm").click();
      await waitToast(page, "Publiceringen är schemalagd");
      t.equal((await api(`/collections/medarbetare/${state.entry.slug}`)).data.entry.data.roll, state.entry.roll, "före tiden: oförändrat");
      await makeDue(page, state.mp);
    }

    await t.step("schemalagd post publiceras latent av listan GET /collections/medarbetare (utan cron)", async () => {
      const roll = `Lat i listan ${stamp}`;
      await scheduleEntry(roll);
      const list = await api("/collections/medarbetare");
      t.equal(list.status, 200, "listan svarar");
      t.equal(list.data.entries.find((e) => e.id === state.entry.id)?.data.roll, roll, "första anropet efter tiden visar det schemalagda värdet");
      t.equal((await t.sql("select count(*)::int as n from content_drafts where site_id = $1 and entity_type = 'entry'", [main.id]))[0].n, 0, "utkastet förbrukat");
      const [rev] = await t.sql("select kind from content_revisions where site_id = $1 and entity_id = $2 order by created_at desc limit 1", [main.id, state.entry.id]);
      t.equal(rev.kind, "scheduled", "revision av typen scheduled");
      t.equal((await cron()).published, 0, "cronen hittar inget kvar");
      state.entry.roll = roll;
    });

    await t.step("schemalagd post publiceras latent av GET /api/v1/sites/<slug>/collections/medarbetare/<slug>", async () => {
      const roll = `Lat i posten ${stamp}`;
      await scheduleEntry(roll);
      const one = await apiAt(t, `/api/v1/sites/${main.slug}/collections/medarbetare/${state.entry.slug}`, main.apiKey);
      t.equal(one.status, 200, "slug-routen svarar");
      t.equal(one.data.entry.data.roll, roll, "posten visar det schemalagda värdet");
      state.entry.roll = roll;
    });

    await t.step("schemalagt utkast som inte kan publiceras (fält blev obligatoriskt) → schemaläggningen tas bort, utkastet kvar", async () => {
      const roll = `Stoppad ${stamp}`;
      await scheduleEntry(roll);
      const required = structuredClone(STAFF_CONFIG);
      required.collections[0].fields.find((f) => f.key === "bio").required = true;
      state.syncedRequired = true;
      await sync(required, "bio-required");
      const body = await cron();
      t.equal(body.published, 0, `inget publicerat (${JSON.stringify(body)})`);
      t.equal(body.failed, 0, "inte räknat som fel (permanent stopp)");
      t.equal(body.stopped, 1, "cron-svaret räknar det stoppade utkastet (additivt fält)");
      const [draft] = await t.sql("select scheduled_at from content_drafts where site_id = $1 and entity_id = $2", [main.id, state.entry.id]);
      t.assert(draft, "utkastet finns kvar");
      t.equal(draft.scheduled_at, null, "schemaläggningen borttagen");
      t.equal((await api(`/collections/medarbetare/${state.entry.slug}`)).data.entry.data.roll, state.entry.roll, "API:t oförändrat");
      const again = await cron();
      t.equal(again.published + again.failed + again.stopped, 0, "nästa körning gör ingenting");
      const stops = await t.sql("select count(*)::int as n from audit_logs where site_id = $1 and action = 'content.schedule_canceled' and detail like $2", [
        main.id,
        `Schemalagd publicering stoppades: Medarbetare: ${state.entry.namn} — %`,
      ]);
      t.equal(stops[0].n, 1, "en aktivitetsrad (inte en per körning)");
      const page = state.op;
      await page.goto(`${base}/aktivitet`, { waitUntil: "networkidle" });
      t.includes(await page.locator("main").innerText(), `Schemalagd publicering stoppades: Medarbetare: ${state.entry.namn}`, "aktivitetsloggen");
      await page.goto(`${listUrl}/${state.entry.id}`, { waitUntil: "networkidle" });
      t.equal(await page.getByTestId("draft-bar").getAttribute("data-draft-state"), "draft", "redigeraren: utkast, inte schemalagt");
      await sync(STAFF_CONFIG, "staff-restore");
      state.syncedRequired = false;
    });
  } finally {
    if (state.syncedRequired) await sync(STAFF_CONFIG, "staff-restore").catch(() => {});
    await t.sql("update sites set preview_url = $1, draft_mode = false, locales = $2 where id = $3", [originalPreviewUrl, originalLocales, main.id]);
    await t.sql("delete from preview_sessions where site_id = $1", [main.id]);
    await t.sql("delete from content_drafts where site_id = $1", [main.id]);
    await t.sql("delete from publish_requests where site_id = $1", [main.id]);
    if (state.memberId) await t.sql("delete from users where id = $1", [state.memberId]);
    if (state.roleId) await t.sql("delete from site_roles where id = $1", [state.roleId]);
  }
}
