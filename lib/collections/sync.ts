import { and, eq, inArray, sql, type SQL } from "drizzle-orm";
import type { AtomicWrite } from "@/lib/db/atomic";
import { db, collections, entries } from "@/lib/db";
import { COLLECTION_LIMITS, type SchemaCollection } from "./types";
import { fieldSignature, mergeCollectionFields, type CollectionSyncReport } from "./rules";

export { describeCollectionSync, type CollectionSyncReport } from "./rules";

/**
 * Schema-sync för samlingar (docs/RELEASE-1.0.md Fas 2). Anropas från
 * lib/schema-sync.ts → applySchema, och skrivningarna läggs i SAMMA batch som
 * sidorna/blocken (allt eller inget).
 *
 * Regler:
 * - Saknade samlingar skapas; befintliga får label/singular/beskrivning/
 *   titelfält/slug/sortable/fält/ordning från deklarationen.
 * - Kundens poster skrivs aldrig över.
 * - Fält som försvinner ur deklarationen ligger kvar i `collections.fields`
 *   med `hidden: true` (datat i posterna rörs inte) och rapporteras som
 *   orphans. Med prune tas de bort ur fältlistan OCH ur posternas data.
 * - Samlingar som inte deklareras rapporteras (`orphanCollections`); med
 *   prune raderas de med sina poster.
 * - Saknas `collections` i deklarationen anropas den här modulen inte alls.
 */


/** Gränsen på 20 samlingar per sajt skulle passeras. Ger 400 i schema-routen. */
export class CollectionLimitError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CollectionLimitError";
  }
}

export type CollectionSyncPlan = {
  /** Skrivningarna, byggda med query-byggaren från runAtomic (lib/db/atomic.ts). */
  writes: AtomicWrite[];
  report: CollectionSyncReport;
  /** Samlingar som just fick slug påslaget och har poster utan slug (fylls i efteråt). */
  slugBackfill: string[];
};



/**
 * Räknar fram skrivningarna för en sajts samlingar. Läser nuvarande läge
 * men skriver ingenting — anroparen kör `writes` i sin `runAtomic`.
 */
export async function planCollectionSync(
  siteId: string,
  declared: SchemaCollection[],
  prune: boolean,
  now: Date,
): Promise<CollectionSyncPlan> {
  const existing = await db.select().from(collections).where(eq(collections.siteId, siteId));
  const byKey = new Map(existing.map((row) => [row.key, row]));
  const declaredKeys = new Set(declared.map((c) => c.key));

  const report: CollectionSyncReport = {
    created: 0,
    updated: 0,
    pruned: { collections: 0, fields: 0 },
    orphans: [],
    orphanCollections: [],
  };

  const keptOrphans = existing.filter((row) => !declaredKeys.has(row.key));
  const total = declared.length + (prune ? 0 : keptOrphans.length);
  if (total > COLLECTION_LIMITS.collections) {
    throw new CollectionLimitError(
      `Sajten skulle få ${total} samlingar men högst ${COLLECTION_LIMITS.collections} är tillåtna. ` +
        `Samlingar som bara finns i CMS:et (${keptOrphans.map((r) => r.key).join(", ")}) räknas också — kör sync med --prune för att ta bort dem.`,
    );
  }

  const writes: AtomicWrite[] = [];
  const inserts: (typeof collections.$inferInsert)[] = [];
  const slugBackfill: string[] = [];

  declared.forEach((collection, index) => {
    const current = byKey.get(collection.key);

    if (!current) {
      report.created += 1;
      inserts.push({
        siteId,
        key: collection.key,
        label: collection.label,
        singular: collection.singular,
        description: collection.description,
        titleField: collection.titleField,
        hasSlug: collection.slug,
        sortable: collection.sortable,
        fields: collection.fields,
        sortOrder: index,
      });
      return;
    }

    const merged = mergeCollectionFields(current.fields ?? [], collection.fields, prune);
    const nextFields = merged.fields;
    const prunedKeys = merged.prunedKeys;
    for (const field of merged.hiddenKeys) report.orphans.push({ collection: collection.key, field });

    const changed =
      current.label !== collection.label ||
      current.singular !== collection.singular ||
      (current.description ?? null) !== collection.description ||
      current.titleField !== collection.titleField ||
      current.hasSlug !== collection.slug ||
      current.sortable !== collection.sortable ||
      current.sortOrder !== index ||
      fieldSignature(current.fields ?? []) !== fieldSignature(nextFields);

    if (changed) {
      report.updated += 1;
      writes.push((q) =>
        q
          .update(collections)
          .set({
            label: collection.label,
            singular: collection.singular,
            description: collection.description,
            titleField: collection.titleField,
            hasSlug: collection.slug,
            sortable: collection.sortable,
            fields: nextFields,
            sortOrder: index,
            updatedAt: now,
          })
          .where(and(eq(collections.id, current.id), eq(collections.siteId, siteId))),
      );
      if (collection.slug && !current.hasSlug) slugBackfill.push(current.id);
    }

    if (prunedKeys.length > 0) {
      report.pruned.fields += prunedKeys.length;
      // data - 'a' - 'b' … : tar bort nycklarna ur varje post i samlingen.
      let stripped: SQL = sql`${entries.data}`;
      for (const key of prunedKeys) stripped = sql`(${stripped}) - ${key}::text`;
      writes.push((q) =>
        q
          .update(entries)
          .set({ data: stripped })
          .where(and(eq(entries.collectionId, current.id), eq(entries.siteId, siteId))),
      );
    }
  });

  const orphanIds: string[] = [];
  for (const row of keptOrphans) {
    if (prune) {
      orphanIds.push(row.id);
      report.pruned.collections += 1;
    } else {
      report.orphanCollections.push(row.key);
    }
  }

  // Poster försvinner via ON DELETE CASCADE.
  if (orphanIds.length > 0) {
    writes.unshift((q) => q.delete(collections).where(and(inArray(collections.id, orphanIds), eq(collections.siteId, siteId))));
  }
  if (inserts.length > 0) writes.push((q) => q.insert(collections).values(inserts));

  return { writes, report, slugBackfill };
}
