import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run as runCommand } from "../lib/proc.mjs";
import { FIXTURE_DIR, PACKAGE_DIR, RUN_DIR } from "../lib/env.mjs";
import { apiAt, apiRaw, dismissToasts, waitToast } from "../lib/ui.mjs";

export const name = "collections";
export const description = "Samlingar: schema-sync v2, skapa/ändra/sortera/radera post, obligatoriskt fält, API, v1 byte-identiskt";

const CLI = join(PACKAGE_DIR, "dist", "cli.js");

/** Huvudsajtens sidor (samma som fixturens sitecms.config.ts) + samlingen. */
export const STAFF_CONFIG = {
  version: 2,
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik" },
        { key: "hero.subtitle", label: "Underrubrik" },
        { key: "hero.image", type: "image", label: "Hero-bild" },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
    { slug: "om-oss", title: "Om oss", blocks: [{ key: "om.title", label: "Rubrik" }, { key: "om.body", type: "richtext", label: "Text" }] },
  ],
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      slug: true,
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true },
        { key: "roll", type: "text", label: "Roll", required: true },
        { key: "bio", type: "richtext", label: "Om mig" },
        { key: "timpris", type: "number", label: "Timpris", min: 0 },
      ],
    },
  ],
};

export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const listUrl = `${t.panelUrl}/admin/sites/${main.id}/samlingar/medarbetare`;
  const api = (path) => t.api(path, { key: main.apiKey });
  const state = {};

  const dir = join(RUN_DIR, "collections");
  mkdirSync(dir, { recursive: true });
  const configFile = join(dir, "sitecms.v2.json");
  writeFileSync(configFile, JSON.stringify(STAFF_CONFIG));

  await t.step("före: v1-svaren (content, posts, posts/[slug]) sparas som byte-referens", async () => {
    await t.sql("update sites set draft_mode = false where id = $1", [main.id]);
    state.golden = {};
    for (const path of ["/content", "/posts", "/posts/valkommen"]) {
      const res = await apiRaw(t, path, main.apiKey);
      t.equal(res.status, 200, `GET ${path}`);
      state.golden[path] = res.text;
    }
    state.golden["sites/content"] = (await apiRaw(t, "/content", main.apiKey, `/api/v1/sites/${main.slug}`)).text;
  });

  await t.step("schema-sync v2 (sitecms-next CLI) skapar samlingen → GET …/collections listar den", async () => {
    const res = await runCommand(process.execPath, [CLI, "sync", "--config", configFile], {
      cwd: FIXTURE_DIR,
      env: { ...t.ctx.env, CMS_API_KEY: main.apiKey, CMS_API_URL: t.panelUrl },
      name: "cli-sync-v2",
      check: false,
    });
    const out = res.out.replace(/\u001b\[[0-9;]*m/g, "");
    t.equal(res.code, 0, `exit-kod (${out})`);
    t.includes(out, "Samlingar:", "CLI:t rapporterar samlingarna");
    const list = await api("/collections");
    t.equal(list.status, 200, "GET /collections");
    const staff = list.data.collections.find((c) => c.key === "medarbetare");
    t.assert(staff, "samlingen finns i API:t");
    t.equal(staff.titleField, "namn", "titelfält");
    t.equal(staff.sortable, true, "sorterbar");
    t.equal(staff.fields.map((f) => f.key).join(","), "namn,roll,bio,timpris", "fälten i ordning");
    const viaSlug = await apiAt(t, `/api/v1/sites/${main.slug}/collections`, main.apiKey);
    t.equal(viaSlug.status, 200, "…och via /api/v1/sites/<slug>/collections");
    t.equal(viaSlug.data.collections.length, list.data.collections.length, "samma lista");
  });

  await t.step("`init` i ett tomt projekt bygger sitecms.config med sidor OCH samlingar; `sync` efteråt ändrar inget", async () => {
    const project = join(dir, "init-rundtur");
    rmSync(project, { recursive: true, force: true });
    mkdirSync(join(project, "node_modules"), { recursive: true });
    writeFileSync(join(project, "package.json"), JSON.stringify({ name: "init-rundtur", private: true }) + "\n");
    symlinkSync(PACKAGE_DIR, join(project, "node_modules", "sitecms-next"), "dir");
    // Utan CMS_API_KEY/SITE_URL i miljön (en tom variabel räknas som satt och skulle skugga .env.local).
    const env = { ...t.ctx.env, CMS_API_URL: t.panelUrl };
    for (const name of ["CMS_API_KEY", "CMS_SITE", "SITE_URL", "CMS_SITE_URL"]) delete env[name];
    const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, "");
    const init = await runCommand(process.execPath, [CLI, "init", main.apiKey, "--no-install"], { cwd: project, env, name: "cli-init-rundtur", check: false });
    const initOut = strip(init.out);
    t.equal(init.code, 0, `init exit-kod (${initOut})`);
    const config = readFileSync(join(project, "sitecms.config.mjs"), "utf8");
    t.includes(config, 'key: "medarbetare"', "samlingen finns i configen");
    t.includes(config, 'titleField: "namn"', "titelfältet följer med");
    t.includes(config, '{ key: "timpris", type: "number", label: "Timpris", min: 0 }', "fälten följer med");
    t.includes(readFileSync(join(project, ".env.local"), "utf8"), `CMS_API_URL=${t.panelUrl}`, "CMS_API_URL sparad bredvid nyckeln");
    t.includes(initOut, "Skapade 0 sidor och 0 fält, uppdaterade 0 sidor och 0 fält", "init:s sync ändrar inga sidor");
    t.includes(initOut, "Samlingar: skapade 0, uppdaterade 0.", "init:s sync ändrar inga samlingar");
    // Nästa kommando läser nyckeln och servern ur .env.local (inget i miljön).
    const withoutApiUrl = { ...env };
    delete withoutApiUrl.CMS_API_URL;
    const again = await runCommand(process.execPath, [CLI, "sync"], { cwd: project, env: withoutApiUrl, name: "cli-sync-rundtur", check: false });
    const againOut = strip(again.out);
    t.equal(again.code, 0, `sync exit-kod (${againOut})`);
    t.includes(againOut, `→ ${t.panelUrl}`, "sync går mot panelen från .env.local");
    t.includes(againOut, "Skapade 0 sidor och 0 fält, uppdaterade 0 sidor och 0 fält", "sync ändrar inga sidor");
    t.includes(againOut, "Samlingar: skapade 0, uppdaterade 0.", "sync ändrar inga samlingar");
  });

  await t.step("panelen: menyraden \"Medarbetare\" leder till samlingens lista", async () => {
    state.ctx = await t.loggedInContext(accounts.owner);
    state.page = await t.page(state.ctx);
    state.page.on("dialog", (d) => d.accept());
    const page = state.page;
    await page.goto(`${t.panelUrl}/admin/sites/${main.id}`, { waitUntil: "networkidle" });
    await page.getByRole("link", { name: "Medarbetare", exact: true }).first().click();
    await page.waitForURL((u) => u.pathname.endsWith("/samlingar/medarbetare"), { timeout: 20000 });
    await page.getByTestId("entry-new").waitFor();
  });

  await t.step("skapa post i panelen (\"Spara och publicera\") → API + kundsajten", async () => {
    const page = state.page;
    state.e1 = { namn: `Anna ${stamp}`, roll: "Snickare" };
    await page.getByTestId("entry-new").click();
    await page.waitForURL((u) => u.pathname.endsWith("/ny"), { timeout: 20000 });
    await page.locator("#entry-field-namn").fill(state.e1.namn);
    await page.locator("#entry-field-roll").fill(state.e1.roll);
    await page.locator('[data-field-key="bio"] [contenteditable="true"], #entry-field-bio [contenteditable="true"]').first().click();
    await page.keyboard.type(`Bio för ${stamp}`);
    await page.locator("#entry-field-timpris").fill("650");
    await page.getByTestId("entry-publish").click();
    await waitToast(page, "Publicerad");
    await page.waitForURL((u) => !u.pathname.endsWith("/ny"), { timeout: 20000 });
    state.e1.id = page.url().split("/").pop().split("?")[0];
    const list = await api("/collections/medarbetare");
    t.equal(list.status, 200, "GET /collections/medarbetare");
    const entry = list.data.entries.find((e) => e.id === state.e1.id);
    t.assert(entry, "posten finns i listan");
    t.equal(entry.title, state.e1.namn, "titel = titelfältet");
    t.equal(entry.data.roll, state.e1.roll, "textfält");
    t.equal(entry.data.timpris, 650, "nummerfält");
    t.includes(entry.data.bio.html, `Bio för ${stamp}`, "richtext med html");
    state.e1.slug = entry.slug;
    t.assert(/^anna-/.test(entry.slug), `slug från titeln (${entry.slug})`);
    const one = await api(`/collections/medarbetare/${entry.slug}`);
    t.equal(one.status, 200, "GET /collections/medarbetare/<slug>");
    t.equal(one.data.entry.id, state.e1.id, "rätt post");
    t.equal((await api(`/collections/medarbetare/${state.e1.id}`)).data.entry.slug, entry.slug, "…och via id");
    await t.poll(async () => t.testids((await t.site("/medarbetare")).text, "entry-title").includes(state.e1.namn), {
      timeout: 15000,
      what: "posten på kundsajtens /medarbetare",
    });
  });

  await t.step("obligatoriskt fält tomt → \"Spara och publicera\" stoppas med fältfel, ingen post skapas", async () => {
    const page = state.page;
    state.e2 = { namn: `Bertil ${stamp}`, roll: "Elektriker" };
    await page.goto(`${listUrl}/ny`, { waitUntil: "networkidle" });
    await page.locator("#entry-field-namn").fill(state.e2.namn);
    await page.getByTestId("entry-publish").click();
    await page.getByTestId("entry-field-errors").waitFor();
    t.includes(await page.locator("main").innerText(), "Roll måste fyllas i", "felet visas vid fältet");
    t.assert(page.url().endsWith("/ny"), "kvar på formuläret");
    const rows = await t.sql("select 1 from entries where site_id = $1 and data->>'namn' = $2", [main.id, state.e2.namn]);
    t.equal(rows.length, 0, "ingen post skapad");
  });

  await t.step("fyll i fältet och Spara → opublicerad post, syns inte i API:t (404)", async () => {
    const page = state.page;
    await page.locator("#entry-field-roll").fill(state.e2.roll);
    await page.getByTestId("entry-save").click();
    await page.waitForURL((u) => !u.pathname.endsWith("/ny"), { timeout: 20000 });
    state.e2.id = page.url().split("/").pop().split("?")[0];
    const [row] = await t.sql("select published, slug from entries where id = $1", [state.e2.id]);
    t.equal(row.published, false, "posten är opublicerad");
    state.e2.slug = row.slug;
    t.equal((await api(`/collections/medarbetare/${row.slug}`)).status, 404, "opublicerad post: 404");
    t.equal((await api(`/collections/medarbetare/${state.e2.id}`)).status, 404, "…även via id");
    const list = await api("/collections/medarbetare");
    t.assert(!list.data.entries.some((e) => e.id === state.e2.id), "inte i listan");
    t.excludes(JSON.stringify(list.data), state.e2.namn, "namnet läcker inte");
    await page.reload({ waitUntil: "networkidle" });
    t.includes(await page.getByTestId("entry-status").first().innerText(), "Utkast", "panelen visar posten som opublicerad");
  });

  await t.step("Publicera → posten syns; ändra + Spara → API uppdaterat", async () => {
    const page = state.page;
    await dismissToasts(page);
    await page.getByTestId("entry-publish").click();
    await waitToast(page, "Publicerad");
    t.equal((await api(`/collections/medarbetare/${state.e2.slug}`)).data.entry.data.roll, state.e2.roll, "publicerad med roll");
    await dismissToasts(page);
    await page.locator("#entry-field-roll").fill("Elinstallatör");
    await page.getByTestId("entry-save").click();
    await waitToast(page, "Sparat");
    t.equal((await api(`/collections/medarbetare/${state.e2.slug}`)).data.entry.data.roll, "Elinstallatör", "ändringen syns direkt");
  });

  await t.step("sortera: flytta posten uppåt i listan → API:t levererar ny ordning", async () => {
    const page = state.page;
    const order = async () => (await api("/collections/medarbetare")).data.entries.map((e) => e.id).filter((id) => id === state.e1.id || id === state.e2.id);
    t.equal((await order()).join(","), `${state.e1.id},${state.e2.id}`, "ordning före");
    await page.goto(listUrl, { waitUntil: "networkidle" });
    await page.locator(`[data-testid="collection-entry-row"][data-entry-id="${state.e2.id}"]`).getByTestId("entry-move-up").click();
    await t.poll(async () => (await order()).join(",") === `${state.e2.id},${state.e1.id}`, { what: "ny ordning i API:t" });
    await page.reload({ waitUntil: "networkidle" });
    const rows = await page.getByTestId("collection-entry-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-entry-id")));
    t.assert(rows.indexOf(state.e2.id) < rows.indexOf(state.e1.id), "listan i panelen visar samma ordning efter omladdning");
  });

  await t.step("radera post (bekräftelse) → 404 i API:t och borta från kundsajten", async () => {
    const page = state.page;
    await page.goto(`${listUrl}/${state.e1.id}`, { waitUntil: "networkidle" });
    await page.getByTestId("entry-delete").click();
    await page.waitForURL((u) => u.pathname.endsWith("/samlingar/medarbetare"), { timeout: 20000 });
    t.equal((await api(`/collections/medarbetare/${state.e1.slug}`)).status, 404, "raderad post: 404");
    t.equal((await t.sql("select count(*)::int as n from entries where id = $1", [state.e1.id]))[0].n, 0, "raden borta");
    await t.poll(async () => !t.testids((await t.site("/medarbetare")).text, "entry-title").includes(state.e1.namn), {
      timeout: 15000,
      what: "posten borta från kundsajten",
    });
    t.equal((await api("/collections/okand-samling")).status, 404, "okänd samling: 404");
  });

  await t.step("v1-svaren för content/posts är byte-identiska med före samlingarna", async () => {
    for (const path of ["/content", "/posts", "/posts/valkommen"]) {
      const res = await apiRaw(t, path, main.apiKey);
      t.equal(res.text, state.golden[path], `GET ${path} byte-identiskt`);
    }
    t.equal((await apiRaw(t, "/content", main.apiKey, `/api/v1/sites/${main.slug}`)).text, state.golden["sites/content"], "…även via /sites/<slug>");
  });
}
