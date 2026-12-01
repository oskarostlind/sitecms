/**
 * Pingar IndexNow med alla URL:er i sitemapen: npm run indexnow
 *
 *   npm run indexnow                          skicka alla URL:er
 *   npm run indexnow -- --dry-run             visa vad som skulle skickas, skicka ingenting
 *   npm run indexnow -- --state <fil>         hoppa över om sitemapen (URL:er + lastModified)
 *                                             är identisk med förra lyckade körningen; skriv
 *                                             det nya fingeravtrycket till filen efter 200/202
 *
 * Kräver INDEXNOW_KEY i miljön (och att https://sitecms.se/<nyckel>.txt är deployad).
 * Körs automatiskt efter varje produktionsdeploy av .github/workflows/indexnow.yml.
 *
 * Exit-koder: 0 = skickat (200/202), oförändrad sitemap eller --dry-run;
 * 1 = IndexNow svarade med fel (eller nätverksfel); 2 = INDEXNOW_KEY saknas/ogiltig.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import sitemap from "../app/sitemap";
import { getIndexNowKey, keyFileUrl, submitToIndexNow } from "../lib/indexnow";

type Entry = { url: string; lastModified?: string | Date };

/** sha256 över URL och lastModified per rad, sorterat: ändras bara när sitemapen ändras. */
function sitemapFingerprint(entries: Entry[]): string {
  const lines = entries
    .map((e) => `${e.url}\t${e.lastModified instanceof Date ? e.lastModified.toISOString() : (e.lastModified ?? "")}`)
    .sort();
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

function parseArgs(argv: string[]) {
  const dryRun = argv.includes("--dry-run");
  const stateIdx = argv.indexOf("--state");
  const stateFile = stateIdx >= 0 ? argv[stateIdx + 1] : undefined;
  if (stateIdx >= 0 && (!stateFile || stateFile.startsWith("--"))) {
    console.error("--state kräver en sökväg, t.ex. --state .indexnow/state.json");
    process.exit(2);
  }
  return { dryRun, stateFile };
}

function readPrevious(stateFile: string | undefined): string | null {
  if (!stateFile || !existsSync(stateFile)) return null;
  try {
    const parsed = JSON.parse(readFileSync(stateFile, "utf8")) as { fingerprint?: unknown };
    return typeof parsed.fingerprint === "string" ? parsed.fingerprint : null;
  } catch {
    return null;
  }
}

async function main(): Promise<number> {
  const { dryRun, stateFile } = parseArgs(process.argv.slice(2));
  const entries = sitemap() as Entry[];
  const urls = entries.map((e) => e.url);
  const fingerprint = sitemapFingerprint(entries);
  const previous = readPrevious(stateFile);
  const unchanged = previous !== null && previous === fingerprint;
  const key = getIndexNowKey();

  if (dryRun) {
    console.log(`Torrkörning: ${urls.length} URL:er i sitemapen, fingeravtryck ${fingerprint.slice(0, 12)}.`);
    if (stateFile) {
      console.log(
        previous === null
          ? `Inget tidigare fingeravtryck i ${stateFile}: allt skulle skickas.`
          : unchanged
            ? "Sitemapen är oförändrad sedan förra lyckade körningen: ingenting skulle skickas."
            : `Sitemapen har ändrats sedan förra körningen (${previous.slice(0, 12)}): allt skulle skickas.`,
      );
    }
    console.log(key ? `Nyckelfil: ${keyFileUrl(key)}` : "INDEXNOW_KEY saknas eller är ogiltig: en riktig körning skulle avbrytas.");
    for (const url of urls.slice(0, 5)) console.log(`  ${url}`);
    if (urls.length > 5) console.log(`  … och ${urls.length - 5} till`);
    console.log("Ingenting skickat (--dry-run).");
    return 0;
  }

  if (!key) {
    console.error("INDEXNOW_KEY saknas eller är ogiltig (8-128 tecken, a-z, A-Z, 0-9, bindestreck). Ingenting skickat.");
    return 2;
  }

  if (unchanged) {
    console.log(`Sitemapen är oförändrad sedan förra lyckade körningen (${fingerprint.slice(0, 12)}). Ingenting skickat.`);
    return 0;
  }

  console.log(`Skickar ${urls.length} URL:er. Nyckelfil: ${keyFileUrl(key)}`);
  const result = await submitToIndexNow(urls);
  if (result.skipped) {
    console.error(`Inget skickat: ${result.reason}`);
    return 1;
  }
  if (!result.ok) {
    console.error(`IndexNow svarade ${result.status} (bara 200 och 202 är OK).${result.body ? ` ${result.body}` : ""}`);
    return 1;
  }
  console.log(`Svar ${result.status}. Skickade ${result.submitted} URL:er.`);
  // I GitHub Actions: berätta för workflowen att fingeravtrycket ska sparas.
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, "sent=true\n", { flag: "a" });
  if (stateFile) {
    mkdirSync(dirname(stateFile), { recursive: true });
    writeFileSync(stateFile, `${JSON.stringify({ fingerprint, urls: urls.length, sentAt: new Date().toISOString() }, null, 2)}\n`);
    console.log(`Fingeravtryck ${fingerprint.slice(0, 12)} sparat i ${stateFile}.`);
  }
  return 0;
}

main().then(
  (code) => process.exit(code),
  (e) => {
    console.error(e);
    process.exit(1);
  },
);
