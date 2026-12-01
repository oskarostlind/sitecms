import { and, eq, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { AtomicQ } from "@/lib/db/atomic";
import { entries } from "@/lib/db";
import { columnsFromDocument, type EntryDocument } from "./serialize";

/**
 * FAS 1-KOPPLINGEN (docs/RELEASE-1.0.md "Integration", punkt B): det ENDA
 * stället där en befintlig posts innehåll (slug + data) skrivs till
 * live-tabellen. Bygger en fråga med `q` så att den ingår i `runAtomic`
 * (lib/db/atomic.ts) tillsammans med revisionen och borttagningen av utkastet
 * (lib/content/store.ts → applyQueries för `entry`).
 *
 * `publish` sätter dessutom `published = true` och `published_at` (behålls om
 * posten publicerats förut) — Publicera/schemalagd publicering av ett utkast.
 * Ingen egen modul-import av lib/content/store (undviker importcykel).
 */
export function writeEntryContent(
  q: AtomicQ,
  input: {
    siteId: string;
    entryId: string;
    document: EntryDocument;
    actorId: string | null;
    now: Date;
    publish?: boolean;
  },
): BatchItem<"pg"> {
  const columns = columnsFromDocument(input.document);
  return q
    .update(entries)
    .set({
      slug: columns.slug,
      data: columns.data,
      updatedAt: input.now,
      ...(input.actorId ? { updatedBy: input.actorId } : {}),
      ...(input.publish ? { published: true, publishedAt: sql`coalesce(${entries.publishedAt}, ${input.now.toISOString()}::timestamptz)` } : {}),
    })
    .where(and(eq(entries.id, input.entryId), eq(entries.siteId, input.siteId)));
}
