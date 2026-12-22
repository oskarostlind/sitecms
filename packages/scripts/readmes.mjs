#!/usr/bin/env node
/**
 * De gemensamma delarna i paketens README:er — exakt samma text i alla fem.
 *
 *   node scripts/readmes.mjs           kontrollerar (exit 1 om något skiljer)
 *   node scripts/readmes.mjs --write   skriver om delarna mellan markörerna
 *
 * Delarna står mellan HTML-kommentarer (syns inte på npm):
 *   <!-- sitecms:intro -->  engelskt stycke + entitetsbeskrivningen  <!-- /sitecms:intro -->
 *   <!-- sitecms:pris -->   avsnittet "## Pris"                       <!-- /sitecms:pris -->
 *
 * Källor (ändra där, inte i README:erna): entitetsbeskrivningen och
 * provperioden i lib/site-facts.ts / lib/billing/plans.ts (TRIAL_DAYS,
 * TRIAL_MAX_SITES, PLANS, årspris = 10 × månadspris). Inga beroenden.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PACKAGES = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REPO = resolve(PACKAGES, "..");

export const PACKAGE_DIRS = ["sitecms-js", "sitecms-next", "sitecms-astro", "sitecms-nuxt", "sitecms-sveltekit"];

/** ENTITY_DESCRIPTION ur lib/site-facts.ts, ordagrant. */
export function entityDescription(text = readFileSync(join(REPO, "lib/site-facts.ts"), "utf8")) {
  const m = text.match(/export const ENTITY_DESCRIPTION\s*=\s*\n?\s*"((?:[^"\\]|\\.)*)"/);
  if (!m) throw new Error("Hittar inte ENTITY_DESCRIPTION i lib/site-facts.ts");
  return JSON.parse(`"${m[1]}"`);
}

/** Planer, provperiod och årsregel ur lib/billing/plans.ts. */
export function billingFacts(text = readFileSync(join(REPO, "lib/billing/plans.ts"), "utf8")) {
  const num = (name) => {
    const m = text.match(new RegExp(`export const ${name}\\s*=\\s*(\\d+)`));
    if (!m) throw new Error(`Hittar inte ${name} i lib/billing/plans.ts`);
    return Number(m[1]);
  };
  const plans = [...text.matchAll(/plan\("([a-z]+)",\s*"([^"]+)",\s*(?:"[^"]*"|tx\("[^"]*",\s*"[^"]*"\)),\s*(\d+),\s*(\d+)/g)].map((m) => ({
    id: m[1],
    name: m[2],
    maxSites: Number(m[3]),
    monthly: Number(m[4]),
  }));
  if (plans.length === 0) throw new Error("Hittar inga planer i lib/billing/plans.ts");
  return { trialDays: num("TRIAL_DAYS"), trialMaxSites: num("TRIAL_MAX_SITES"), plans, yearlyIsTenMonths: /yearly:\s*monthly\s*\*\s*10\b/.test(text) };
}

/** "1 490" — svensk tusentalsavgränsning (vanligt mellanslag i README). */
function kr(amount) {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function introBlock(facts = billingFacts(), entity = entityDescription()) {
  return [
    "sitecms is a Swedish headless CMS for small businesses: the business owner edits",
    "texts, images, news, services and prices on their own website, and the developer",
    "connects the site with one npm package: `sitecms-next` (Next.js 14.2 or later),",
    "`sitecms-astro` (Astro 5 or later), `sitecms-nuxt` (Nuxt 4), `sitecms-sveltekit`",
    "(SvelteKit 2 or 3 with Svelte 5) or the framework-agnostic core `sitecms-js`, each a typed",
    "client plus a one-command setup with live preview. Drafts, scheduled publishing,",
    "version history, multiple languages, custom content types and custom roles are",
    "included in every plan. The admin panel is in Swedish and English, support is in",
    `Swedish, and prices are in SEK. There are ${facts.trialDays} days free without a card. More at`,
    "[sitecms.se](https://sitecms.se).",
    "",
    entity,
  ].join("\n");
}

export function priceBlock(facts = billingFacts()) {
  if (!facts.yearlyIsTenMonths) throw new Error("plans.ts: årspriset är inte längre 10 × månadspriset — uppdatera texten.");
  const sites = (n) => (n === 1 ? "1 sajt" : `upp till ${n} sajter`);
  const parts = facts.plans.map((p) => `**${p.name}** ${sites(p.maxSites)}, ${kr(p.monthly)} kr/mån`);
  return [
    "## Pris",
    "",
    `- **${facts.trialDays} dagar gratis, inget kort.** Under provperioden ingår allt, upp till ${facts.trialMaxSites} sajter.`,
    "- Därefter betalar kontot för en plan (priset gäller per konto, inte per sajt):",
    `  ${parts.join(" · ")}. Allt ingår i alla planer, de skiljer sig bara i antal sajter.`,
    "  Årsbetalning kostar tio månader i stället för tolv.",
    "- **Ingen moms tillkommer** — priset är hela beloppet.",
    "- Aktuella priser och planer: <https://sitecms.se/priser>",
    "",
    "**Gratis efter provperioden:** Hobby gäller en sajt där kontot är enda medlem, med alla funktioner.",
    "",
    "**Utan abonnemang:** har kontot fler sajter eller medlemmar när provperioden är slut och",
    "inget aktivt abonnemang låses panelen så att ingen kan redigera. Innehålls-API:t",
    "fortsätter svara, så sajten visar det innehåll som sparades senast. CLI:ts `sync`",
    "(`sitecms-next sync`, `sitecms-astro sync`, `sitecms-nuxt sync`, `sitecms-sveltekit sync`",
    "eller `sitecms-js sync`) hoppar då över synken med en varning i byggloggen och avslutas",
    "ändå med exit-kod 0, så bygget går igenom. Abonnemang hanteras på",
    "<https://sitecms.se/admin/abonnemang>.",
  ].join("\n");
}

const MARKERS = {
  intro: ["<!-- sitecms:intro -->", "<!-- /sitecms:intro -->"],
  pris: ["<!-- sitecms:pris -->", "<!-- /sitecms:pris -->"],
};

/** Ersätter innehållet mellan markörerna. Kastar om en markör saknas. */
export function applyBlocks(readme, blocks) {
  let out = readme;
  for (const [name, body] of Object.entries(blocks)) {
    const [open, close] = MARKERS[name];
    const a = out.indexOf(open);
    const b = out.indexOf(close);
    if (a < 0 || b < a) throw new Error(`markören ${open} … ${close} saknas`);
    out = `${out.slice(0, a + open.length)}\n${body}\n${out.slice(b)}`;
  }
  return out;
}

/** { dir, ok, expected, actual } per paket. */
export function checkReadmes({ write = false } = {}) {
  const blocks = { intro: introBlock(), pris: priceBlock() };
  return PACKAGE_DIRS.map((dir) => {
    const path = join(PACKAGES, dir, "README.md");
    const actual = readFileSync(path, "utf8");
    const expected = applyBlocks(actual, blocks);
    if (write && expected !== actual) writeFileSync(path, expected);
    return { dir, ok: expected === actual, expected, actual };
  });
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const write = process.argv.includes("--write");
  const results = checkReadmes({ write });
  for (const r of results) console.log(`${r.ok ? "✔" : write ? "✎" : "✖"} ${r.dir}/README.md`);
  if (!write && results.some((r) => !r.ok)) {
    console.error("README:erna skiljer sig från källorna — kör `node scripts/readmes.mjs --write`.");
    process.exit(1);
  }
}
