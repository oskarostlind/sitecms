"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { blocks, pages } from "@/lib/db/schema";
import { checkBlocksAction } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { logActivity } from "@/lib/audit";
import type { BlockSnapshot } from "@/lib/undo-data";
import { getDraft, loadLive, saveEntity } from "@/lib/content/store";
import { applyPagePatch, type BlockPatch } from "@/lib/content/model";
import { getT } from "@/lib/ui-lang-server";

export type BlockUpdate = {
  blockId: string;
  value: string;
  /** Bildens alt-text. Utelämnad = kolumnen lämnas orörd (t.ex. textblock). */
  alt?: string | null;
};

export type UpdateBlocksResult =
  /**
   * undoId pekar på aktivitetsloggposten som kan ångra just den här sparningen
   * (bara direktläge). `mode` (additivt, fas 1): "direct" = gick live som
   * förut, "draft" = sparades som utkast (sajten i utkastläge). `draft` =
   * utkastets läge efteråt, null när utkastet blev identiskt med live och togs bort.
   */
  | {
      ok: true;
      undoId: string | null;
      mode: "direct" | "draft";
      draft?: { updatedAt: string; scheduledAt: string | null } | null;
    }
  | { ok: false; error: string };

/**
 * Sparar ett eller flera block för en sajt. Skyddas av checkBlocksAction
 * (fas 4: pages.edit för varje berörd sida, utan utkastläge även
 * content.publish; redirectar om användaren saknar åtkomst till siteId) och
 * billing-guarden.
 *
 * Allt går via lib/content/store.ts (docs/RELEASE-1.0.md fas 1):
 * - Utkastläge av (alla befintliga sajter): blocken skrivs live som förut,
 *   plus en revision. Före skrivningen tas en ögonblicksbild som läggs i
 *   aktivitetsloggen så att ändringen kan ångras, adminvyerna revalideras och
 *   kundens sajt pingas.
 * - Utkastläge på: bara sidans utkast skrivs; sajten rörs inte förrän
 *   Publicera. `options.baseRevisionId` = revisionen redigeraren laddades mot.
 */
export async function updateBlocks(
  siteId: string,
  updates: BlockUpdate[],
  options: { baseRevisionId?: string | null } = {},
): Promise<UpdateBlocksResult> {
  // Fas 4: pages.edit för VARJE berörd sida (+ content.publish utan utkastläge) och billing.
  const check = await checkBlocksAction(siteId, (updates ?? []).map((update) => update?.blockId), "save");
  if (!check.ok) return { ok: false, error: check.error };
  const user = check.access.user;

  // Samma utkastläge som guarden bedömde (granskningen, fynd 13b); lagringslagret skriver dessutom
  // aldrig live utan publiceringsrätt.
  const draftMode = check.draftMode;
  if (!updates || updates.length === 0) {
    return { ok: true, undoId: null, mode: draftMode ? "draft" : "direct" };
  }

  const t = await getT();
  const blockIds = updates.map((update) => update.blockId);
  let rows: { id: string; key: string; pageId: string; value: string | null; alt: string | null }[] = [];
  try {
    rows = await db
      .select({ id: blocks.id, key: blocks.key, pageId: blocks.pageId, value: blocks.value, alt: blocks.alt })
      .from(blocks)
      .where(and(inArray(blocks.id, blockIds), eq(blocks.siteId, siteId)));
  } catch (err) {
    console.error("updateBlocks: kunde inte läsa blocken", err);
    return { ok: false, error: t("Kunde inte spara ändringarna. Försök igen.", "Couldn't save the changes. Try again.") };
  }

  const before: BlockSnapshot[] = rows.map((row) => ({ blockId: row.id, value: row.value, alt: row.alt }));
  const byId = new Map(rows.map((row) => [row.id, row]));
  const patchesByPage = new Map<string, BlockPatch[]>();
  for (const update of updates) {
    const row = byId.get(update.blockId);
    if (!row) continue; // block på en annan sajt eller borttaget — ignoreras som förut
    const list = patchesByPage.get(row.pageId) ?? [];
    list.push({ key: row.key, value: update.value, ...(update.alt === undefined ? {} : { alt: update.alt }) });
    patchesByPage.set(row.pageId, list);
  }

  const actor = { userId: user.id, email: user.email, t };
  let draftState: { updatedAt: string; scheduledAt: string | null } | null = null;

  try {
    for (const [pageId, patch] of patchesByPage) {
      const ref = { siteId, type: "page" as const, entityId: pageId };
      const live = await loadLive(ref, t);
      if (!live) continue;
      const draft = draftMode ? await getDraft(ref) : null;
      const next = applyPagePatch(draft?.data ?? live.data, patch);
      const result = await saveEntity(ref, next, {
        draftMode,
        actor,
        canPublish: hasPublishRight(check.access),
        baseRevisionId: options.baseRevisionId ?? null,
        live,
      });
      if (!result.ok) return { ok: false, error: result.error };
      if (result.mode === "draft") {
        draftState = result.draft
          ? { updatedAt: result.draft.updatedAt.toISOString(), scheduledAt: result.draft.scheduledAt?.toISOString() ?? null }
          : null;
      }
    }
  } catch (err) {
    console.error("updateBlocks: misslyckades att spara block", err);
    return { ok: false, error: t("Kunde inte spara ändringarna. Försök igen.", "Couldn't save the changes. Try again.") };
  }

  // Revalidera hela adminträdet för sajten (översikt, sidlista, redigerare).
  revalidatePath(`/admin/sites/${siteId}`, "layout");

  if (draftMode) {
    return { ok: true, undoId: null, mode: "draft", draft: draftState };
  }

  // Be kundens live-sajt hämta nytt innehåll. Får inte stoppa ett i övrigt
  // lyckat spar-svar om revalidation mot frontend-sajten skulle strula.
  try {
    await triggerSiteRevalidation(siteId);
  } catch (err) {
    console.error("updateBlocks: triggerSiteRevalidation misslyckades", err);
  }

  // Aktivitetsloggen: ta reda på vilken/vilka sidor blocken tillhör så
  // loggposten blir begriplig ("Uppdaterade 3 block på Startsida").
  let undoId: string | null = null;

  try {
    // Bara sajtens egna block och sidor (ett block-id från en annan sajt ignoreras som ovan).
    const affectedPages = await db
      .selectDistinct({ title: pages.title })
      .from(blocks)
      .innerJoin(pages, and(eq(blocks.pageId, pages.id), eq(pages.siteId, siteId)))
      .where(and(inArray(blocks.id, blockIds), eq(blocks.siteId, siteId)));

    const pageLabel =
      affectedPages.length === 1
        ? affectedPages[0].title
        : t(`${affectedPages.length} sidor`, `${affectedPages.length} pages`);

    undoId = await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "blocks.update",
      detail: t(`Uppdaterade ${updates.length} block på ${pageLabel}`, `Updated ${updates.length === 1 ? "1 block" : `${updates.length} blocks`} on ${pageLabel}`),
      undoData: before.length > 0 ? { kind: "blocks", blocks: before } : null,
    });
  } catch (err) {
    console.error("updateBlocks: kunde inte skriva aktivitetslogg", err);
  }

  return { ok: true, undoId, mode: "direct" };
}
