#!/usr/bin/env node
/**
 * sitecms-sveltekit CLI
 *
 *   sitecms-sveltekit init [nyckel] [--force] [--no-install]       Koppla projektet till sitecms (en gång)
 *   sitecms-sveltekit sync [--prune] [--strict] [--config <fil>]   Synka sajtens fält till sitecms
 *   sitecms-sveltekit pull                                         Visa strukturen som finns i sitecms
 *   sitecms-sveltekit check                                        Kontrollera nyckeln och webhooken
 *   sitecms-sveltekit doctor                                       Gå igenom hela kopplingen
 *
 * Det enda som krävs är CMS_API_KEY. CMS_API_URL (default https://sitecms.se)
 * är valfri. Variablerna läses från miljön, eller från .env.local / .env i
 * projektroten (samma filer som SvelteKit läser). `init` lägger till
 * "prebuild": "sitecms-sveltekit sync" i package.json så att strukturen synkas
 * vid varje bygge.
 *
 * Motorn (sync, pull, check, doctor och det generiska i init) finns i
 * sitecms-js/cli; här finns det SvelteKit-specifika: endpoints under
 * src/routes/api/sitecms, hooken i hooks.server och instruktionerna för
 * layouten.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCS_URL, maskRevalidateUrl, runCli } from "sitecms-js/cli";
import type { InitContext } from "sitecms-js/cli";

const CLI_FILE = fileURLToPath(import.meta.url);
const SERVER_FILES = ["+server.ts", "+server.js", "+server.mjs", "+server.mts"];
const HOOK_NAMES = ["hooks.server.ts", "hooks.server.js", "hooks.server.mjs", "hooks.server.mts"];

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.1.0";
  } catch {
    return "0.1.0";
  }
}

type KitState = { isKit: boolean; major: number; srcDir: string; routesDir: string };

/**
 * SvelteKits huvudversion: den installerade om node_modules finns, annars första
 * siffran i intervallet i package.json ("^3.4.1" → 3). Okänt (t.ex. "latest") → 3.
 */
function kitMajor(ctx: InitContext): number {
  try {
    const installed = JSON.parse(readFileSync(resolve(ctx.cwd, "node_modules/@sveltejs/kit/package.json"), "utf8")) as { version?: string };
    const major = Number.parseInt(installed.version ?? "", 10);
    if (Number.isFinite(major)) return major;
  } catch {
    // inte installerat än
  }
  const match = /(\d+)\./.exec(ctx.dependencies["@sveltejs/kit"] ?? "");
  return match ? Number(match[1]) : 3;
}

function kitState(ctx: InitContext): KitState {
  if (!ctx.state.kit) {
    const srcDir = resolve(ctx.cwd, "src");
    const routesDir = join(srcDir, "routes");
    ctx.state.kit = {
      isKit: Boolean(ctx.dependencies["@sveltejs/kit"]) && existsSync(routesDir),
      major: kitMajor(ctx),
      srcDir,
      routesDir,
    } satisfies KitState;
  }
  return ctx.state.kit as KitState;
}

/**
 * Raderna som ger paketet SvelteKits env (för .env.local i dev och vid bygget) och
 * hooken. SvelteKit 3: `$app/env/private` (variablerna deklareras i src/env);
 * SvelteKit 2: `$env/dynamic/private`.
 */
function envImport(major: number): string {
  return major >= 3 ? 'import * as env from "$app/env/private";' : 'import { env } from "$env/dynamic/private";';
}

/** hooks.server som `init` skapar när den saknas. */
function hooksFile(major: number): string {
  return [
    "// sitecms: CMS_API_KEY från .env.local (dev och bygge), förhandsgranskningens cookies i",
    "// event.locals.sitecmsPreview och Content-Security-Policy: frame-ancestors så att panelen",
    "// får visa sajten i en iframe.",
    envImport(major),
    'import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";',
    "",
    "configureSitecms({ env });",
    "",
    "export const handle = sitecmsHandle;",
    "",
  ].join("\n");
}

/** src/env som `init` skapar i SvelteKit 3 när den saknas: variablerna paketet läser. */
function envFile(useTs: boolean): string {
  return [
    'import { defineEnvVars } from "@sveltejs/kit/env";',
    "",
    "// sitecms: frivilliga, så att ett bygge utan nyckel (t.ex. i CI) inte stoppas.",
    useTs
      ? 'const optional = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);'
      : 'const optional = (value) => (typeof value === "string" && value !== "" ? value : undefined);',
    "",
    "export const variables = defineEnvVars({",
    "  CMS_API_KEY: { schema: optional },",
    "  CMS_API_URL: { schema: optional },",
    "});",
    "",
  ].join("\n");
}

const ENV_FILES = ["env.ts", "env.js", "env.mjs", "env.mts"];

/** Tre endpoints, hooks.server och (SvelteKit 3) src/env. Befintliga filer skrivs aldrig över. */
function writeFiles(ctx: InitContext) {
  const { isKit, routesDir, srcDir, major } = kitState(ctx);
  if (!isKit) return;
  const endpoints: { dir: string; lines: string[] }[] = [
    {
      dir: "api/sitecms/revalidate",
      lines: [
        "// sitecms anropar den här endpointen när kunden sparar. Anropet är signerat med",
        "// CMS_API_KEY. Valfritt: SITECMS_DEPLOY_HOOK_URL (bygg om prerenderade sidor) och",
        "// SITECMS_ISR_BYPASS_TOKEN (Vercel ISR). SSR utan cache behöver inget av det.",
        'export { revalidate as POST } from "sitecms-sveltekit/server";',
      ],
    },
    {
      dir: "api/sitecms/events",
      lines: [
        "// Trafik: <SitecmsAnalytics /> skickar sidvisningar hit; endpointen lägger till IP, user",
        "// agent och land och skickar vidare till sitecms med CMS_API_KEY (inga cookies, inget",
        "// lagras råt).",
        'export { events as POST } from "sitecms-sveltekit/server";',
      ],
    },
    {
      dir: "api/sitecms/preview",
      lines: [
        "// Live-förhandsgranskning: panelen öppnar sajten i en iframe via den här endpointen",
        "// (verifierar token mot sitecms och sätter förhandsgranskningens cookies).",
        'export { preview as GET } from "sitecms-sveltekit/server";',
      ],
    },
  ];
  for (const endpoint of endpoints) {
    const dir = resolve(routesDir, endpoint.dir);
    const existing = SERVER_FILES.find((f) => existsSync(join(dir, f)));
    if (existing) {
      ctx.skipped.push(`${ctx.rel(join(dir, existing))} (fanns redan)`);
      continue;
    }
    const file = join(dir, ctx.useTs ? "+server.ts" : "+server.js");
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, [...endpoint.lines, ""].join("\n"));
    ctx.done.push(ctx.rel(file));
  }

  // hooks.server: skapas bara om den saknas; en befintlig fil ändras aldrig.
  const existingHook = HOOK_NAMES.find((f) => existsSync(join(srcDir, f)));
  if (existingHook) {
    const hookPath = join(srcDir, existingHook);
    if (/\bsitecmsHandle\b/.test(readFileSync(hookPath, "utf8"))) {
      ctx.skipped.push(`${ctx.rel(hookPath)} (sitecmsHandle finns redan)`);
    } else {
      ctx.state.hookNeedsEdit = ctx.rel(hookPath);
      ctx.skipped.push(`${ctx.rel(hookPath)} (fanns redan; ändras inte, se nedan)`);
    }
  } else {
    const hookPath = join(srcDir, ctx.useTs ? "hooks.server.ts" : "hooks.server.js");
    writeFileSync(hookPath, hooksFile(major));
    ctx.done.push(ctx.rel(hookPath));
  }

  // src/env (bara SvelteKit 3, där $app/env/private bara innehåller deklarerade variabler).
  if (major >= 3) {
    const existingEnv = ENV_FILES.find((f) => existsSync(join(srcDir, f)));
    if (existingEnv) {
      const envPath = join(srcDir, existingEnv);
      if (/\bCMS_API_KEY\b/.test(readFileSync(envPath, "utf8"))) {
        ctx.skipped.push(`${ctx.rel(envPath)} (CMS_API_KEY finns redan)`);
      } else {
        ctx.state.envNeedsEdit = ctx.rel(envPath);
        ctx.skipped.push(`${ctx.rel(envPath)} (fanns redan; ändras inte, se nedan)`);
      }
    } else {
      const envPath = join(srcDir, ctx.useTs ? "env.ts" : "env.js");
      writeFileSync(envPath, envFile(ctx.useTs));
      ctx.done.push(ctx.rel(envPath));
    }
  }
}

function printSummary(ctx: InitContext) {
  const { isKit } = kitState(ctx);
  const { log } = ctx;
  if (isKit) {
    if (ctx.info.revalidateUrl) {
      log(`  Revalidate-URL i sitecms: ${maskRevalidateUrl(ctx.info.revalidateUrl)}`);
    } else {
      log("  Revalidate-URL:en sätts automatiskt när produktionsbygget körs hos webbhotellet (om det");
      log("  anger sajtens adress; annars sätt SITE_URL=https://din-domän.se eller fyll i");
      log("  https://din-domän.se/api/sitecms/revalidate under Integration i panelen).");
    }
    log("  Helt statiska sajter (adapter-static) har ingen server som kan ta emot anropet: skapa i");
    log("  stället en deploy hook (build hook) hos webbhotellet och klistra in dess URL som");
    log("  revalidate-URL under Integration — då byggs sajten om när kunden sparar.");
  } else if (ctx.pkg) {
    log("  Det här ser inte ut som ett SvelteKit-projekt (ingen @sveltejs/kit i package.json eller");
    log("  ingen src/routes), så inga endpoints skapades. Skapa i stället en deploy hook (build hook)");
    log("  hos ditt webbhotell och klistra in dess URL som revalidate-URL under Integration i");
    log("  sitecms-panelen — då byggs sajten om när kunden sparar.");
  }
}

/** Det som init inte gör automatiskt: hooken (om den fanns), layouten och editable(). */
function printNextSteps(ctx: InitContext) {
  const { isKit } = kitState(ctx);
  if (!isKit) return;
  const { log, c, useTs } = ctx;
  const hookFile = ctx.state.hookNeedsEdit as string | undefined;
  const envFileName = ctx.state.envNeedsEdit as string | undefined;
  const ext = useTs ? "ts" : "js";
  const { major } = kitState(ctx);
  if (hookFile) {
    log("");
    log(c.bold(`Lägg till i ${hookFile}`) + c.dim(" (filen fanns redan och ändras inte):"));
    log(c.dim(`       ${envImport(major)}`));
    log(c.dim('       import { sequence } from "@sveltejs/kit/hooks";'));
    log(c.dim('       import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";'));
    log(c.dim("       configureSitecms({ env });"));
    log(c.dim("       export const handle = sequence(sitecmsHandle, /* din handle */);"));
    log(c.dim("     (har filen ingen handle än: export const handle = sitecmsHandle;)"));
  }
  if (envFileName) {
    log("");
    log(c.bold(`Deklarera CMS_API_KEY i ${envFileName}`) + c.dim(" (SvelteKit 3 släpper bara igenom deklarerade variabler; filen ändras inte):"));
    log(c.dim("       export const variables = defineEnvVars({"));
    log(c.dim("         // …"));
    log(c.dim('         CMS_API_KEY: { schema: (v) => (typeof v === "string" && v !== "" ? v : undefined) },'));
    log(c.dim('         CMS_API_URL: { schema: (v) => (typeof v === "string" && v !== "" ? v : undefined) },'));
    log(c.dim("       });"));
  }
  log("");
  log(c.bold("Live-förhandsgranskning och trafik") + c.dim(" (valfritt — klicka-för-att-redigera i panelen, besökare utan cookies):"));
  log(`  1. src/routes/+layout.server.${ext}:`);
  log(c.dim('       import { sitecmsLayoutData } from "sitecms-sveltekit/server";'));
  log(c.dim("       export const load = (event) => sitecmsLayoutData(event);"));
  log("  2. src/routes/+layout.svelte, sist i markup:");
  log(c.dim('       import { SitecmsPreview } from "sitecms-sveltekit/preview";'));
  log(c.dim('       import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";'));
  log(c.dim("       <SitecmsPreview preview={data.sitecmsPreview} />"));
  log(c.dim("       <SitecmsAnalytics disabled={!!data.sitecmsPreview} />"));
  log("  3. Markera redigerbara element med editable():");
  log(c.dim('       import { editable, text } from "sitecms-sveltekit";'));
  log(c.dim('       <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title")}</h1>'));
  log("  4. Hämta innehåll i en server-load (nyckeln når aldrig webbläsaren):");
  log(c.dim('       import { sitecms } from "sitecms-sveltekit/server";'));
  log(c.dim("       const cms = sitecms(event);"));
  log(c.dim("       return { content: await cms.getContent() };"));
  log(c.dim("  Layouten ändras inte automatiskt. Förhandsgranskning kräver att sidorna renderas på"));
  log(c.dim("  servern vid varje anrop (inte prerender = true). Mer: " + DOCS_URL));
}

await runCli({
  bin: "sitecms-sveltekit",
  packageName: "sitecms-sveltekit",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms-sveltekit — koppla en SvelteKit-sajt till sitecms",
  buildCommand: "vite build",
  initHelp: [
    "Kopplar projektet: verifierar API-nyckeln, sparar CMS_API_KEY i",
    ".env.local, skapar endpoints för revalidate, events och preview under",
    "src/routes/api/sitecms, hooks.server och src/env (SvelteKit 3), om de",
    'saknas, samt sitecms.config.ts, lägger till "prebuild": "sitecms-sveltekit sync" och',
    "synkar. Skriver ut stegen för layouten (den ändras inte automatiskt).",
    "Körs i katalogen med package.json (--force: spara ändå bara nyckeln).",
    "Kan köras flera gånger. Endpoints, hooks.server och sitecms.config",
    "skrivs aldrig över; .env.local, .gitignore och package.json kompletteras",
    "med en rad var utan att annat ändras. En annan CMS_API_KEY i .env.local",
    "ersätts bara efter bekräftelse eller med --force, och den gamla raden",
    "kommenteras ut i stället för att raderas.",
  ],
  writeFiles,
  printSummary,
  printNextSteps,
});
