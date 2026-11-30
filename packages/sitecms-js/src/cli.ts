#!/usr/bin/env node
/**
 * sitecms — generiskt CLI för alla ramverk (paketet sitecms-js).
 *
 *   npx sitecms-js init [nyckel]     Koppla projektet till sitecms (en gång)
 *   sitecms sync                     Synka sajtens fält till sitecms (prebuild)
 *   sitecms doctor                   Felsök kopplingen
 *
 * Next.js-projekt: använd sitecms-next (npx sitecms-next init) i stället.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runCli } from "./cli/run.js";

const CLI_FILE = fileURLToPath(import.meta.url);

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.1.0";
  } catch {
    return "0.1.0";
  }
}

await runCli({
  bin: "sitecms",
  npx: "sitecms-js",
  packageName: "sitecms-js",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms — koppla en sajt till sitecms (alla ramverk)",
});
