"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { checkEntryAction, checkEntrySave, requireEntryDelete } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import type { EntityAction } from "@/lib/permissions/rules";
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
import { getT } from "@/lib/ui-lang-server";

/**
 * Server actions för poster i samlingar (docs/RELEASE-1.0.md Fas 2).
 * Skrivguard (fas 4): collections.edit för samlingens nyckel + billing via
 * checkEntryAction/checkEntrySave (resultat) eller requireEntryDelete (redirect). All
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

async function writableActor(siteId: string, collectionKey: string, action: EntityAction): Promise<StoreActor | { error: string }> {
  // Fas 4: collections.edit för just den här samlingen (+ publicera där det krävs) och billing.
  const check = await checkEntryAction(siteId, collectionKey, action);
  if (!check.ok) return { error: check.error };
  const user = check.access.user;
  return { userId: user.id, userEmail: user.email, t: await getT() };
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
  const check = await checkEntrySave(siteId, collectionKey, entryId);
  if (!check.ok) return { ok: false, error: check.error };
  const t = await getT();
  const actor = { userId: check.access.user.id, userEmail: check.access.user.email, t } as StoreActor | { error: string };
  if ("error" in actor) return { ok: false, error: actor.error };

  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: t("Samlingen finns inte längre.", "This collection no longer exists.") };

  try {
    const result = await saveEntry({
      siteId,
      collection,
      entryId,
      slug: typeof payload?.slug === "string" ? payload.slug : null,
      values: payload?.values && typeof payload.values === "object" ? payload.values : {},
      baseRevisionId: typeof payload?.baseRevisionId === "string" ? payload.baseRevisionId : null,
      actor,
      canPublish: hasPublishRight(check.access),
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
    return { ok: false, error: t("Kunde inte spara. Försök igen.", "Couldn’t save. Please try again.") };
  }
}

/** Publicerar eller avpublicerar en post. */
export async function setEntryPublishedAction(
  siteId: string,
  collectionKey: string,
  entryId: string,
  published: boolean,
): Promise<EntryActionResult> {
  const actor = await writableActor(siteId, collectionKey, "publish");
  if ("error" in actor) return { ok: false, error: actor.error };

  const t = await getT();
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: t("Samlingen finns inte längre.", "This collection no longer exists.") };

  try {
    const target = { siteId, collection, entryId, actor };
    const result = published ? await publishEntry(target) : await unpublishEntry(target);
    if (!result.ok) return result;
    refresh(siteId);
    return { ok: true, entryId: result.entry.id, published: result.entry.published, slug: result.entry.slug };
  } catch (err) {
    console.error("setEntryPublishedAction: misslyckades", err);
    return { ok: false, error: t("Kunde inte ändra publiceringen. Försök igen.", "Couldn’t change the publishing status. Please try again.") };
  }
}

/** <form action> på redigeringssidan (efter bekräftelse). Redirectar till listan. */
export async function deleteEntryAction(siteId: string, collectionKey: string, entryId: string): Promise<void> {
  const { user, onlyUnpublished } = await requireEntryDelete(siteId, collectionKey, entryId);
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) redirect(`/admin/sites/${siteId}`);

  const actor = { userId: user.id, userEmail: user.email, t: await getT() };
  const result = await deleteEntry({ siteId, collection, entryId, actor, onlyUnpublished });
  // Publicerades medan vi raderade → kräver publiceringsrätt (granskningen, fynd 9).
  if (!result.ok && result.code === "published") redirect(`/admin/sites/${siteId}?error=forbidden-permission`);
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
  // Ordningen skrivs direkt till sajten (inget utkast) → kräver publicering.
  const actor = await writableActor(siteId, collectionKey, "publish");
  if ("error" in actor) return { ok: false, error: actor.error };
  const t = await getT();
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: t("Samlingen finns inte längre.", "This collection no longer exists.") };

  try {
    const result = await moveEntry({ siteId, collection, entryId, direction: direction === "up" ? "up" : "down", actor });
    if (!result.ok) return { ok: false, error: result.error };
    refresh(siteId);
    return { ok: true };
  } catch (err) {
    console.error("moveEntryAction: misslyckades", err);
    return { ok: false, error: t("Kunde inte ändra ordningen. Försök igen.", "Couldn’t change the order. Please try again.") };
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
  const actor = await writableActor(siteId, collectionKey, "publish");
  if ("error" in actor) return { ok: false, error: actor.error };
  const t = await getT();
  const collection = await getCollectionByKey(siteId, collectionKey);
  if (!collection) return { ok: false, error: t("Samlingen finns inte längre.", "This collection no longer exists.") };
  if (!Array.isArray(visibleIds) || visibleIds.some((id) => typeof id !== "string")) {
    return { ok: false, error: t("Ogiltig ordning.", "Invalid order.") };
  }

  try {
    const result = await reorderSubset({ siteId, collection, subsetIds: visibleIds, actor });
    if (!result.ok) return { ok: false, error: result.error };
    refresh(siteId);
    return { ok: true };
  } catch (err) {
    console.error("reorderVisibleEntriesAction: misslyckades", err);
    return { ok: false, error: t("Kunde inte ändra ordningen. Försök igen.", "Couldn’t change the order. Please try again.") };
  }
}
