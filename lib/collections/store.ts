import { and, asc, count, eq, isNull, max, ne } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { nanoid } from "nanoid";
import { db, collections, entries } from "@/lib/db";
import { logActivity } from "@/lib/audit";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { slugify } from "@/components/content/slugify";
import { columnsFromDocument, documentFromRow, type EntryDocument } from "./serialize";
import { COLLECTION_LIMITS } from "./types";
import { entryTitle, mergeEntryData, validateEntryData } from "./validate";
import { applySubsetOrder, isCompleteOrder, moveInOrder } from "./rules";
import type { CollectionRow, EntryRow } from "./queries";

/**
 * ALLA skrivningar av poster går genom den här modulen (docs/RELEASE-1.0.md Fas 2):
 *
 *   saveEntry       skapa/uppdatera innehållet (validering, slug, gräns 2 000)
 *   publishEntry    published = true (+ published_at första gången)
 *   unpublishEntry  published = false
 *   deleteEntry     radera
 *   reorderEntries  manuell ordning (sortable)
 *
 * Anroparen (lib/actions/collections.ts) har redan kontrollerat inloggning,
 * medlemskap och billing-låsning. Här sker tenant-isolering (site_id i varje
 * WHERE), aktivitetslogg och revalidate-webhook (bara när ändringen syns på
 * sajten, dvs. posten är/var publicerad).
 *
 * Fas 1 (utkast/revisioner, entity_type = "entry") kopplas in på ETT ställe:
 * `writeEntryContent()` nedan. Innehållet passerar där som ett
 * `EntryDocument` ({ slug, data }, lib/collections/serialize.ts) — samma form
 * som ska lagras i content_drafts.data / content_revisions.data.
 */

export type StoreActor = { userId: string; userEmail: string };

export type StoreFailure = { ok: false; error: string; fieldErrors?: Record<string, string> };

type EntryTarget = { siteId: string; collection: CollectionRow; entryId: string; actor: StoreActor };

const NOT_FOUND = "Posten hittades inte. Den kan ha tagits bort av någon annan.";

function isUniqueViolation(err: unknown): boolean {
  const code = (err as { code?: unknown } | null)?.code ?? (err as { cause?: { code?: unknown } } | null)?.cause?.code;
  return code === "23505";
}

/** Kör flera skrivningar atomiskt (Neon: en batch = en transaktion). Pg-drivern (lokalt/e2e) saknar batch → i tur och ordning. */
async function runWrites(writes: BatchItem<"pg">[]): Promise<void> {
  if (writes.length === 0) return;
  const batch = (db as unknown as { batch?: (q: BatchItem<"pg">[]) => Promise<unknown> }).batch;
  if (typeof batch === "function") {
    await batch.call(db, writes as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
    return;
  }
  for (const write of writes) await write;
}

async function loadEntry(siteId: string, collectionId: string, entryId: string): Promise<EntryRow | null> {
  const [row] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.id, entryId), eq(entries.siteId, siteId), eq(entries.collectionId, collectionId)))
    .limit(1);
  return row ?? null;
}

/** Ledig slug i samlingen: bas, bas-2, bas-3 … */
async function uniqueEntrySlug(collectionId: string, base: string, excludeId: string | null): Promise<string> {
  const root = base.slice(0, COLLECTION_LIMITS.slugLength - 6) || `post-${nanoid(6).toLowerCase()}`;
  let candidate = root;
  for (let attempt = 2; attempt < 1000; attempt += 1) {
    const where = excludeId
      ? and(eq(entries.collectionId, collectionId), eq(entries.slug, candidate), ne(entries.id, excludeId))
      : and(eq(entries.collectionId, collectionId), eq(entries.slug, candidate));
    const [conflict] = await db.select({ id: entries.id }).from(entries).where(where).limit(1);
    if (!conflict) return candidate;
    candidate = `${root}-${attempt}`;
  }
  return `${root}-${nanoid(6).toLowerCase()}`;
}

function quoteTitle(title: string): string {
  return title ? `"${title}"` : "en namnlös post";
}

/**
 * FAS 1-KOPPLINGEN. Skriver postens innehåll (slug + data) till live-tabellen.
 *
 * När Fas 1 finns: om sajten har draft_mode → skriv i stället
 * content_drafts (site_id, entity_type "entry", entity_id = entry.id,
 * locale, data = document) och returnera `{ live: false }`; publishEntry
 * applicerar sedan utkastets dokument med den här funktionen och skriver en
 * revision (kind "publish"). Utan draft_mode: skriv live som nu + en revision
 * (kind "direct") med `document`.
 *
 * För en NY post skapas raden alltid (opublicerad) så att den har ett id att
 * hänga utkastet på.
 */
async function writeEntryContent(
  siteId: string,
  collection: CollectionRow,
  existing: EntryRow | null,
  document: EntryDocument,
  actor: StoreActor,
  now: Date,
): Promise<{ entry: EntryRow; live: boolean }> {
  const columns = columnsFromDocument(document);
  if (existing) {
    const [updated] = await db
      .update(entries)
      .set({ slug: columns.slug, data: columns.data, updatedBy: actor.userId, updatedAt: now })
      .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)))
      .returning();
    return { entry: updated, live: true };
  }

  let sortOrder = 0;
  if (collection.sortable) {
    const [row] = await db
      .select({ top: max(entries.sortOrder) })
      .from(entries)
      .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)));
    sortOrder = row?.top === null || row?.top === undefined ? 0 : Number(row.top) + 1;
  }
  const [created] = await db
    .insert(entries)
    .values({
      siteId,
      collectionId: collection.id,
      slug: columns.slug,
      data: columns.data,
      sortOrder,
      published: false,
      createdBy: actor.userId,
      updatedBy: actor.userId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  return { entry: created, live: true };
}

// ---------------------------------------------------------------------------
// saveEntry
// ---------------------------------------------------------------------------

export type SaveEntryInput = {
  siteId: string;
  collection: CollectionRow;
  /** null = ny post. */
  entryId: string | null;
  /** Önskad slug från panelen. Tom/utelämnad = skapas från titeln. Ignoreras om samlingen saknar slug. */
  slug?: string | null;
  /** Fältvärden (formulärets EditorValues eller motsvarande). */
  values: Record<string, unknown>;
  actor: StoreActor;
};

export type SaveEntryResult = { ok: true; entry: EntryRow; created: boolean } | StoreFailure;

export async function saveEntry(input: SaveEntryInput): Promise<SaveEntryResult> {
  const { siteId, collection, actor } = input;
  const now = new Date();

  const existing = input.entryId ? await loadEntry(siteId, collection.id, input.entryId) : null;
  if (input.entryId && !existing) return { ok: false, error: NOT_FOUND };

  if (!existing) {
    const [row] = await db
      .select({ n: count() })
      .from(entries)
      .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)));
    if (Number(row?.n ?? 0) >= COLLECTION_LIMITS.entries) {
      return {
        ok: false,
        error: `${collection.label} har redan ${COLLECTION_LIMITS.entries.toLocaleString("sv-SE")} poster, som är maxgränsen per samling. Ta bort poster du inte behöver för att kunna lägga till nya.`,
      };
    }
  }

  const validated = validateEntryData(collection.fields, input.values);
  if (!validated.ok) {
    return { ok: false, error: "Kontrollera de markerade fälten.", fieldErrors: validated.fieldErrors };
  }

  const data = mergeEntryData(collection.fields, existing?.data, validated.data);
  const title = entryTitle(collection.titleField, data);

  let slug: string | null = null;
  if (collection.hasSlug) {
    const desired = slugify(input.slug?.trim() || title);
    slug = await uniqueEntrySlug(collection.id, desired, existing?.id ?? null);
  }

  let result: { entry: EntryRow; live: boolean };
  try {
    result = await writeEntryContent(siteId, collection, existing, { slug, data }, actor, now);
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "Webbadressen används redan av en annan post. Välj en annan och spara igen.", fieldErrors: { slug: "Används redan." } };
    }
    throw err;
  }

  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: existing ? "entries.update" : "entries.create",
    detail: existing
      ? `Uppdaterade ${quoteTitle(title)} i ${collection.label}`
      : `Skapade ${quoteTitle(title)} i ${collection.label}`,
  });

  // Bara ändringar som syns på sajten skickar webhooken.
  if (result.live && result.entry.published) await triggerSiteRevalidation(siteId);

  return { ok: true, entry: result.entry, created: !existing };
}

// ---------------------------------------------------------------------------
// publish / unpublish / delete
// ---------------------------------------------------------------------------

export type EntryResult = { ok: true; entry: EntryRow } | StoreFailure;

export async function publishEntry({ siteId, collection, entryId, actor }: EntryTarget): Promise<EntryResult> {
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: NOT_FOUND };

  // Kräv giltiga obligatoriska fält innan posten syns publikt (fält kan ha
  // blivit obligatoriska i configen efter att posten sparades).
  const check = validateEntryData(collection.fields, { ...(existing.data ?? {}) });
  if (!check.ok) {
    return { ok: false, error: "Posten kan inte publiceras förrän de markerade fälten är ifyllda.", fieldErrors: check.fieldErrors };
  }

  if (existing.published) return { ok: true, entry: existing };

  // FAS 1: här appliceras ett ev. utkast (content_drafts) via writeEntryContent + revision "publish".
  const now = new Date();
  const [entry] = await db
    .update(entries)
    .set({ published: true, publishedAt: existing.publishedAt ?? now, updatedBy: actor.userId, updatedAt: now })
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)))
    .returning();

  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.publish",
    detail: `Publicerade ${quoteTitle(entryTitle(collection.titleField, entry.data))} i ${collection.label}`,
  });
  await triggerSiteRevalidation(siteId);
  return { ok: true, entry };
}

export async function unpublishEntry({ siteId, collection, entryId, actor }: EntryTarget): Promise<EntryResult> {
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: NOT_FOUND };
  if (!existing.published) return { ok: true, entry: existing };

  const [entry] = await db
    .update(entries)
    .set({ published: false, updatedBy: actor.userId, updatedAt: new Date() })
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)))
    .returning();

  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.unpublish",
    detail: `Avpublicerade ${quoteTitle(entryTitle(collection.titleField, entry.data))} i ${collection.label}`,
  });
  await triggerSiteRevalidation(siteId);
  return { ok: true, entry };
}

export async function deleteEntry({ siteId, collection, entryId, actor }: EntryTarget): Promise<{ ok: true } | StoreFailure> {
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: NOT_FOUND };

  await db
    .delete(entries)
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)));

  // FAS 1: ta även bort postens utkast (content_drafts entity_type "entry"); revisionerna får ligga kvar.
  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.delete",
    detail: `Tog bort ${quoteTitle(entryTitle(collection.titleField, existing.data))} ur ${collection.label}`,
  });
  if (existing.published) await triggerSiteRevalidation(siteId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// Ordning
// ---------------------------------------------------------------------------

export type ReorderInput = { siteId: string; collection: CollectionRow; orderedIds: string[]; actor: StoreActor };

/**
 * Sätter sort_order = position i `orderedIds`. Listan måste innehålla exakt
 * samlingens alla poster (annars har någon ändrat listan under tiden).
 * Bara rader vars position ändrats skrivs.
 */
export async function reorderEntries({ siteId, collection, orderedIds, actor }: ReorderInput): Promise<{ ok: true } | StoreFailure> {
  if (!collection.sortable) return { ok: false, error: "Den här samlingen sorteras inte manuellt." };

  const rows = await db
    .select({ id: entries.id, sortOrder: entries.sortOrder, published: entries.published })
    .from(entries)
    .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)))
    .orderBy(asc(entries.sortOrder), asc(entries.createdAt), asc(entries.id));

  if (!isCompleteOrder(rows.map((r) => r.id), orderedIds)) {
    return { ok: false, error: "Listan har ändrats sedan du laddade sidan. Ladda om och försök igen." };
  }

  const byId = new Map(rows.map((r) => [r.id, r]));
  const now = new Date();
  const writes: BatchItem<"pg">[] = [];
  let touchedPublished = false;
  orderedIds.forEach((id, index) => {
    const row = byId.get(id)!;
    if (row.sortOrder === index) return;
    if (row.published) touchedPublished = true;
    writes.push(
      db
        .update(entries)
        .set({ sortOrder: index, updatedAt: now })
        .where(and(eq(entries.id, id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id))),
    );
  });
  if (writes.length === 0) return { ok: true };

  await runWrites(writes);
  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.reorder",
    detail: `Ändrade ordningen i ${collection.label}`,
  });
  if (touchedPublished) await triggerSiteRevalidation(siteId);
  return { ok: true };
}

/** Flyttar en post ett steg upp eller ner (knapparna i listan). */
export async function moveEntry(
  target: EntryTarget & { direction: "up" | "down" },
): Promise<{ ok: true } | StoreFailure> {
  const rows = await db
    .select({ id: entries.id })
    .from(entries)
    .where(and(eq(entries.siteId, target.siteId), eq(entries.collectionId, target.collection.id)))
    .orderBy(asc(entries.sortOrder), asc(entries.createdAt), asc(entries.id));
  const next = moveInOrder(
    rows.map((r) => r.id),
    target.entryId,
    target.direction,
  );
  if (!next) return { ok: true };
  return reorderEntries({ siteId: target.siteId, collection: target.collection, orderedIds: next, actor: target.actor });
}

/** Dra-och-släpp: byter ordning på några poster sinsemellan (applySubsetOrder). */
export async function reorderSubset(
  input: Omit<ReorderInput, "orderedIds"> & { subsetIds: string[] },
): Promise<{ ok: true } | StoreFailure> {
  const rows = await db
    .select({ id: entries.id })
    .from(entries)
    .where(and(eq(entries.siteId, input.siteId), eq(entries.collectionId, input.collection.id)))
    .orderBy(asc(entries.sortOrder), asc(entries.createdAt), asc(entries.id));
  const next = applySubsetOrder(
    rows.map((r) => r.id),
    input.subsetIds,
  );
  if (!next) return { ok: false, error: "Listan har ändrats sedan du laddade sidan. Ladda om och försök igen." };
  return reorderEntries({ siteId: input.siteId, collection: input.collection, orderedIds: next, actor: input.actor });
}

// ---------------------------------------------------------------------------
// Schema-sync: slug påslaget i efterhand
// ---------------------------------------------------------------------------

/**
 * Ger poster utan slug en slug från titeln (när configen slagit på `slug`
 * för en samling som redan har poster). Kastar aldrig — synken är redan klar.
 */
export async function backfillEntrySlugs(siteId: string, collectionId: string): Promise<void> {
  try {
    const [collection] = await db
      .select()
      .from(collections)
      .where(and(eq(collections.id, collectionId), eq(collections.siteId, siteId)))
      .limit(1);
    if (!collection?.hasSlug) return;
    const missing = await db
      .select()
      .from(entries)
      .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collectionId), isNull(entries.slug)))
      .orderBy(asc(entries.createdAt));
    for (const row of missing) {
      const document = documentFromRow(row);
      const slug = await uniqueEntrySlug(collectionId, slugify(entryTitle(collection.titleField, document.data)), row.id);
      await db
        .update(entries)
        .set({ slug })
        .where(and(eq(entries.id, row.id), eq(entries.siteId, siteId), isNull(entries.slug)));
    }
  } catch (err) {
    console.error(`collections: kunde inte fylla i slugar för samling ${collectionId}`, err instanceof Error ? err.message : err);
  }
}
