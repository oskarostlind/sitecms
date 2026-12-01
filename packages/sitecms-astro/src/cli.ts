#!/usr/bin/env node
/**
 * sitecms-astro CLI
 *
 *   sitecms-astro init [nyckel] [--force] [--no-install]       Koppla projektet till sitecms (en gång)
 *   sitecms-astro sync [--prune] [--strict] [--config <fil>]   Synka sajtens fält till sitecms
 *   sitecms-astro pull                                         Visa strukturen som finns i sitecms
 *   sitecms-astro check                                        Kontrollera nyckeln och webhooken
 *   sitecms-astro doctor                                       Gå igenom hela kopplingen
 *
 * Det enda som krävs är CMS_API_KEY. CMS_API_URL (default https://sitecms.se) och CMS_SITE (äldre
 * slug-routes) är valfria. Variablerna läses från miljön, eller från .env.local / .env i
 * projektroten. `init` lägger till "prebuild": "sitecms-astro sync" i package.json så att
 * strukturen synkas vid varje bygge.
 *
 * Motorn (sync, pull, check, doctor och det generiska i init) finns i sitecms-js/cli; här finns det
 * Astro-specifika: integrationen i astro.config, sitecms.config utifrån koden och instruktionerna.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCS_URL, CONFIG_NAMES, apiBase, maskRevalidateUrl, runCli } from "./cli-engine.js";
import type { InitContext } from "./cli-engine.js";
import {
  ASTRO_CONFIG_NAMES,
  addIntegrationToAstroConfig,
  describeAstroConfig,
  guessPagesFromSources,
  hasSitecmsIntegration,
  manualIntegrationSnippet,
  readSourceFiles,
  renderGuessedConfig,
} from "./cli-helpers.js";
import { astroDoctorLines } from "./cli-doctor.js";

const CLI_FILE = fileURLToPath(import.meta.url);

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.1.1";
  } catch {
    return "0.1.1";
  }
}

function findAstroConfig(cwd: string): string | null {
  const name = ASTRO_CONFIG_NAMES.find((n) => existsSync(resolve(cwd, n)));
  return name ? resolve(cwd, name) : null;
}

type AstroState = { configPath: string | null; adapter: string | null; output: "server" | "static" | "unknown"; integration: boolean };

function astroState(ctx: InitContext): AstroState {
  if (!ctx.state.astro) {
    const configPath = findAstroConfig(ctx.cwd);
    const text = configPath ? readFileSync(configPath, "utf8") : "";
    const { adapter, output } = describeAstroConfig(text);
    ctx.state.astro = { configPath, adapter, output, integration: hasSitecmsIntegration(text) } satisfies AstroState;
  }
  return ctx.state.astro as AstroState;
}

/** Finns det redan en struktur (sidor eller samlingar) i sitecms? Då skapar den generiska init configen därifrån. */
async function schemaHasStructure(ctx: InitContext): Promise<boolean> {
  const key = (process.env.CMS_API_KEY ?? "").trim();
  if (!key) return false;
  try {
    // Nyckel-routen, aldrig CMS_SITE (som init heller inte använder).
    const res = await fetch(`${apiBase(process.env.CMS_API_URL, "")}/schema`, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return false;
    const json = (await res.json()) as { pages?: unknown; collections?: unknown };
    return (Array.isArray(json.pages) && json.pages.length > 0) || (Array.isArray(json.collections) && json.collections.length > 0);
  } catch {
    return false;
  }
}

/** Integrationen i astro.config och sitecms.config utifrån koden. Befintliga filer skrivs aldrig över. */
async function writeFiles(ctx: InitContext) {
  // 1. astro.config
  const state = astroState(ctx);
  if (!state.configPath) {
    ctx.notes.push(`Hittar ingen astro.config.(mjs|ts|js) — lägg till integrationen själv:\n${manualIntegrationSnippet().map((l) => `        ${l}`).join("\n")}`);
  } else if (state.integration) {
    ctx.skipped.push(`${ctx.rel(state.configPath)} (sitecms() finns redan)`);
  } else {
    const edit = addIntegrationToAstroConfig(readFileSync(state.configPath, "utf8"));
    if (edit.result === "added") {
      writeFileSync(state.configPath, edit.text);
      state.integration = true;
      ctx.done.push(`sitecms() i ${ctx.rel(state.configPath)}`);
    } else if (edit.result === "manual") {
      ctx.notes.push(
        `Kunde inte ändra ${ctx.rel(state.configPath)} automatiskt (${edit.reason}) — lägg till:\n${manualIntegrationSnippet().map((l) => `        ${l}`).join("\n")}`,
      );
    }
  }

  // 2. sitecms.config: finns strukturen i sitecms, eller en config, gör den generiska init det.
  //    Annars gissar vi ur koden; hittas inget faller den generiska init tillbaka på ett exempel.
  const hasConfig = CONFIG_NAMES.some((n) => existsSync(resolve(ctx.cwd, n)));
  if (hasConfig || (await schemaHasStructure(ctx))) return;
  const pages = guessPagesFromSources(readSourceFiles(ctx.cwd));
  if (!pages.length) return;
  const path = resolve(ctx.cwd, ctx.useTs ? "sitecms.config.ts" : "sitecms.config.mjs");
  writeFileSync(path, renderGuessedConfig(pages));
  const blocks = pages.reduce((n, p) => n + p.blocks.length, 0);
  ctx.done.push(`${ctx.rel(path)} (${pages.length} ${pages.length === 1 ? "sida" : "sidor"} och ${blocks} fält gissade ur koden — granska den)`);
}

function printSummary(ctx: InitContext) {
  const { log } = ctx;
  if (ctx.info.revalidateUrl) {
    log(`  Revalidate-URL i sitecms: ${maskRevalidateUrl(ctx.info.revalidateUrl)}`);
    return;
  }
  const { adapter } = astroState(ctx);
  if (adapter) {
    log("  Revalidate-URL:en sätts automatiskt när produktionsbygget körs hos webbhotellet (om det");
    log("  anger sajtens adress; annars sätt SITE_URL=https://din-domän.se eller fyll i");
    log("  https://din-domän.se/api/sitecms/revalidate under Integration i panelen).");
  } else {
    log("  Ingen adapter hittades — sajten är statisk. Skapa en deploy hook (build hook) hos webbhotellet");
    log("  och klistra in dess URL som revalidate-URL under Integration i sitecms-panelen — då byggs");
    log("  sajten om när kunden sparar. Besöksstatistik och live-förhandsgranskning kräver en adapter.");
  }
}

function printNextSteps(ctx: InitContext) {
  const { log, c } = ctx;
  const { adapter, output } = astroState(ctx);
  log("");
  log(c.bold("Hämta innehåll") + c.dim(" (i frontmatter i en .astro-fil — aldrig i ett <script>):"));
  log(c.dim('       import { getContent, text, editable } from "sitecms-astro";'));
  log(c.dim("       const content = await getContent({ request: Astro });"));
  log(c.dim('       <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title")}</h1>'));
  if (!adapter) {
    log("");
    log(c.yellow("  ⚠ Ingen adapter i astro.config: rutterna /api/sitecms/events och /preview läggs inte till.") + c.dim(" För besöksstatistik och live-förhandsgranskning: npx astro add node"));
    return;
  }
  log("");
  log(c.bold("Live-förhandsgranskning och trafik") + c.dim(" (på när integrationen är installerad):"));
  log("  • /api/sitecms/preview, /events och /revalidate läggs till av integrationen.");
  log("  • Markera redigerbara element med editable() (se ovan).");
  log("  • Sidor som ska visa osparade ändringar måste renderas vid anropet (inte förrenderas).");
  if (output !== "server") {
    log(c.dim("  • output är inte \"server\": förrenderade sidor visar ändringar först efter ett nytt bygge —"));
    log(c.dim("    sätt SITECMS_DEPLOY_HOOK_URL så att revalidate-routen bygger om sajten, eller output: \"server\"."));
  }
  log(c.dim(`  Mer: ${DOCS_URL}`));
}

const argv = process.argv.slice(2);
const wantsDoctor = argv[0] === "doctor" && !argv.includes("--help") && !argv.includes("-h");
if (wantsDoctor) {
  // Astro-specifika kontroller först; motorn skriver sedan sin vanliga genomgång och sammanfattning.
  const lines = astroDoctorLines(process.cwd());
  console.log("Astro");
  for (const line of lines) {
    console.log(`${line.level === "ok" ? "✔" : line.level === "warn" ? "⚠" : "•"} ${line.text}`);
    if (line.hint) console.log(`  ${line.hint}`);
  }
  console.log("");
}

await runCli({
  bin: "sitecms-astro",
  packageName: "sitecms-astro",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms-astro — koppla en Astro-sajt till sitecms",
  buildCommand: "astro build",
  initHelp: [
    "Kopplar projektet: verifierar API-nyckeln, sparar CMS_API_KEY i",
    ".env.local, lägger sitecms() i astro.config (eller skriver ut exakt vad",
    "som ska läggas dit), skapar sitecms.config.ts — från strukturen som redan",
    'finns i sitecms, annars gissad ur anropen i koden — lägger till "prebuild":',
    '"sitecms-astro sync" och synkar. Rutterna (/api/sitecms/revalidate, /events,',
    "/preview) läggs till av integrationen, inte som filer i projektet.",
    "Körs i katalogen med package.json (--force: spara ändå bara nyckeln).",
    "Kan köras flera gånger. astro.config och sitecms.config skrivs aldrig",
    "över (astro.config får bara en import och en rad); .env.local,",
    ".gitignore och package.json kompletteras med en rad var. En annan",
    "CMS_API_KEY i .env.local ersätts bara efter bekräftelse eller med --force,",
    "och den gamla raden kommenteras ut i stället för att raderas.",
  ],
  writeFiles,
  printSummary,
  printNextSteps,
});
