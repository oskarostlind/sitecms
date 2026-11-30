import { config } from "dotenv";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { neon } from "@neondatabase/serverless";
import { Pool } from "pg";
import type { BatchItem } from "drizzle-orm/batch";
import * as schema from "./schema";

// Loads .env.local when running outside the Next.js runtime (e.g. scripts/seed.ts
// via tsx). Next.js itself already loads .env.local automatically.
if (!process.env.DATABASE_URL) {
  config({ path: ".env.local" });
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Add it to .env.local.");
}

/**
 * Production talks to Neon over HTTP (pooled, serverless-safe). For local
 * development and E2E tests against a plain Postgres (e.g. localhost), set
 * DATABASE_DRIVER=pg — the neon-http driver cannot reach a normal Postgres.
 * Both drivers expose the same query builder; the cast keeps one type for
 * every caller.
 */
let pgPool: Pool | null = null;

function createDb() {
  if (process.env.DATABASE_DRIVER === "pg") {
    pgPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5 });
    return drizzlePg(pgPool, { schema }) as unknown as ReturnType<typeof drizzleNeon<typeof schema>>;
  }
  const sql = neon(process.env.DATABASE_URL!);
  return drizzleNeon(sql, { schema });
}

export const db = createDb();

/**
 * Kör flera skrivfrågor atomärt. På Neon (produktion) är det `db.batch` — en enda
 * HTTP-request och en transaktion, exakt som tidigare. Neons HTTP-driver är den
 * enda som har `batch`; med DATABASE_DRIVER=pg (lokal Postgres, e2e) körs samma
 * frågor i en vanlig transaktion på en egen anslutning.
 */
export async function runBatch(writes: [BatchItem<"pg">, ...BatchItem<"pg">[]]): Promise<void> {
  if (!pgPool) {
    await db.batch(writes);
    return;
  }
  const client = await pgPool.connect();
  try {
    await client.query("BEGIN");
    for (const write of writes) {
      const { sql, params } = (write as unknown as { toSQL(): { sql: string; params: unknown[] } }).toSQL();
      await client.query(sql, params);
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export * from "./schema";
