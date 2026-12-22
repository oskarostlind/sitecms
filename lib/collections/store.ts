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
import { translator, tx, type T } from "../ui-lang";
import { formatNumber } from "../format";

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

export type StoreActor = {
  userId: string;
  userEmail: string;
  /** Den agerandes språk (felmeddelanden och aktivitetsloggen). Utelämnad = svenska. */
  t?: T;
};

export type StoreFailure = { ok: false; error: string; fieldErrors?: Record<string, string> };

type EntryTarget = { siteId: string; collection: CollectionRow; entryId: string; actor: StoreActor };

const NOT_FOUND = tx(
  "Posten hittades inte. Den kan ha tagits bort av någon annan.",
  "The entry couldn’t be found. Someone else may have deleted it.",
);
const LIST_CHANGED = tx(
  "Listan har ändrats sedan du laddade sidan. Ladda om och försök igen.",
  "The list has changed since you loaded the page. Reload and try again.",
);

function langOf(actor: StoreActor): T {
  return actor.t ?? translator("sv");
}

/** Sluggen upptagen (unikt index). */
function slugTaken(t: T): StoreFailure {
  return {
    ok: false,
    error: t("Webbadressen används redan av en annan post. Välj en annan och spara igen.", "Another entry already uses that URL. Choose a different one and save again."),
    fieldErrors: { slug: t("Används redan.", "Already in use.") },
  };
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

function quoteTitle(title: string, t: T): string {
  return title ? `"${title}"` : t("en namnlös post", "an untitled entry");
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
  const t = langOf(actor);
  const now = new Date();

  const existing = input.entryId ? await loadEntry(siteId, collection.id, input.entryId) : null;
  if (input.entryId && !existing) return { ok: false, error: t(NOT_FOUND) };

  if (!existing) {
    const [row] = await db
      .select({ n: count() })
      .from(entries)
      .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)));
    if (Number(row?.n ?? 0) >= COLLECTION_LIMITS.entries) {
      return {
        ok: false,
        error: t(
          `${collection.label} har redan ${formatNumber(COLLECTION_LIMITS.entries, t.lang)} poster, som är maxgränsen per samling. Ta bort poster du inte behöver för att kunna lägga till nya.`,
          `${collection.label} already has ${formatNumber(COLLECTION_LIMITS.entries, t.lang)} entries, the maximum per collection. Delete entries you don’t need to add new ones.`,
        ),
      };
    }
  }

  const validated = validateEntryData(collection.fields, input.values, t);
  if (!validated.ok) {
    return { ok: false, error: t("Kontrollera de markerade fälten.", "Check the highlighted fields."), fieldErrors: validated.fieldErrors };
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
  const contentActor = { userId: actor.userId, email: actor.userEmail, t };

  // Ny post: skapas direkt (opublicerad) så att den får ett id — även i utkastläge.
  if (!existing) {
    let created: EntryRow;
    try {
      created = await insertEntry(siteId, collection, document, actor, now);
    } catch (err) {
      if (isUniqueViolation(err)) {
        return slugTaken(t);
      }
      throw err;
    }
    await recordRevision({ siteId, type: "entry", entityId: created.id }, "direct", contentActor);
    await logActivity({
      userId: actor.userId,
      userEmail: actor.userEmail,
      siteId,
      action: "entries.create",
      detail: t(`Skapade ${quoteTitle(title, t)} i ${collection.label}`, `Created ${quoteTitle(title, t)} in ${collection.label}`),
    });
    return { ok: true, entry: created, created: true, mode: draftMode ? "draft" : "direct", draft: null, undoId: null, slug: created.slug };
  }

  const live = await loadLive(ref!, t);
  if (!live) return { ok: false, error: t(NOT_FOUND) };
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
      return slugTaken(t);
    }
    throw err;
  }
  if (!result.ok) return { ok: false, error: result.error };

  const [entry] = await db
    .select()
    .from(entries)
    .where(and(eq(entries.id, existing.id), eq(entries.siteId, siteId)))
    .limit(1);
  if (!entry) return { ok: false, error: t(NOT_FOUND) };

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
    detail: t(`Uppdaterade ${quoteTitle(title, t)} i ${collection.label}`, `Updated ${quoteTitle(title, t)} in ${collection.label}`),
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
  const t = langOf(actor);
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: t(NOT_FOUND) };

  // Utkastläge: Publicera = utkastet (om något) live + revision + published, i en transaktion.
  if (await getDraftMode(siteId)) {
    const result = await publishDraft(
      { siteId, type: "entry", entityId: existing.id },
      { actor: { userId: actor.userId, email: actor.userEmail, t } },
    );
    if (!result.ok) {
      if (result.code === "no-draft") return { ok: true, entry: existing };
      return { ok: false, error: result.error, fieldErrors: result.fieldErrors };
    }
    const fresh = await loadEntry(siteId, collection.id, entryId);
    return fresh ? { ok: true, entry: fresh } : { ok: false, error: t(NOT_FOUND) };
  }

  // Kräv giltiga obligatoriska fält innan posten syns publikt (fält kan ha
  // blivit obligatoriska i configen efter att posten sparades).
  const check = validateEntryData(collection.fields, { ...(existing.data ?? {}) }, t);
  if (!check.ok) {
    return {
      ok: false,
      error: t("Posten kan inte publiceras förrän de markerade fälten är ifyllda.", "The entry can’t be published until the highlighted fields are filled in."),
      fieldErrors: check.fieldErrors,
    };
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
    return fresh ? { ok: true, entry: fresh } : { ok: false, error: t(NOT_FOUND) };
  }

  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.publish",
    detail: t(
      `Publicerade ${quoteTitle(entryTitle(collection.titleField, entry.data), t)} i ${collection.label}`,
      `Published ${quoteTitle(entryTitle(collection.titleField, entry.data), t)} in ${collection.label}`,
    ),
  });
  await triggerSiteRevalidation(siteId);
  return { ok: true, entry };
}

export async function unpublishEntry({ siteId, collection, entryId, actor }: EntryTarget): Promise<EntryResult> {
  const t = langOf(actor);
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: t(NOT_FOUND) };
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
    detail: t(
      `Avpublicerade ${quoteTitle(entryTitle(collection.titleField, entry.data), t)} i ${collection.label}`,
      `Unpublished ${quoteTitle(entryTitle(collection.titleField, entry.data), t)} in ${collection.label}`,
    ),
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
  const t = langOf(actor);
  const existing = await loadEntry(siteId, collection.id, entryId);
  if (!existing) return { ok: false, error: t(NOT_FOUND) };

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
      return {
        ok: false,
        code: "published",
        error: t("Posten har publicerats och kan inte tas bort utan publiceringsrätt.", "The entry has been published and can’t be deleted without publishing rights."),
      };
    }
    return { ok: false, error: t(NOT_FOUND) };
  }

  // Utkast (alla språk), översättningar och begäran om publicering; revisionerna ligger kvar.
  await deleteEntityContent({ siteId, type: "entry", entityId: existing.id });
  await logActivity({
    userId: actor.userId,
    userEmail: actor.userEmail,
    siteId,
    action: "entries.delete",
    detail: t(
      `Tog bort ${quoteTitle(entryTitle(collection.titleField, existing.data), t)} ur ${collection.label}`,
      `Deleted ${quoteTitle(entryTitle(collection.titleField, existing.data), t)} from ${collection.label}`,
    ),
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
  const t = langOf(actor);
  if (!collection.sortable) return { ok: false, error: t("Den här samlingen sorteras inte manuellt.", "This collection isn’t sorted manually.") };

  const rows = await db
    .select({ id: entries.id, sortOrder: entries.sortOrder, published: entries.published })
    .from(entries)
    .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collection.id)))
    .orderBy(asc(entries.sortOrder), asc(entries.createdAt), asc(entries.id));

  if (!isCompleteOrder(rows.map((r) => r.id), orderedIds)) {
    return { ok: false, error: t(LIST_CHANGED) };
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
    detail: t(`Ändrade ordningen i ${collection.label}`, `Changed the order in ${collection.label}`),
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
  if (!next) return { ok: false, error: langOf(input.actor)(LIST_CHANGED) };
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
