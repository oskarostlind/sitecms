/**
 * Atomiska skrivningar som fungerar med båda drivrutinerna i lib/db/index.ts.
 *
 * neon-http (produktion) saknar interaktiva transaktioner men har `db.batch`,
 * som körs som EN transaktion. node-postgres (DATABASE_DRIVER=pg, lokalt/e2e)
 * saknar `batch` men har `db.transaction`. `runAtomic` väljer rätt väg.
 *
 * Frågorna byggs av `build(q)` med den query-byggare som skickas in: `db` för
 * batch, transaktionen för pg. Bygg därför ALLTID frågorna med `q` — en fråga
 * byggd med `db` hamnar utanför transaktionen med pg-drivern. Läsningar görs
 * före anropet; `build` ska bara bygga skrivningar (den får inte vänta på något).
 *
 * Det här är den enda vägen till `db.batch` i koden (fas 1 innehåll, fas 2
 * poster, schema-sync inklusive samlingar).
 */
import type { BatchItem } from "drizzle-orm/batch";
import { db } from "@/lib/db";

/** Query-byggaren som `build` får: `db` eller en pg-transaktion (samma API). */
export type AtomicQ = typeof db;
type Queries = [BatchItem<"pg">, ...BatchItem<"pg">[]];

/** En skrivning som byggs med den query-byggare `runAtomic` skickar in. */
export type AtomicWrite = (q: AtomicQ) => BatchItem<"pg">;

/** Kör frågorna som EN transaktion. Tom lista = ingenting körs. */
export async function runAtomic(build: (q: AtomicQ) => BatchItem<"pg">[]): Promise<void> {
  const batch = (db as unknown as { batch?: (q: Queries) => Promise<unknown[]> }).batch;
  if (typeof batch === "function") {
    const items = build(db);
    if (items.length > 0) await batch.call(db, items as Queries);
    return;
  }
  const transaction = (db as unknown as { transaction: (fn: (tx: AtomicQ) => Promise<void>) => Promise<void> }).transaction;
  await transaction.call(db, async (tx) => {
    for (const item of build(tx)) await (item as unknown as Promise<unknown>);
  });
}

/** Postgres unique violation (23505), även när drivrutinen lindat in felet i `cause`. */
export function isUniqueViolation(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if ((current as { code?: unknown }).code === "23505") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}
