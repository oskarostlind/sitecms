// De gemensamma README-delarna (scripts/readmes.mjs) stämmer med lib/site-facts.ts och lib/billing/plans.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PACKAGE_DIRS, billingFacts, checkReadmes, entityDescription, introBlock, priceBlock } from "./readmes.mjs";

const PACKAGES = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("alla fem README:er har samma intro och prisavsnitt som källorna", () => {
  for (const r of checkReadmes()) assert.ok(r.ok, `${r.dir}/README.md skiljer sig — kör node scripts/readmes.mjs --write`);
  const intro = introBlock();
  for (const dir of PACKAGE_DIRS) {
    const text = readFileSync(join(PACKAGES, dir, "README.md"), "utf8");
    assert.ok(text.startsWith(`# ${dir}\n\n<!-- sitecms:intro -->\n${intro}\n`), `${dir}: introt står överst`);
    assert.ok(text.includes(entityDescription()), `${dir}: entitetsbeskrivningen ordagrant`);
  }
});

test("priserna i README kommer från plans.ts (Solo 149, Studio 499, Byrå 1 490, 30 dagar, 20 sajter)", () => {
  const facts = billingFacts();
  assert.deepEqual(
    facts.plans.map((p) => [p.name, p.maxSites, p.monthly]),
    [
      ["Solo", 1, 149],
      ["Studio", 5, 499],
      ["Byrå", 20, 1490],
    ],
  );
  assert.equal(facts.trialDays, 30);
  assert.equal(facts.trialMaxSites, 20);
  assert.equal(facts.yearlyIsTenMonths, true);
  const block = priceBlock(facts);
  assert.match(block, /\*\*Solo\*\* 1 sajt, 149 kr\/mån · \*\*Studio\*\* upp till 5 sajter, 499 kr\/mån · \*\*Byrå\*\* upp till 20 sajter, 1 490 kr\/mån/);
  assert.match(block, /30 dagar gratis, inget kort/);
});

test("ingen dokumentation säger `npx sitecms` (paketnamnet finns inte på npm)", () => {
  for (const dir of PACKAGE_DIRS) {
    for (const file of ["README.md", "CHANGELOG.md"]) {
      const text = readFileSync(join(PACKAGES, dir, file), "utf8");
      assert.doesNotMatch(text, /npx sitecms(?![-\w])/, `${dir}/${file}`);
      assert.doesNotMatch(text, /(?<![-\w./@])sitecms (init|sync|doctor|check|pull)\b/, `${dir}/${file}: kommandot heter sitecms-js`);
    }
  }
});
