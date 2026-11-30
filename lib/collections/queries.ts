import { and, asc, count, desc, eq, ilike, inArray, sql, type SQL } from "drizzle-orm";
import { db, collections, entries } from "@/lib/db";
import type { CollectionField } from "./types";

/**
 * Läsfrågor för samlingar och poster. Varje fråga filtrerar på site_id
 * (tenant-isolering) — även när collection_id redan pekar ut sajten.
 * Skrivningar ligger i lib/collections/store.ts.
 */

export type CollectionRow = typeof collections.$inferSelect;
export type EntryRow = typeof entries.$inferSelect;

/** Samlingarna för en sajt i deklarationens ordning. */
export async function listCollections(siteId: string): Promise<CollectionRow[]> {
  return db
    .select()
    .from(collections)
    .where(eq(collections.siteId, siteId))
    .orderBy(asc(collections.sortOrder), asc(collections.key));
}

export async function getCollectionByKey(siteId: string, key: string): Promise<CollectionRow | null> {
  const [row] = await db
    .select()
    .from(collections)
    .where(and(eq(collections.siteId, siteId), eq(collections.key, key)))
    .limit(1);
  return row ?? null;
}

export type CollectionNavItem = { key: string; label: string };

/**
 * Menyrader per sajt (AdminShell). Kastar aldrig: saknas tabellen (migrationen
 * inte körd) eller strular databasen visas bara inga samlingar i menyn.
 */
export async function listCollectionNav(siteIds: string[]): Promise<Record<string, CollectionNavItem[]>> {
  if (siteIds.length === 0) return {};
  try {
    const rows = await db
      .select({ siteId: collections.siteId, key: collections.key, label: collections.label })
      .from(collections)
      .where(inArray(collections.siteId, siteIds))
      .orderBy(asc(collections.sortOrder), asc(collections.key));
    const nav: Record<string, CollectionNavItem[]> = {};
    for (const row of rows) (nav[row.siteId] ??= []).push({ key: row.key, label: row.label });
    return nav;
  } catch (err) {
    console.error("collections: kunde inte läsa menyn", err instanceof Error ? err.message : err);
    return {};
  }
}

export type CurrentSchemaCollection = {
  key: string;
  label: string;
  singular: string;
  description: string | null;
  titleField: string;
  slug: boolean;
  sortable: boolean;
  /** Inklusive dolda fält (`hidden: true`), så att utvecklaren ser vad prune skulle ta bort. */
  fields: CollectionField[];
  entryCount: number;
};

/** Samlingarna i GET …/schema. Tom lista om tabellen saknas. */
export async function readCollectionsForSchema(siteId: string): Promise<CurrentSchemaCollection[]> {
  try {
    const [rows, counts] = await Promise.all([
      listCollections(siteId),
      db
        .select({ collectionId: entries.collectionId, n: count() })
        .from(entries)
        .where(eq(entries.siteId, siteId))
        .groupBy(entries.collectionId),
    ]);
    const countById = new Map(counts.map((c) => [c.collectionId, Number(c.n)]));
    return rows.map((row) => ({
      key: row.key,
      label: row.label,
      singular: row.singular,
      description: row.description,
      titleField: row.titleField,
      slug: row.hasSlug,
      sortable: row.sortable,
      fields: row.fields ?? [],
      entryCount: countById.get(row.id) ?? 0,
    }));
  } catch (err) {
    console.error("collections: kunde inte läsa samlingar för schemat", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Ordning i panelen och API:t: manuell för sortable, annars nyast först. */
function entryOrder(collection: CollectionRow, forApi: boolean): SQL[] {
  if (collection.sortable) return [asc(entries.sortOrder), asc(entries.createdAt), asc(entries.id)];
  if (forApi) return [sql`${entries.publishedAt} DESC NULLS LAST`, desc(entries.createdAt), asc(entries.id)];
  return [desc(entries.createdAt), asc(entries.id)];
}

/** Escapar % och _ så att sökordet matchas bokstavligt i ILIKE. */
function likePattern(query: string): string {
  return `%${query.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

export type PanelEntryFilter = {
  /** Sök i titelfältet (skiftlägesokänsligt). */
  q?: string;
  status?: "all" | "published" | "draft";
  limit: number;
  offset: number;
};

/** Poster i panelens lista + antal (totalt, publicerade, utkast) för filterchipsen. */
export async function listEntriesForPanel(siteId: string, collection: CollectionRow, filter: PanelEntryFilter) {
  const base = and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id));
  const conditions: (SQL | undefined)[] = [base];
  const q = filter.q?.trim();
  if (q) conditions.push(ilike(sql`${entries.data}->>${collection.titleField}`, likePattern(q)));
  if (filter.status === "published") conditions.push(eq(entries.published, true));
  if (filter.status === "draft") conditions.push(eq(entries.published, false));
  const where = and(...conditions);

  const [rows, totals, matching] = await Promise.all([
    db
      .select()
      .from(entries)
      .where(where)
      .orderBy(...entryOrder(collection, false))
      .limit(filter.limit)
      .offset(filter.offset),
    db
      .select({ published: entries.published, n: count() })
      .from(entries)
      .where(base)
      .groupBy(entries.published),
    db.select({ n: count() }).from(entries).where(where),
  ]);

  const publishedCount = Number(totals.find((t) => t.published)?.n ?? 0);
  const draftCount = Number(totals.find((t) => !t.published)?.n ?? 0);
  return {
    rows,
    matching: Number(matching[0]?.n ?? 0),
    counts: { all: publishedCount + draftCount, published: publishedCount, draft: draftCount },
  };
}

export async function getEntry(siteId: string, collectionId: string, entryId: string): Promise<EntryRow | null> {
  if (!isUuid(entryId)) return null;
  const [row] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.id, entryId), eq(entries.siteId, siteId), eq(entries.collectionId, collectionId)))
    .limit(1);
  return row ?? null;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

// ---------------------------------------------------------------------------
// Publika API:t — bara publicerade poster
// ---------------------------------------------------------------------------

export async function listPublishedEntries(
  siteId: string,
  collection: CollectionRow,
  limit: number,
  offset: number,
): Promise<{ rows: EntryRow[]; total: number }> {
  const where = and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id), eq(entries.published, true));
  const [rows, total] = await Promise.all([
    db
      .select()
      .from(entries)
      .where(where)
      .orderBy(...entryOrder(collection, true))
      .limit(limit)
      .offset(offset),
    db.select({ n: count() }).from(entries).where(where),
  ]);
  return { rows, total: Number(total[0]?.n ?? 0) };
}

/** Antal publicerade poster per samling för en sajt. */
export async function countPublishedByCollection(siteId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ collectionId: entries.collectionId, n: count() })
    .from(entries)
    .where(and(eq(entries.siteId, siteId), eq(entries.published, true)))
    .groupBy(entries.collectionId);
  return new Map(rows.map((r) => [r.collectionId, Number(r.n)]));
}

/**
 * En publicerad post via slug eller id. Ser värdet ut som ett UUID provas
 * id först, sedan slug (en slug kan i teorin se ut som ett UUID).
 */
export async function findPublishedEntry(
  siteId: string,
  collection: CollectionRow,
  slugOrId: string,
): Promise<EntryRow | null> {
  const base = and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id), eq(entries.published, true));
  if (isUuid(slugOrId)) {
    const [byId] = await db.select().from(entries).where(and(base, eq(entries.id, slugOrId))).limit(1);
    if (byId) return byId;
  }
  if (!collection.hasSlug) return null;
  const [bySlug] = await db.select().from(entries).where(and(base, eq(entries.slug, slugOrId))).limit(1);
  return bySlug ?? null;
}
