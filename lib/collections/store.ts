import { and, asc, count, eq, isNull, max, ne } from "drizzle-orm";
import { isUniqueViolation, runAtomic, type AtomicWrite } from "@/lib/db/atomic";
import { nanoid } from "nanoid";
import { db, collections, entries } from "@/lib/db";
import { logActivity } from "@/lib/audit";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { slugify } from "@/components/content/slugify";
import { columnsFromDocument, documentFromRow, type EntryDocument } from "./serialize";
import { deleteEntityContent, getDraft, getDraftMode, loadLive, publishDraft, recordRevision, saveEntity } from "@/lib/content/store";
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
 * Fas 1 (utkast/revisioner, entity_type = "entry", entity_id = entries.id,
 * data = `EntryDocument` { slug, data }) är inkopplad: en befintlig posts
 * innehåll sparas via lib/content/store.ts `saveEntity` — live + revision
 * `direct` utan utkastläge, annars bara utkastet. Själva skrivningen av
 * live-raden är `writeEntryContent(q, …)` i ./write.ts och körs i samma
 * `runAtomic` som revisionen. En NY post skapas alltid direkt (opublicerad)
 * så att den har ett id att hänga utkast och historik på.
 */

export type StoreActor = { userId: string; userEmail: string };

export type StoreFailure = { ok: false; error: string; fieldErrors?: Record<string, string> };

type EntryTarget = { siteId: string; collection: CollectionRow; entryId: string; actor: StoreActor };

const NOT_FOUND = "Posten hittades inte. Den kan ha tagits bort av någon annan.";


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

/** Skapar en ny (opublicerad) post. Sorteras sist när samlingen sorteras manuellt. */
async function insertEntry(
  siteId: string,
  collection: CollectionRow,
  document: EntryDocument,
  actor: StoreActor,
  now: Date,
): Promise<EntryRow> {
  const columns = columnsFromDocument(document);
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
  return created;
}

// ---------------------------------------------------------------------------
// saveEntry
// ---------------------------------------------------------------------------

export type SaveEntryInput = {
  /** Revisionen redigeraren laddades mot (utkastets bas, konfliktkontroll vid publicering). */
  baseRevisionId?: string | null;
  siteId: string;
  collection: CollectionRow;
  /** null = ny post. */
  entryId: string | null;
  /** Önskad slug från panelen. Tom/utelämnad = skapas från titeln. Ignoreras om samlingen saknar slug. */
  slug?: string | null;
  /** Fältvärden (formulärets EditorValues eller motsvarande). */
  values: Record<string, unknown>;
  actor: StoreActor;
  /** Har användaren publiceringsrätt (lib/permissions/guard.ts hasPublishRight)? Utan den nollas en schemaläggning. */
  canPublish: boolean;
};

export type SaveEntryResult =
  | {
      ok: true;
      entry: EntryRow;
      created: boolean;
      /** "draft" = sparades som utkast (sajten i utkastläge), "direct" = live + revision. */
      mode: "draft" | "direct";
      /** Utkastets läge efteråt (utkastläge); null när utkastet blev likt live och togs bort. */
      draft: { updatedAt: string; scheduledAt: string | null } | null;
      /** Aktivitetsloggens post som kan ångra sparningen (direktläge, befintlig post). */
      undoId: string | null;
      /** Sluggen som sparades (i utkastläge utkastets, som kan skilja sig från live). */
      slug: string | null;
    }
  | StoreFailure;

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

  const draftMode = await getDraftMode(siteId);
  const ref = existing ? { siteId, type: "entry" as const, entityId: existing.id } : null;
  // I utkastläge är utkastet (om det finns) utgångsläget: dolda fält följer med därifrån.
  const draft = ref && draftMode ? await getDraft(ref) : null;
  const baseData = draft?.data?.data ?? existing?.data;
  const data = mergeEntryData(collection.fields, baseData, validated.data);
  const title = entryTitle(collection.titleField, data);

  let slug: string | null = null;
  if (collection.hasSlug) {
    const desired = slugify(input.slug?.trim() || title);
    slug = await uniqueEntrySlug(collection.id, desired, existing?.id ?? null);
  }
  const document: EntryDocument = { slug, data };
  const contentActor = { userId: actor.userId, email: actor.userEmail };

  // Ny post: skapas direkt (opublicerad) så att den får ett id — även i utkastläge.
  if (!existing) {
    let created: EntryRow;
    try {
      created = await insertEntry(siteId, collection, document, actor, now);
    } catch (err) {
      if (isUniqueViolation(err)) {
        return { ok: false, error: "Webbadressen används redan av en annan post. Välj en annan och spara igen.", fieldErrors: { slug: "Används redan." } };
      }
      throw err;
    }
    await recordRevision({ siteId, type: "entry", entityId: created.id }, "direct", contentActor);
    await logActivity({
      userId: actor.userId,
      userEmail: actor.userEmail,
      siteId,
      action: "entries.create",
      detail: `Skapade ${quoteTitle(title)} i ${collection.label}`,
    });
    return { ok: true, entry: created, created: true, mode: draftMode ? "draft" : "direct", draft: null, undoId: null, slug: created.slug };
  }

  const live = await loadLive(ref!);
  if (!live) return { ok: false, error: NOT_FOUND };
  let result: Awaited<ReturnType<typeof saveEntity<"entry">>>;
  try {
    result = await saveEntity(ref!, document, {
      draftMode,
      actor: contentActor,
      canPublish: input.canPublish,
      baseRevisionId: input.baseRevisionId ?? null,
      live,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      return { ok: false, error: "Webbadressen används redan av en annan post. Välj en annan och spara igen.", fieldErrors: { slug: "Används redan." } };
    }
    throw err;
  }
  if (!result.ok) return { ok: false, error: result.error };

  const [entry] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId)))
    .limit(1);
  if (!entry) return { ok: false, error: NOT_FOUND };

  if (result.mode === "draft") {
    // content.draft_saved loggas av lib/content/store.ts (högst en per post och 10 min).
    return {
      ok: true,
      entry,
      created: false,
      mode: "draft",
      draft: result.draft ? { updatedAt: result.draft.updatedAt.toISOString(), scheduledAt: result.draft.scheduledAt?.toISOString() ?? null } : null,
      undoId: null,
      slug,
    };
  }

  // Direktläge: Ångra i aktivitetsloggen återställer revisionen från före sparningen.
  const undoId = await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.update",
    detail: `Uppdaterade ${quoteTitle(title)} i ${collection.label}`,
    undoData: result.previousRevisionId
      ? { kind: "revision", entityType: "entry", entityId: existing.id, locale: "", revisionId: result.previousRevisionId }
      : null,
  });

  // Bara ändringar som syns på sajten skickar webhooken.
  if (entry.published) await triggerSiteRevalidation(siteId);

  return { ok: true, entry, created: false, mode: "direct", draft: null, undoId, slug: entry.slug };
}

// ---------------------------------------------------------------------------
// publish / unpublish / delete
// ---------------------------------------------------------------------------

export type EntryResult = { ok: true; entry: EntryRow } | StoreFailure;

export async function publishEntry({ siteId, collection, entryId, actor }: EntryTarget): Promise<EntryResult> {
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: NOT_FOUND };

  // Utkastläge: Publicera = utkastet (om något) live + revision + published, i en transaktion.
  if (await getDraftMode(siteId)) {
    const result = await publishDraft(
      { siteId, type: "entry", entityId: existing.id },
      { actor: { userId: actor.userId, email: actor.userEmail } },
    );
    if (!result.ok) {
      if (result.code === "no-draft") return { ok: true, entry: existing };
      return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
    }
    const fresh = await loadEntry(siteId, collection.id, entryId);
    return fresh ? { ok: true, entry: fresh } : { ok: false, error: NOT_FOUND };
  }

  // Kräv giltiga obligatoriska fält innan posten syns publikt (fält kan ha
  // blivit obligatoriska i configen efter att posten sparades).
  const check = validateEntryData(collection.fields, { ...(existing.data ?? {}) });
  if (!check.ok) {
    return { ok: false, error: "Posten kan inte publiceras förrän de markerade fälten är ifyllda.", fieldErrors: check.fieldErrors };
  }

  if (existing.published) return { ok: true, entry: existing };

  // Direktläge (sajten utan utkastläge): innehållet är redan live, bara synligheten ändras.
  // I utkastläge publiceras via lib/content/store.ts publishDraft (utkastet + revision + published).
  const now = new Date();
  const [entry] = await db
    .update(entries)
    .set({ published: true, publishedAt: existing.publishedAt ?? now, updatedBy: actor.userId, updatedAt: now })
    // Villkorat: två samtidiga klick publicerar (och loggar) bara en gång.
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id), eq(entries.published, false)))
    .returning();
  if (!entry) {
    const fresh = await loadEntry(siteId, collection.id, entryId);
    return fresh ? { ok: true, entry: fresh } : { ok: false, error: NOT_FOUND };
  }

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

/**
 * Tar bort en post. `onlyUnpublished` (rollen saknar publiceringsrätt): bara
 * en post som fortfarande är opublicerad raderas — villkoret ligger i själva
 * DELETE:n, så en publicering emellan aldrig raderas av misstag (granskningen,
 * fynd 9). Då svarar funktionen `code: "published"`.
 */
export async function deleteEntry({
  siteId,
  collection,
  entryId,
  actor,
  onlyUnpublished = false,
}: EntryTarget & { onlyUnpublished?: boolean }): Promise<{ ok: true } | (StoreFailure & { code?: "published" })> {
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: NOT_FOUND };

  const deleted = await db
    .delete(entries)
    .where(
      and(
        eq(entries.id, existing.id),
        eq(entries.siteId, siteId),
        eq(entries.collectionId, collection.id),
        ...(onlyUnpublished ? [eq(entries.published, false)] : []),
      ),
    )
    .returning({ id: entries.id, published: entries.published });
  if (deleted.length === 0) {
    if (onlyUnpublished && (await loadEntry(siteId, collection.id, entryId))) {
      return { ok: false, code: "published", error: "Posten har publicerats och kan inte tas bort utan publiceringsrätt." };
    }
    return { ok: false, error: NOT_FOUND };
  }

  // Utkast (alla språk), översättningar och begäran om publicering; revisionerna ligger kvar.
  await deleteEntityContent({ siteId, type: "entry", entityId: existing.id });
  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.delete",
    detail: `Tog bort ${quoteTitle(entryTitle(collection.titleField, existing.data))} ur ${collection.label}`,
  });
  if (deleted[0].published) await triggerSiteRevalidation(siteId);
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
  const writes: AtomicWrite[] = [];
  let touchedPublished = false;
  orderedIds.forEach((id, index) => {
    const row = byId.get(id)!;
    if (row.sortOrder === index) return;
    if (row.published) touchedPublished = true;
    writes.push((q) =>
      q
        .update(entries)
        .set({ sortOrder: index, updatedAt: now })
        .where(and(eq(entries.id, id), eq(entries.siteId, siteId), eq(entries.collectionId, collection.id))),
    );
  });
  if (writes.length === 0) return { ok: true };

  // En transaktion (lib/db/atomic.ts): antingen flyttas alla eller ingen.
  await runAtomic((q) => writes.map((write) => write(q)));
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
