/**
 * Rena hjälpfunktioner för CLI:t (ingen I/O), så att de kan testas direkt.
 * Ingår inte i paketets publika API. Implementationen finns i sitecms-js/cli;
 * här är de bundna till kommandot `sitecms-next`.
 */
import {
  addSyncToPrebuild as addSyncToPrebuildFor,
  findSyncScript as findSyncScriptFor,
  upsertEnvText as upsertEnvTextFor,
} from "sitecms-js/cli";
import type { EnvUpsert, PrebuildEdit } from "sitecms-js/cli";

export {
  REVALIDATE_PATH,
  envFileValues,
  maskRevalidateUrl,
  maskUrlsInText,
  parseEnvValue,
  parsePackageJson,
  resolveSiteUrl,
  shortKey,
} from "sitecms-js/cli";
export type { EnvLike, EnvUpsert, JsonObject, ParsedPackageJson, PrebuildEdit, SiteUrlResolution } from "sitecms-js/cli";

/** Kommandot i package.json-scripts. */
const BIN = "sitecms-next";

/** Namnet på ett script som redan kör `sitecms-next sync` (prebuild och build först), annars null. */
export function findSyncScript(scripts: unknown): string | null {
  return findSyncScriptFor(scripts, BIN);
}

/**
 * Lägger till `sitecms-next sync` i scripts.prebuild med så liten ändring som
 * möjligt. Kör något script redan `sitecms-next sync` (t.ex. build) ändras
 * inget. BOM, radslut, indrag och avslutande radbrytning bevaras.
 */
export function addSyncToPrebuild(raw: string): PrebuildEdit {
  return addSyncToPrebuildFor(raw, BIN);
}

/**
 * Sätter NAME=value i en env-fils text utan att röra andra rader. En rad med
 * ett annat värde raderas inte utan kommenteras ut:
 *   # CMS_API_KEY=gammal (ersatt av sitecms-next init 2026-10-21)
 * Anroparen avgör om ett annat värde får ersättas (fråga / --force).
 */
export function upsertEnvText(existing: string | null, name: string, value: string, date: string): EnvUpsert {
  return upsertEnvTextFor(existing, name, value, date, `${BIN} init`);
}
