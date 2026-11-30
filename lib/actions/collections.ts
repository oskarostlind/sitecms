"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSiteAccess } from "@/lib/guard";
import { isSiteLocked, requireSiteWrite, SITE_LOCKED_MESSAGE } from "@/lib/billing/guard";
import { getCollectionByKey } from "@/lib/collections/queries";
import {
  deleteEntry,
  moveEntry,
  publishEntry,
  reorderSubset,
  saveEntry,
  unpublishEntry,
  type StoreActor,
} from "@/lib/collections/store";

/**
 * Server actions för poster i samlingar (docs/RELEASE-1.0.md Fas 2).
 * Skrivguard: requireSiteAccess + isSiteLocked (actions som returnerar ett
 * resultat) eller requireSiteWrite (form-actions som redirectar). All
 * spar-logik ligger i lib/collections/store.ts.
 */

export type EntryActionResult =
  | {
      ok: true;
      entryId: string;
      published: boolean;
      slug: string | null;
      /** Additivt (release 1.0): "draft" = sparades som utkast, "direct" = live + revision. */
      mode?: "draft" | "direct";
      /** Utkastets läge efter Spara i utkastläge (null = inget utkast kvar). */
      draft?: { updatedAt: string; scheduledAt: string | null } | null;
      /** Aktivitetsloggens post som kan ångra sparningen (direktläge). */
      undoId?: string | null;
    }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

function listPath(siteId: string, key: string) {
  return `/admin/sites/${siteId}/samlingar/${encodeURIComponent(key)}`;
}

async function writableActor(siteId: string): Promise<StoreActor | { error: string }> {
  const user = await requireSiteAccess(siteId);
  if (await isSiteLocked(siteId)) return { error: SITE_LOCKED_MESSAGE };
  return { userId: user.id, userEmail: user.email };
}

function refresh(siteId: string) {
  // Menyn, listan och redigeraren ligger alla under sajtens layout.
  revalidatePath(`/admin/sites/${siteId}`, "layout");
}

export type SaveEntryPayload = {
  /** Önskad slug (tom = från titeln). */
  slug?: string;
  values: Record<string, unknown>;
  /** Revisionen redigeraren laddades mot (utkastläge). */
  baseRevisionId?: string | null;
};

/** Skapar (entryId = null) eller uppdaterar en post. */
export async function saveEntryAction(
  siteId: string,
  collectionKey: string,
  entryId: string | null,
  payload: SaveEntryPayload,
): Promise<EntryActionResult> {
  const actor = await writableActor(siteId);
  if ("error" in actor) return { ok: false, error: actor.error };

  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: "Samlingen finns inte längre." };

  try {
    const result = await saveEntry({
      siteId,
      collection,
      entryId,
      slug: typeof payload?.slug === "string" ? payload.slug : null,
      values: payload?.values && typeof payload.values === "object" ? payload.values : {},
      baseRevisionId: typeof payload?.baseRevisionId === "string" ? payload.baseRevisionId : null,
      actor,
    });
    if (!result.ok) return result;
    refresh(siteId);
    return {
      ok: true,
      entryId: result.entry.id,
      published: result.entry.published,
      // I utkastläge visar formuläret utkastets slug (live ändras först vid Publicera).
      slug: result.slug,
      mode: result.mode,
      draft: result.draft,
      undoId: result.undoId,
    };
  } catch (err) {
    console.error("saveEntryAction: kunde inte spara posten", err);
    return { ok: false, error: "Kunde inte spara. Försök igen." };
  }
}

/** Publicerar eller avpublicerar en post. */
export async function setEntryPublishedAction(
  siteId: string,
  collectionKey: string,
  entryId: string,
  published: boolean,
): Promise<EntryActionResult> {
  const actor = await writableActor(siteId);
  if ("error" in actor) return { ok: false, error: actor.error };

  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: "Samlingen finns inte längre." };

  try {
    const target = { siteId, collection, entryId, actor };
    const result = published ? await publishEntry(target) : await unpublishEntry(target);
    if (!result.ok) return result;
    refresh(siteId);
    return { ok: true, entryId: result.entry.id, published: result.entry.published, slug: result.entry.slug };
  } catch (err) {
    console.error("setEntryPublishedAction: misslyckades", err);
    return { ok: false, error: "Kunde inte ändra publiceringen. Försök igen." };
  }
}

/** <form action> på redigeringssidan (efter bekräftelse). Redirectar till listan. */
export async function deleteEntryAction(siteId: string, collectionKey: string, entryId: string): Promise<void> {
  const user = await requireSiteWrite(siteId);
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) redirect(`/admin/sites/${siteId}`);

  const result = await deleteEntry({ siteId, collection, entryId, actor: { userId: user.id, userEmail: user.email } });
  refresh(siteId);
  redirect(`${listPath(siteId, collectionKey)}${result.ok ? "?deleted=1" : "?error=not-found"}`);
}

export type ReorderActionResult = { ok: true } | { ok: false; error: string };

/** Upp/ner-knapparna i listan (sortable): flyttar posten ett steg i hela samlingen. */
export async function moveEntryAction(
  siteId: string,
  collectionKey: string,
  entryId: string,
  direction: "up" | "down",
): Promise<ReorderActionResult> {
  const actor = await writableActor(siteId);
  if ("error" in actor) return { ok: false, error: actor.error };
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: "Samlingen finns inte längre." };

  try {
    const result = await moveEntry({ siteId, collection, entryId, direction: direction === "up" ? "up" : "down", actor });
    if (!result.ok) return { ok: false, error: result.error };
    refresh(siteId);
    return { ok: true };
  } catch (err) {
    console.error("moveEntryAction: misslyckades", err);
    return { ok: false, error: "Kunde inte ändra ordningen. Försök igen." };
  }
}

/**
 * Dra-och-släpp i listan: `visibleIds` = postarna på sidan i sin nya ordning.
 * De byter plats sinsemellan; poster på andra sidor står kvar.
 */
export async function reorderVisibleEntriesAction(
  siteId: string,
  collectionKey: string,
  visibleIds: string[],
): Promise<ReorderActionResult> {
  const actor = await writableActor(siteId);
  if ("error" in actor) return { ok: false, error: actor.error };
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: "Samlingen finns inte längre." };
  if (!Array.isArray(visibleIds) || visibleIds.some((id) => typeof id !== "string")) {
    return { ok: false, error: "Ogiltig ordning." };
  }

  try {
    const result = await reorderSubset({ siteId, collection, subsetIds: visibleIds, actor });
    if (!result.ok) return { ok: false, error: result.error };
    refresh(siteId);
    return { ok: true };
  } catch (err) {
    console.error("reorderVisibleEntriesAction: misslyckades", err);
    return { ok: false, error: "Kunde inte ändra ordningen. Försök igen." };
  }
}
