/**
 * Barnprocesser: start med loggfil, väntan på HTTP, och städning av hela
 * processgrupper (next build/start startar egna arbetsprocesser).
 */
import { spawn } from "node:child_process";
import { createWriteStream, mkdirSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { LOG_DIR } from "./env.mjs";

const running = new Set();

/** Kör ett kommando till slut. Resolvar { code, out } — kastar bara om `check` och exit ≠ 0. */
export function run(cmd, args, { cwd, env, name, check = true, input } = {}) {
  mkdirSync(LOG_DIR, { recursive: true });
  const logPath = join(LOG_DIR, `${name ?? "cmd"}.log`);
  const log = createWriteStream(logPath, { flags: "a" });
  log.write(`$ ${cmd} ${args.join(" ")}\n`);
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["pipe", "pipe", "pipe"] });
    running.add(child);
    let out = "";
    const onData = (buf) => {
      out += buf.toString();
      log.write(buf);
    };
    child.stdout.on("data", onData);
    child.stderr.on("data", onData);
    if (input !== undefined) child.stdin.end(input);
    else child.stdin.end();
    child.on("error", (err) => {
      running.delete(child);
      reject(err);
    });
    child.on("close", (code) => {
      running.delete(child);
      log.end();
      if (check && code !== 0) {
        const tail = out.trim().split("\n").slice(-25).join("\n");
        reject(new Error(`${cmd} ${args.join(" ")} avslutades med kod ${code} (logg: ${logPath})\n${tail}`));
      } else resolve({ code, out });
    });
  });
}

/** Startar en långlivad process. */
export function start(cmd, args, { cwd, env, name }) {
  mkdirSync(LOG_DIR, { recursive: true });
  const logPath = join(LOG_DIR, `${name}.log`);
  const log = createWriteStream(logPath, { flags: "a" });
  const child = spawn(cmd, args, { cwd, env, detached: true, stdio: ["ignore", "pipe", "pipe"] });
  running.add(child);
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  let exited = null;
  child.on("close", (code, signal) => {
    exited = { code, signal };
    running.delete(child);
    log.end();
  });
  return {
    name,
    pid: child.pid,
    logPath,
    exited: () => exited,
    async stop() {
      if (exited) return;
      await killGroup(child, "SIGTERM");
      const start = Date.now();
      while (!exited && Date.now() - start < 5000) await sleep(100);
      if (!exited) await killGroup(child, "SIGKILL");
    },
  };
}

function killGroup(child, signal) {
  try {
    process.kill(-child.pid, signal);
  } catch {
    // processen finns inte längre
  }
}

export function killAll() {
  for (const child of running) killGroup(child, "SIGKILL");
  running.clear();
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Pollar tills `check()` ger sanning eller tiden går ut (kastar då). */
export async function waitFor(check, { timeout = 30000, interval = 250, what = "villkoret" } = {}) {
  const t0 = Date.now();
  let lastError;
  while (Date.now() - t0 < timeout) {
    try {
      const value = await check();
      if (value) return value;
    } catch (err) {
      if (err?.fatal) throw err;
      lastError = err;
    }
    await sleep(interval);
  }
  throw new Error(`Timeout efter ${timeout} ms: väntade på ${what}${lastError ? ` (${lastError.message})` : ""}`);
}

/** Väntar tills URL:en svarar med en av `ok`-statuskoderna medan processen lever. */
export async function waitForHttp(url, { proc, timeout = 60000, ok = [200] } = {}) {
  await waitFor(
    async () => {
      const exited = proc?.exited();
      if (exited) {
        throw Object.assign(new Error(`${proc.name} avslutades (kod ${exited.code}) — se ${proc.logPath}`), { fatal: true });
      }
      try {
        const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(5000) });
        return ok.includes(res.status);
      } catch {
        return false;
      }
    },
    { timeout, what: url },
  );
}

/** Sista raderna ur en loggfil (för felrapporter). */
export function tailLog(path, lines = 30) {
  if (!existsSync(path)) return "";
  return readFileSync(path, "utf8").trim().split("\n").slice(-lines).join("\n");
}
