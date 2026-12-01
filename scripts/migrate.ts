/**
 * Runs every SQL file in drizzle-manual/ that hasn't been applied yet, in
 * filename order, and records it in "_migrations". Runs automatically at the
 * start of `npm run build` (Vercel), so a deploy never needs a manual
 * database step. Files must be idempotent (IF NOT EXISTS etc.) — they are
 * re-runnable, which also makes the first run against a database that was
 * created with `drizzle-kit push` safe.
 *
 * Skipped (with a warning) when DATABASE_URL is missing and SKIP_MIGRATE=1,
 * so a local `next build` without a database still works.
 *
 * DATABASE_DRIVER=pg (lokal Postgres, t.ex. e2e-harnessen, se lib/db/index.ts)
 * kör samma filer, i samma ordning och med samma uppdelning i satser, men över
 * `pg` i stället för Neons HTTP-driver. Utan DATABASE_DRIVER (Vercel) är
 * beteendet oförändrat.
 */
import { config } from "dotenv";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { neon } from "@neondatabase/serverless";
import { Client } from "pg";

config({ path: ".env.local" });

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;

async function main() {
  if (!url) {
    if (process.env.SKIP_MIGRATE === "1") {
      console.warn("[migrate] DATABASE_URL saknas — hoppar över (SKIP_MIGRATE=1).");
      return;
    }
    throw new Error("[migrate] DATABASE_URL saknas. Sätt SKIP_MIGRATE=1 för att bygga utan databas.");
  }

  const db = await connect(url);
  try {
    await run(db);
  } finally {
    await db.close();
  }
}

/** Det migreringen behöver av en databas — en implementation per driver. */
type MigrationDb = {
  query(statement: string): Promise<unknown>;
  appliedNames(): Promise<string[]>;
  markApplied(name: string): Promise<void>;
  close(): Promise<void>;
};

const CREATE_MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS "_migrations" ("name" text PRIMARY KEY, "applied_at" timestamp with time zone DEFAULT now() NOT NULL)`;

async function connect(connectionString: string): Promise<MigrationDb> {
  if (process.env.DATABASE_DRIVER === "pg") {
    const client = new Client({ connectionString });
    await client.connect();
    await client.query(CREATE_MIGRATIONS_TABLE);
    return {
      query: (statement) => client.query(statement),
      appliedNames: async () => (await client.query<{ name: string }>(`SELECT "name" FROM "_migrations"`)).rows.map((r) => r.name),
      markApplied: async (name) => {
        await client.query(`INSERT INTO "_migrations" ("name") VALUES ($1) ON CONFLICT DO NOTHING`, [name]);
      },
      close: () => client.end(),
    };
  }

  // Neon (Vercel): exakt samma anrop som före pg-stödet.
  const sql = neon(connectionString);
  await sql`CREATE TABLE IF NOT EXISTS "_migrations" ("name" text PRIMARY KEY, "applied_at" timestamp with time zone DEFAULT now() NOT NULL)`;
  return {
    query: (statement) => sql.query(statement),
    appliedNames: async () => ((await sql`SELECT "name" FROM "_migrations"`) as { name: string }[]).map((r) => r.name),
    markApplied: async (name) => {
      await sql`INSERT INTO "_migrations" ("name") VALUES (${name}) ON CONFLICT DO NOTHING`;
    },
    close: async () => {},
  };
}

async function run(db: MigrationDb) {
  const applied = new Set(await db.appliedNames());

  const dir = join(process.cwd(), "drizzle-manual");
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

  for (const file of files) {
    if (applied.has(file)) continue;
    const body = readFileSync(join(dir, file), "utf8");
    console.log(`[migrate] kör ${file}`);
    // Neon's HTTP driver runs one statement per query; DO $$ ... $$ blocks
    // contain semicolons, so split on statement boundaries at line starts only.
    for (const statement of splitStatements(body)) {
      await db.query(statement);
    }
    await db.markApplied(file);
  }
  console.log(`[migrate] klart — ${files.length} fil(er), ${files.filter((f) => !applied.has(f)).length} nya.`);
}

function splitStatements(body: string): string[] {
  const statements: string[] = [];
  let current = "";
  let inDollar = false;
  for (const rawLine of body.split("\n")) {
    const line = rawLine.replace(/--.*$/, "");
    if (!line.trim()) continue;
    if (line.includes("$$")) {
      const count = (line.match(/\$\$/g) ?? []).length;
      if (count % 2 === 1) inDollar = !inDollar;
    }
    current += line + "\n";
    if (!inDollar && line.trimEnd().endsWith(";")) {
      statements.push(current.trim());
      current = "";
    }
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
