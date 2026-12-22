"use server";

import { and, eq, inArray, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { auditLogs, blocks, posts } from "@/lib/db/schema";
import { checkUndoAction } from "@/lib/permissions/content-guard";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { logActivity } from "@/lib/audit";
import { isUndoData, type PostSnapshot, type UndoData } from "@/lib/undo-data";
import { recordRevision, restoreRevision, type EntityRef } from "@/lib/content/store";
import { getT } from "@/lib/ui-lang-server";
import type { T } from "@/lib/ui-lang";

/** Enheterna som en ångring skrev live — de får en revision (docs/RELEASE-1.0.md fas 1). */
async function undoneEntities(siteId: string, data: UndoData): Promise<EntityRef[]> {
  // Återställningen av en revision skriver själv en revision (`restore`).
  if (data.kind === "revision") return [];
  if (data.kind === "blocks") {
    const ids = data.blocks.map((b) => b.blockId);
    if (ids.length === 0) return [];
    const rows = await db
      .selectDistinct({ pageId: blocks.pageId })
      .from(blocks)
      .where(and(eq(blocks.siteId, siteId), inArray(blocks.id, ids)));
    return rows.map((row) => ({ siteId, type: "page" as const, entityId: row.pageId }));
  }
  return [{ siteId, type: "post", entityId: data.post.id }];
}

export type UndoResult =
  | { ok: true; detail: string }
  | { ok: false; error: string };

/**
 * Hittar en ledig slug för ett återställt inlägg. Under tiden som inlägget var
 * borttaget kan någon annan ha tagit adressen — då får det återställda
 * inlägget suffix i stället för att återställningen misslyckas.
 */
async function freeSlug(siteId: string, base: string, postId: string): Promise<string> {
  let candidate = base;
  let attempt = 2;

  for (;;) {
    const conflicts = await db
      .select({ id: posts.id })
      .from(posts)
      .where(
        and(
          eq(posts.siteId, siteId),
          eq(posts.slug, candidate),
          ne(posts.id, postId)
        )
      )
      .limit(1);

    if (conflicts.length === 0) return candidate;

    candidate = `${base}-${attempt}`;
    attempt += 1;
  }
}

async function restorePost(siteId: string, snapshot: PostSnapshot): Promise<string> {
  const slug = await freeSlug(siteId, snapshot.slug, snapshot.id);
  const publishedAt = snapshot.publishedAt ? new Date(snapshot.publishedAt) : null;

  const [existing] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.id, snapshot.id), eq(posts.siteId, siteId)))
    .limit(1);

  const values = {
    slug,
    title: snapshot.title,
    excerpt: snapshot.excerpt,
    body: snapshot.body,
    coverImage: snapshot.coverImage,
    coverImageAlt: snapshot.coverImageAlt,
    published: snapshot.published,
    publishedAt,
    updatedAt: new Date(),
  };

  if (existing) {
    await db.update(posts).set(values).where(eq(posts.id, snapshot.id));
  } else {
    // Inlägget var borttaget — lägg tillbaka det med samma id, så att
    // eventuella länkar och loggposter fortsätter peka rätt.
    await db.insert(posts).values({ id: snapshot.id, siteId, ...values });
  }

  return snapshot.title;
}

async function applyUndo(siteId: string, data: UndoData, actor: { userId: string; email: string; t: T }): Promise<string> {
  const { t } = actor;
  switch (data.kind) {
    case "revision": {
      // Samma upplevelse som för block: ändringen tas tillbaka direkt på sajten
      // (revision `restore`), oavsett utkastläge.
      const result = await restoreRevision(siteId, data.revisionId, { actor, draftMode: false });
      if (!result.ok) throw new Error(result.error);
      return t(`"${result.title}" återställdes`, `"${result.title}" restored`);
    }

    case "blocks": {
      for (const snapshot of data.blocks) {
        await db
          .update(blocks)
          .set({ value: snapshot.value, alt: snapshot.alt, updatedAt: new Date() })
          .where(and(eq(blocks.id, snapshot.blockId), eq(blocks.siteId, siteId)));
      }
      return t(`${data.blocks.length} block återställdes`, `${data.blocks.length === 1 ? "1 block" : `${data.blocks.length} blocks`} restored`);
    }

    case "post.update": {
      const title = await restorePost(siteId, data.post);
      return t(`Inlägget "${title}" återställdes`, `Post "${title}" restored`);
    }

    case "post.delete": {
      const title = await restorePost(siteId, data.post);
      return t(`Inlägget "${title}" lades tillbaka`, `Post "${title}" put back`);
    }
  }
}

/**
 * Ångrar en ändring utifrån ögonblicksbilden i aktivitetsloggen.
 *
 * Varje post kan bara ångras en gång (undoneAt sätts atomiskt innan
 * ångringen görs — villkorad UPDATE … WHERE undone_at IS NULL), och åtkomsten
 * kontrolleras mot sajten som posten hör till — en kund kan aldrig ångra
 * något på någon annans sajt. Själva ångrandet loggas i sin tur, så
 * historiken förblir komplett.
 */
export async function undoActivity(logId: string): Promise<UndoResult> {
  const t = await getT();
  const [entry] = await db
    .select()
    .from(auditLogs)
    .where(eq(auditLogs.id, logId))
    .limit(1);

  if (!entry) {
    return { ok: false, error: t("Händelsen hittades inte.", "The event wasn't found.") };
  }

  if (!entry.siteId) {
    return { ok: false, error: t("Den här händelsen går inte att ångra.", "This event can't be undone.") };
  }

  // Fas 4: history.restore + redigera + publicera för enheten/sidorna i undo_data, och billing.
  const check = await checkUndoAction(entry.siteId, entry.undoData);
  if (!check.ok) return { ok: false, error: check.error };
  const user = check.access.user;

  if (entry.undoneAt) {
    return { ok: false, error: t("Ändringen är redan ångrad.", "The change has already been undone.") };
  }

  if (!isUndoData(entry.undoData)) {
    return { ok: false, error: t("Den här händelsen går inte att ångra.", "This event can't be undone.") };
  }

  // Markera posten som ångrad FÖRST, atomiskt: bara den som flyttar undone_at
  // från NULL får ångra (två samtidiga klick ångrar aldrig två gånger).
  const undoneAt = new Date();
  const claimed = await db
    .update(auditLogs)
    .set({ undoneAt })
    .where(and(eq(auditLogs.id, logId), isNull(auditLogs.undoneAt)))
    .returning({ id: auditLogs.id });
  if (claimed.length !== 1) {
    return { ok: false, error: t("Ändringen är redan ångrad.", "The change has already been undone.") };
  }

  let detail: string;

  try {
    detail = await applyUndo(entry.siteId, entry.undoData, { userId: user.id, email: user.email, t });
  } catch (err) {
    console.error("undoActivity: kunde inte återställa", err);
    // Ångringen gick inte igenom — släpp markeringen så att den kan provas igen.
    try {
      await db
        .update(auditLogs)
        .set({ undoneAt: null })
        .where(and(eq(auditLogs.id, logId), eq(auditLogs.undoneAt, undoneAt)));
    } catch (releaseErr) {
      console.error("undoActivity: kunde inte släppa markeringen", releaseErr);
    }
    return { ok: false, error: t("Kunde inte ångra ändringen. Försök igen.", "Couldn't undo the change. Try again.") };
  }

  try {
    for (const ref of await undoneEntities(entry.siteId, entry.undoData)) {
      await recordRevision(ref, "direct", { userId: user.id, email: user.email });
    }
  } catch (err) {
    console.error("undoActivity: kunde inte skriva revision", err);
  }

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId: entry.siteId,
    action: "activity.undo",
    detail: t(`Ångrade: ${entry.detail ?? entry.action} (${detail})`, `Undid: ${entry.detail ?? entry.action} (${detail})`),
  });

  revalidatePath(`/admin/sites/${entry.siteId}`, "layout");
  revalidatePath("/admin/aktivitet");

  try {
    await triggerSiteRevalidation(entry.siteId);
  } catch (err) {
    console.error("undoActivity: triggerSiteRevalidation misslyckades", err);
  }

  return { ok: true, detail };
}
