"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { del } from "@vercel/blob";
import { db, media } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { checkWritePermission } from "@/lib/permissions/guard";
import { logActivity } from "@/lib/audit";
import { getT } from "@/lib/ui-lang-server";

export type DeleteMediaResult = { ok: true } | { ok: false; error: string };

/**
 * Deletes a media item: removes the blob from Vercel Blob storage (best
 * effort — a missing/already-deleted blob must not block removing the DB
 * row) and deletes the media table row. Called directly from the client
 * media grid (components/admin/MediaGrid.tsx), not as a <form action>.
 */
export async function deleteMedia(
  siteId: string,
  mediaId: string
): Promise<DeleteMediaResult> {
  // Fas 4: media.manage + billing-guarden i samma kontroll.
  const check = await checkWritePermission(await requireUser(), siteId, "media.manage");
  if (!check.ok) {
    if (check.code === "no-access" || check.code === "unauthenticated") redirect("/admin?error=forbidden");
    return { ok: false, error: check.error };
  }
  const user = check.access.user;

  const t = await getT();
  const [existing] = await db
    .select()
    .from(media)
    .where(and(eq(media.id, mediaId), eq(media.siteId, siteId)))
    .limit(1);

  if (!existing) {
    return { ok: false, error: t("Filen hittades inte.", "The file wasn't found.") };
  }

  try {
    await del(existing.url);
  } catch (err) {
    // Blobben kan redan vara borttagen eller lagringen tillfälligt otillgänglig.
    // Vi fortsätter ändå och tar bort DB-raden så biblioteket inte visar
    // "spökfiler" som inte går att ta bort.
    console.error("deleteMedia: kunde inte ta bort blob", err);
  }

  try {
    await db
      .delete(media)
      .where(and(eq(media.id, mediaId), eq(media.siteId, siteId)));
  } catch (err) {
    console.error("deleteMedia: kunde inte ta bort DB-raden", err);
    return { ok: false, error: t("Kunde inte ta bort filen. Försök igen.", "Couldn't delete the file. Try again.") };
  }

  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "media.delete",
    detail: t(`Tog bort filen "${existing.filename}"`, `Deleted the file "${existing.filename}"`),
  });

  revalidatePath(`/admin/sites/${siteId}/media`);

  return { ok: true };
}
