#!/usr/bin/env node
/**
 * sitecms-nuxt CLI
 *
 *   sitecms-nuxt init [nyckel] [--force] [--no-install]       Koppla projektet till sitecms (en gång)
 *   sitecms-nuxt sync [--prune] [--strict] [--config <fil>]   Synka sajtens fält till sitecms
 *   sitecms-nuxt pull                                         Visa strukturen som finns i sitecms
 *   sitecms-nuxt check                                        Kontrollera nyckeln och webhooken
 *   sitecms-nuxt doctor                                       Gå igenom hela kopplingen
 *
 * Det enda som krävs är CMS_API_KEY. Motorn (sync, pull, check, doctor och det
 * generiska i init) finns i sitecms-js/cli — även `.env` (Nuxt läser inte
 * .env.local; `envFile`) och `pregenerate` (`nuxt generate` kör inte prebuild;
 * `syncScripts`). Här finns det Nuxt-specifika: modulen i nuxt.config och
 * instruktionerna.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCS_URL, maskRevalidateUrl, runCli } from "sitecms-js/cli";
import type { InitContext } from "sitecms-js/cli";
import { addModuleToNuxtConfig } from "./cli-helpers.js";

const CLI_FILE = fileURLToPath(import.meta.url);
const NUXT_CONFIGS = ["nuxt.config.ts", "nuxt.config.mts", "nuxt.config.js", "nuxt.config.mjs"];

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.1.1";
  } catch {
    return "0.1.1";
  }
}

type NuxtState = { configFile: string | null; moduleResult: "added" | "present" | "manual" | "no-config"; isNuxt: boolean };

function nuxtState(ctx: InitContext): NuxtState {
  if (!ctx.state.nuxt) {
    ctx.state.nuxt = {
      configFile: NUXT_CONFIGS.find((f) => existsSync(resolve(ctx.cwd, f))) ?? null,
      moduleResult: "no-config",
      isNuxt: Boolean(ctx.dependencies.nuxt),
    } satisfies NuxtState;
  }
  return ctx.state.nuxt as NuxtState;
}

/** Modulen i nuxt.config. Skrivs aldrig över (`.env` och .gitignore sköter sitecms-js/cli via `envFile`). */
function writeFiles(ctx: InitContext) {
  const state = nuxtState(ctx);

  if (!state.configFile) {
    state.moduleResult = "no-config";
    return;
  }
  const configPath = resolve(ctx.cwd, state.configFile);
  const edit = addModuleToNuxtConfig(readFileSync(configPath, "utf8"));
  state.moduleResult = edit.result;
  if (edit.result === "added") {
    writeFileSync(configPath, edit.text);
    ctx.done.push(`'sitecms-nuxt' i modules i ${state.configFile}`);
  } else if (edit.result === "present") {
    ctx.skipped.push(`${state.configFile} (modulen finns redan)`);
  }
}

function printSummary(ctx: InitContext) {
  const { log } = ctx;
  if (ctx.info.revalidateUrl) {
    log(`  Revalidate-URL i sitecms: ${maskRevalidateUrl(ctx.info.revalidateUrl)}`);
  } else {
    log("  Revalidate-URL:en sätts automatiskt när produktionsbygget körs hos webbhotellet (om det");
    log("  anger sajtens adress; annars sätt SITE_URL=https://din-domän.se eller fyll i");
    log("  https://din-domän.se/api/sitecms/revalidate under Integration i panelen).");
  }
  log("  Helt statisk sajt (nuxt generate)? Då finns ingen server att anropa: klistra i stället in");
  log("  webbhotellets deploy hook som revalidate-URL i panelen (sajten byggs om när kunden sparar).");
}

function printNextSteps(ctx: InitContext) {
  const { log, c } = ctx;
  const state = nuxtState(ctx);
  if (!state.isNuxt) {
    log("");
    log(c.yellow("  ⚠ nuxt finns inte i package.json — det här ser inte ut som ett Nuxt-projekt. Modulen kräver Nuxt 4."));
  }
  if (state.moduleResult === "manual" || state.moduleResult === "no-config") {
    const file = state.configFile ?? "nuxt.config.ts";
    log("");
    log(c.bold("Lägg till modulen") + c.dim(` (${state.configFile ? `${file} gick inte att ändra automatiskt` : "ingen nuxt.config hittades"}):`));
    log(c.dim("       export default defineNuxtConfig({"));
    log(c.dim("         modules: ['sitecms-nuxt'],"));
    log(c.dim("       });"));
  }
  log("");
  log(c.bold("Hämta innehåll") + c.dim(" (på sidorna — nyckeln stannar på servern, composables auto-importeras):"));
  log(c.dim("       const { data: content } = await useSitecmsContent();"));
  log(c.dim("       const { data: posts } = await useSitecmsPosts();"));
  log(c.dim("       const { data: post } = await useSitecmsPost(route.params.slug as string);"));
  log("");
  log(c.bold("Live-förhandsgranskning och trafik") + c.dim(" (på som standard — rutterna, pluginen och headern läggs till av modulen):"));
  log("  Markera redigerbara element i mallarna med editable():");
  log(c.dim("       <h1 v-bind=\"editable('home', 'hero.title')\">…</h1>"));
  log("  Ta bort X-Frame-Options om sajten sätter den (CSP frame-ancestors ersätter den).");
  log("  Trafik och förhandsgranskning kräver en server (SSR/hybrid), inte helt statiska sajter.");
  log("");
  log(c.bold("Deploy hook") + c.dim(" (förrenderade sidor som bara en ny deploy uppdaterar):"));
  log(c.dim("       SITECMS_DEPLOY_HOOK_URL=https://… (anropas av /api/sitecms/revalidate efter att cachen tömts)"));
  log(c.dim(`  Mer: ${DOCS_URL}`));
}

await runCli({
  bin: "sitecms-nuxt",
  packageName: "sitecms-nuxt",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms-nuxt — koppla en Nuxt-sajt till sitecms",
  buildCommand: "nuxt build",
  // Nuxt läser .env (inte .env.local) i dev och vid bygget.
  envFile: ".env",
  // `nuxt generate` kör pregenerate, inte prebuild.
  syncScripts: ["pregenerate"],
  initHelp: [
    "Kopplar projektet: verifierar API-nyckeln, sparar CMS_API_KEY i .env",
    "(Nuxt läser inte .env.local), lägger 'sitecms-nuxt' i modules i nuxt.config,",
    'skapar sitecms.config.ts, lägger till "prebuild" och "pregenerate":',
    '"sitecms-nuxt sync" och synkar. Rutterna (revalidate, events, preview) och',
    "pluginen läggs till av modulen själv — inga filer att skapa. Skriver ut",
    "nästa steg. Körs i katalogen med package.json (--force: spara ändå bara",
    "nyckeln). Kan köras flera gånger. sitecms.config skrivs aldrig över; .env,",
    ".gitignore, package.json och nuxt.config kompletteras med en rad var utan",
    "att annat ändras. En annan CMS_API_KEY i .env ersätts bara efter bekräftelse",
    "eller med --force, och den gamla raden kommenteras ut.",
  ],
  writeFiles,
  printSummary,
  printNextSteps,
});
