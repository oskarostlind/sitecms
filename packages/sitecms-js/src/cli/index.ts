/**
 * `sitecms-js/cli` — CLI:ts byggstenar för adaptrar (bara Node).
 *
 *   #!/usr/bin/env node
 *   import { runCli } from "sitecms-js/cli";
 *   await runCli({ bin: "sitecms-astro", packageName: "sitecms-astro", version: "0.1.0", cliFile: fileURLToPath(import.meta.url), … });
 */
export {
  CONFIG_NAMES,
  DOCS_URL,
  collectionSyncLines,
  collectionsForSync,
  gitignoreMatches,
  lockedWarningLines,
  runCli,
  schemaVersionFor,
  today,
  wrapText,
} from "./run.js";
export type { SyncLine } from "./run.js";
export type { CliAdapter, CliColors, InitContext } from "./run.js";
export {
  REVALIDATE_PATH,
  addSyncToPrebuild,
  envFileValues,
  findSyncScript,
  maskRevalidateUrl,
  maskUrlsInText,
  parseEnvValue,
  parsePackageJson,
  resolveSiteUrl,
  shortKey,
  syncCommandPattern,
  upsertEnvText,
} from "./helpers.js";
export type { EnvLike, EnvUpsert, JsonObject, ParsedPackageJson, PrebuildEdit, SiteUrlResolution } from "./helpers.js";
