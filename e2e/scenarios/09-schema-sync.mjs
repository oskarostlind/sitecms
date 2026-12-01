import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { run as runCommand } from "../lib/proc.mjs";
import { FIXTURE_DIR, PACKAGE_DIR, RUN_DIR } from "../lib/env.mjs";

export const name = "schema-sync";
export const description = "Schema-sync via sitecms-next CLI mot lokala panelen";

const CLI = join(PACKAGE_DIR, "dist", "cli.js");

export async function run(t) {
  const { main, last } = t.fixtures;
  const dir = join(RUN_DIR, "schema-sync");
  mkdirSync(dir, { recursive: true });

  const cli = (args, { key = main.apiKey, config } = {}) =>
    runCommand(process.execPath, [CLI, ...args, ...(config ? ["--config", config] : [])], {
      cwd: FIXTURE_DIR,
      env: { ...t.ctx.env, CMS_API_KEY: key, CMS_API_URL: t.panelUrl },
      name: `cli-${args[0]}`,
      check: false,
    });
  const strip = (s) => s.replace(/\u001b\[[0-9;]*m/g, "");

  // Huvudsajtens riktiga struktur (samma som e2e/fixtures/next/sitecms.config.ts) — --prune nedan får
  // bara ta bort det scenariot själv lagt till.
  const core = [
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
    {
      slug: "om-oss",
      title: "Om oss",
      blocks: [
        { key: "om.title", label: "Rubrik" },
        { key: "om.body", type: "richtext", label: "Text" },
      ],
    },
  ];
  const withExtras = JSON.parse(JSON.stringify(core));
  withExtras[0].blocks.push({ key: "hero.cta", label: "Knapptext", default: "Boka nu" });
  withExtras.push({
    slug: "kontakt",
    title: "Kontakt",
    description: "Hitta hit",
    blocks: [
      { key: "kontakt.telefon", label: "Telefon", default: "090-123 45" },
      { key: "kontakt.karta", type: "image", label: "Karta", default: "/placeholder.svg", defaultAlt: "Karta" },
    ],
  });
  const extraConfig = join(dir, "extra.json");
  const withoutExtras = join(dir, "utan-extra.json");
  writeFileSync(extraConfig, JSON.stringify({ version: 1, pages: withExtras }));
  writeFileSync(withoutExtras, JSON.stringify({ version: 1, pages: core }));

  await t.step("`check` med rätt nyckel: ansluten (exit 0)", async () => {
    const res = await cli(["check"]);
    t.equal(res.code, 0, `exit-kod (${strip(res.out)})`);
    t.includes(strip(res.out), "E2E Testsajt", "visar sajtens namn");
  });

  await t.step("`check` med fel nyckel: exit ≠ 0", async () => {
    const res = await cli(["check"], { key: "scms_fel_nyckel" });
    t.assert(res.code !== 0, "fel nyckel ska ge exit ≠ 0");
  });

  await t.step("`sync` skapar nya fält och en ny sida, kundens värden skrivs aldrig över", async () => {
    const titleBefore = (await t.sql("select value from blocks where id = $1", [main.home.blocks["hero.title"]]))[0].value;
    const res = await cli(["sync"], { config: extraConfig });
    const out = strip(res.out);
    t.equal(res.code, 0, `exit-kod (${out})`);
    t.includes(out, "Skapade 1 sidor och 3 fält", "rapporterar skapade sidor och fält");
    const blocks = await t.sql("select p.slug, b.key, b.value from blocks b join pages p on p.id = b.page_id where b.site_id = $1 and (b.key like 'hero.cta' or b.key like 'kontakt.%') order by b.key", [main.id]);
    t.equal(blocks.map((b) => `${b.slug}/${b.key}=${b.value}`).join("|"), "home/hero.cta=Boka nu|kontakt/kontakt.karta=/placeholder.svg|kontakt/kontakt.telefon=090-123 45", "nya block med defaultvärden");
    const titleAfter = (await t.sql("select value from blocks where id = $1", [main.home.blocks["hero.title"]]))[0].value;
    t.equal(titleAfter, titleBefore, "befintligt innehåll (hero.title) orört");
    const [site] = await t.sql("select last_schema_sync_at from sites where id = $1", [main.id]);
    t.assert(site.last_schema_sync_at, "lastSchemaSyncAt satt");
  });

  await t.step("innehållsändring i panelen överlever en ny sync; sync är idempotent", async () => {
    await t.sql("update blocks set value = 'Kundens egen knapptext' where site_id = $1 and key = 'hero.cta'", [main.id]);
    const res = await cli(["sync"], { config: extraConfig });
    const out = strip(res.out);
    t.equal(res.code, 0, `exit-kod (${out})`);
    t.includes(out, "Skapade 0 sidor och 0 fält, uppdaterade 0 sidor och 0 fält", "inget att göra andra gången");
    const [row] = await t.sql("select value from blocks where site_id = $1 and key = 'hero.cta'", [main.id]);
    t.equal(row.value, "Kundens egen knapptext", "kundens värde bevarat");
  });

  await t.step("`pull` visar strukturen som JSON med de nya fälten", async () => {
    const res = await cli(["pull"]);
    t.equal(res.code, 0, "exit-kod");
    const json = JSON.parse(strip(res.out.slice(res.out.indexOf("{"))));
    t.assert(json.pages.some((p) => p.slug === "kontakt"), "sidan kontakt finns i pull");
  });

  await t.step("fält som tas ur configen rapporteras som orphans och behålls; --prune tar bort dem", async () => {
    const res = await cli(["sync"], { config: withoutExtras });
    const out = strip(res.out);
    t.equal(res.code, 0, `exit-kod (${out})`);
    t.includes(out, "finns i sitecms men inte i configen", "orphan-varning");
    t.includes(out, "hero.cta", "orphan hero.cta nämns");
    t.equal((await t.sql("select count(*)::int as n from blocks where site_id = $1 and key = 'hero.cta'", [main.id]))[0].n, 1, "block behålls utan --prune");

    const pruned = await cli(["sync", "--prune"], { config: withoutExtras });
    t.equal(pruned.code, 0, `exit-kod (${strip(pruned.out)})`);
    t.equal((await t.sql("select count(*)::int as n from blocks where site_id = $1 and key = 'hero.cta'", [main.id]))[0].n, 0, "hero.cta borttaget med --prune");
    t.equal((await t.sql("select count(*)::int as n from pages where site_id = $1 and slug = 'kontakt'", [main.id]))[0].n, 0, "sidan kontakt borttagen med --prune");
    t.equal((await t.sql("select count(*)::int as n from blocks where id = $1", [main.home.blocks["hero.title"]]))[0].n, 1, "deklarerade block är kvar");
  });

  await t.step("ogiltig config stoppar synken med exit ≠ 0 och ändrar inget", async () => {
    const bad = join(dir, "ogiltig.json");
    writeFileSync(bad, JSON.stringify({ version: 1, pages: [{ slug: "Ogiltig Slug!", title: "X", blocks: [] }] }));
    const before = (await t.sql("select count(*)::int as n from pages where site_id = $1", [main.id]))[0].n;
    const res = await cli(["sync"], { config: bad });
    t.assert(res.code !== 0, "ogiltig config ska ge exit ≠ 0");
    t.equal((await t.sql("select count(*)::int as n from pages where site_id = $1", [main.id]))[0].n, before, "inga sidor skapade");
  });

  await t.step("låst sajt: `sync` varnar men avslutar med exit 0 (kundens bygge bryts aldrig)", async () => {
    await t.sql("update billing_accounts set status = 'canceled' where user_id = $1", [t.fixtures.accounts.lastOwner.id]);
    try {
      const res = await cli(["sync"], { key: last.apiKey, config: extraConfig });
      const out = strip(res.out);
      t.equal(res.code, 0, `exit-kod (${out})`);
      t.includes(out, "låst", "varnar om låst panel");
      t.equal((await t.sql("select count(*)::int as n from pages where site_id = $1 and slug = 'kontakt'", [last.id]))[0].n, 0, "ingenting skrevs");
    } finally {
      await t.sql("update billing_accounts set status = 'active' where user_id = $1", [t.fixtures.accounts.lastOwner.id]);
    }
  });
}
