import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run as runCommand } from "../lib/proc.mjs";
import { FIXTURE_DIR, PACKAGE_DIR, RUN_DIR } from "../lib/env.mjs";
import { dismissToasts, waitToast } from "../lib/ui.mjs";
import { STAFF_CONFIG } from "./14-collections.mjs";

export const name = "sortering";
export const description =
  "Dra-och-släpp-sortering av poster i en sorterbar samling: ny ordning sparas, syns i API:t och efter omladdning; dra tillbaka; inget sparas när ordningen är oförändrad";

const CLI = join(PACKAGE_DIR, "dist", "cli.js");

/**
 * Dra-och-släpp finns bara för samlingarnas poster (components/collections/EntryList.tsx,
 * inbyggd HTML5-drag). Tjänster sorteras med upp/ner-knappar (05-services), poster med
 * upp/ner-knappar provas i 14-collections.
 */
export async function run(t) {
  const { accounts, main } = t.fixtures;
  const stamp = Date.now().toString(36);
  const listUrl = `${t.panelUrl}/admin/sites/${main.id}/samlingar/medarbetare`;
  const api = (path) => t.api(path, { key: main.apiKey });
  const state = { ids: [] };

  const apiOrder = async () => (await api("/collections/medarbetare")).data.entries.map((e) => e.id).filter((id) => state.ids.includes(id));
  const listOrder = async (page) =>
    (await page.getByTestId("collection-entry-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-entry-id")))).filter((id) =>
      state.ids.includes(id),
    );
  const row = (page, id) => page.locator(`[data-testid="collection-entry-row"][data-entry-id="${id}"]`);
  const auditCount = async () =>
    (await t.sql("select count(*)::int as n from audit_logs where site_id = $1 and action like 'entries.%'", [main.id]))[0].n;

  await t.step("förberedelse: samlingen synkas och tre publicerade poster läggs först i ordningen", async () => {
    const dir = join(RUN_DIR, "sortering");
    mkdirSync(dir, { recursive: true });
    const file = join(dir, "sitecms.json");
    writeFileSync(file, JSON.stringify(STAFF_CONFIG));
    const res = await runCommand(process.execPath, [CLI, "sync", "--config", file], {
      cwd: FIXTURE_DIR,
      env: { ...t.ctx.env, CMS_API_KEY: main.apiKey, CMS_API_URL: t.panelUrl },
      name: "cli-sync-sortering",
      check: false,
    });
    t.equal(res.code, 0, `schema-sync (${res.out.replace(/\u001b\[[0-9;]*m/g, "").trim().slice(-300)})`);
    const [collection] = await t.sql("select id from collections where site_id = $1 and key = 'medarbetare'", [main.id]);
    t.assert(collection, "samlingen finns");
    const [{ min }] = await t.sql("select coalesce(min(sort_order), 0)::int as min from entries where collection_id = $1", [collection.id]);
    for (const [i, letter] of ["A", "B", "C"].entries()) {
      const [entry] = await t.sql(
        `insert into entries (site_id, collection_id, slug, data, sort_order, published, published_at)
         values ($1, $2, $3, $4, $5, true, now()) returning id`,
        [main.id, collection.id, `sortering-${letter.toLowerCase()}-${stamp}`, { namn: `Sortering ${letter} ${stamp}`, roll: "Testare" }, min - 10 + i],
      );
      state.ids.push(entry.id);
    }
    t.equal((await apiOrder()).join(","), state.ids.join(","), "API:t: A, B, C");
  });

  await t.step("ägaren drar C överst med greppet → \"Ordningen sparades\", API:t och listan efter omladdning: C, A, B", async () => {
    const ctx = await t.loggedInContext(accounts.owner);
    const page = await t.page(ctx);
    state.page = page;
    await page.goto(listUrl, { waitUntil: "networkidle" });
    const [a, b, c] = state.ids;
    t.equal((await listOrder(page)).join(","), `${a},${b},${c}`, "listan före");
    const before = await auditCount();
    await row(page, c).locator('[title="Dra för att flytta"]').dragTo(row(page, a));
    await waitToast(page, "Ordningen sparades");
    t.equal((await listOrder(page)).join(","), `${c},${a},${b}`, "listan direkt efter släpp");
    await t.poll(async () => (await apiOrder()).join(",") === `${c},${a},${b}`, { what: "ny ordning i API:t" });
    t.equal(await auditCount(), before + 1, "en aktivitetsrad för omsorteringen");
    await page.reload({ waitUntil: "networkidle" });
    t.equal((await listOrder(page)).join(","), `${c},${a},${b}`, "samma ordning efter omladdning");
  });

  await t.step("dra A längst ner → C, B, A (dra nedåt fungerar också)", async () => {
    const page = state.page;
    const [a, b, c] = state.ids;
    await dismissToasts(page);
    await row(page, a).locator('[title="Dra för att flytta"]').dragTo(row(page, b));
    await waitToast(page, "Ordningen sparades");
    await t.poll(async () => (await apiOrder()).join(",") === `${c},${b},${a}`, { what: "C, B, A i API:t" });
    await page.reload({ waitUntil: "networkidle" });
    t.equal((await listOrder(page)).join(","), `${c},${b},${a}`, "listan efter omladdning");
  });

  await t.step("släpp på samma plats → ingenting sparas (ingen toast, ingen aktivitetsrad)", async () => {
    const page = state.page;
    const [, b] = state.ids;
    await dismissToasts(page);
    const before = await auditCount();
    await row(page, b).locator('[title="Dra för att flytta"]').dragTo(row(page, b));
    await page.waitForTimeout(1500);
    t.equal(await page.getByLabel("Aviseringar").getByText("Ordningen sparades").count(), 0, "ingen toast");
    t.equal(await auditCount(), before, "ingen aktivitetsrad");
  });

  await t.step("sökt lista → inga grepp och ingen dra-och-släpp", async () => {
    const page = state.page;
    await page.goto(`${listUrl}?q=Sortering`, { waitUntil: "networkidle" });
    t.equal(await page.locator('[title="Dra för att flytta"]').count(), 0, "inga grepp i sökt lista");
    const draggable = await page.getByTestId("collection-entry-row").evaluateAll((els) => els.filter((e) => e.getAttribute("draggable") === "true").length);
    t.equal(draggable, 0, "inga dragbara rader");
  });

  await t.step("städning: testposterna tas bort", async () => {
    await t.sql("delete from entries where id = any($1::uuid[])", [state.ids]);
  });
}
