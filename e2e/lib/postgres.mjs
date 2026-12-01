/**
 * Lokal Postgres för e2e: riktig PostgreSQL 18 via npm-paketet `embedded-postgres`
 * (binärer i `@embedded-postgres/<plattform>`, ingen systeminstallation).
 *
 * `embedded-postgres` är ett beroende i e2e/package.json (eget lås), inte i
 * rotens package.json — en vanlig `npm install`/`npm ci` i roten drar alltså
 * inte in Postgres-binärerna. `startPostgres()` installerar e2e-beroendena
 * (`npm ci` i e2e/) första gången om de saknas.
 *
 * Postgres vägrar köra som root. I en container där vi är root skapar paketet
 * (createPostgresUser) användaren `postgres` om den saknas och kör initdb/postgres
 * som den; datakatalogen läggs därför i den systemgemensamma tmp-katalogen så att
 * den användaren kommer åt den. Katalogen tas bort vid städningen.
 */
import { spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { E2E_DIR, LOG_DIR, freePort, randomSecret } from "./env.mjs";

export const DB_NAME = "sitecms_e2e";
const DB_USER = "sitecms";

/** Installerar e2e/:s egna beroenden (embedded-postgres) om de saknas. */
export function ensureE2eDependencies() {
  if (existsSync(join(E2E_DIR, "node_modules", "embedded-postgres", "package.json"))) return;
  const npm = process.platform === "win32" ? "npm.cmd" : "npm";
  const lock = existsSync(join(E2E_DIR, "package-lock.json"));
  const result = spawnSync(npm, [lock ? "ci" : "install", "--no-audit", "--no-fund"], { cwd: E2E_DIR, stdio: "inherit" });
  if (result.status !== 0) {
    throw new Error("e2e: kunde inte installera e2e-beroendena (embedded-postgres). Kör `npm ci` i e2e/ med tillgång till npm-registret.");
  }
}

export async function startPostgres() {
  ensureE2eDependencies();
  const { default: EmbeddedPostgres } = await import("embedded-postgres");
  mkdirSync(LOG_DIR, { recursive: true });
  const logFile = join(LOG_DIR, "postgres.log");
  const parent = mkdtempSync(join(tmpdir(), "sitecms-e2e-pg-"));
  // mkdtemp ger 0700; användaren `postgres` (vi kör som root) måste kunna ta sig in till datakatalogen.
  chmodSync(parent, 0o755);
  const dataDir = join(parent, "data");
  const password = randomSecret();
  const port = await freePort();
  const isRoot = typeof process.getuid === "function" && process.getuid() === 0;

  const server = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: DB_USER,
    password,
    port,
    persistent: false,
    createPostgresUser: isRoot,
    postgresFlags: ["-c", "fsync=off", "-c", "synchronous_commit=off", "-c", "full_page_writes=off", "-c", "max_connections=100"],
    onLog: (msg) => appendFileSync(logFile, String(msg).endsWith("\n") ? String(msg) : `${msg}\n`),
    onError: (msg) => appendFileSync(logFile, `[error] ${String(msg)}\n`),
  });

  await server.initialise();
  await server.start();
  await server.createDatabase(DB_NAME);

  const url = `postgres://${DB_USER}:${password}@127.0.0.1:${port}/${DB_NAME}`;
  let stopped = false;
  return {
    url,
    port,
    dataDir,
    /**
     * Synkron nedstängning för signalhanterare: embedded-postgres registrerar egna SIGINT-hanterare som
     * anropar process.exit, så en asynkron städning hinner inte klart. Stänger postmaster (SIGINT = fast
     * shutdown), väntar på att den försvinner och tar bort temp-katalogen.
     */
    stopSync() {
      if (stopped) return;
      stopped = true;
      try {
        const pid = Number(readFileSync(join(dataDir, "postmaster.pid"), "utf8").split("\n")[0]);
        if (pid > 0) {
          process.kill(pid, "SIGINT");
          const gate = new Int32Array(new SharedArrayBuffer(4));
          for (let i = 0; i < 100; i += 1) {
            try {
              process.kill(pid, 0);
            } catch {
              break;
            }
            Atomics.wait(gate, 0, 0, 100);
          }
          try {
            process.kill(pid, "SIGKILL");
          } catch {
            // borta
          }
        }
      } catch {
        // ingen postmaster.pid: redan nedstängd
      }
      rmSync(parent, { recursive: true, force: true });
    },
    async stop() {
      if (stopped) return;
      stopped = true;
      try {
        await server.stop();
      } catch {
        // redan nedstängd
      }
      rmSync(parent, { recursive: true, force: true });
    },
  };
}

/** Kort anslutning för tester och setup (en klient per anrop). */
export async function withClient(url, fn) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await fn(client);
  } finally {
    await client.end();
  }
}
