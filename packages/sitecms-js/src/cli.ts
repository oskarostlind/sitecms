#!/usr/bin/env node
/**
 * sitecms-js — generiskt CLI för alla ramverk.
 *
 *   npx sitecms-js init [nyckel]     Koppla projektet till sitecms (en gång)
 *   sitecms-js sync                  Synka sajtens fält till sitecms (prebuild)
 *   sitecms-js doctor                Felsök kopplingen
 *
 * Paketnamnet `sitecms` finns inte på npm (`npx sitecms` fungerar inte) —
 * kommandot heter som paketet. Ramverksprojekt: använd adapterns eget CLI
 * (npx sitecms-next init, sitecms-astro, sitecms-nuxt, sitecms-sveltekit).
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runCli } from "./cli/run.js";

const CLI_FILE = fileURLToPath(import.meta.url);

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.1.1";
  } catch {
    return "0.1.1";
  }
}

await runCli({
  bin: "sitecms-js",
  packageName: "sitecms-js",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms-js — koppla en sajt till sitecms (alla ramverk)",
});
