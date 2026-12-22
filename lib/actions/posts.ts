"use server";

import { and, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, posts } from "@/lib/db";
import { requireEntityAction, requirePostDelete } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { slugify } from "@/components/content/slugify";
import { logActivity } from "@/lib/audit";
import type { PostSnapshot } from "@/lib/undo-data";
import { deleteEntityContent, recordRevision, saveEntity } from "@/lib/content/store";
import { postDraftFromForm, serializePost, type PostData } from "@/lib/content/model";
import { getT } from "@/lib/ui-lang-server";

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

type PostRow = typeof posts.$inferSelect;

/** Gör om en inläggsrad till en JSON-vänlig ögonblicksbild för ångra-funktionen. */
function snapshotPost(row: PostRow): PostSnapshot {
  return {
    id: row.id,
    siteId: row.siteId,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt,
    body: row.body,
    coverImage: row.coverImage,
    coverImageAlt: row.coverImageAlt,
    published: row.published,
    publishedAt: row.publishedAt ? new Date(row.publishedAt).toISOString() : null,
  };
}

/** Finds a slug that is free for this site, appending -2, -3, ... on collision. */
async function uniqueSlug(siteId: string, base: string, excludeId?: string): Promise<string> {
  let candidate = base;
  let attempt = 2;

  for (;;) {
    const conflicts = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.siteId, siteId), eq(posts.slug, candidate)))
      .limit(1);

    if (conflicts.length === 0 || conflicts[0].id === excludeId) {
      return candidate;
    }

    candidate = `${base}-${attempt}`;
    attempt += 1;
  }
}

/**
 * Creates or updates a post depending on whether the hidden "postId" field is
 * present in the submitted form. Used directly as a <form action> from both
 * the "new post" and "edit post" pages.
 *
 * Utkastläge (docs/RELEASE-1.0.md fas 1, lib/content/store.ts):
 * - av: som förut — inlägget skrivs live (+ revision) och man hamnar i listan.
 * - på: ett befintligt inlägg sparas som utkast (det publicerade ändras inte
 *   förrän Publicera; kryssrutan Publicerad används inte), ett nytt inlägg
 *   skapas opublicerat. Man stannar på inlägget för att kunna publicera.
 */
export async function savePost(formData: FormData): Promise<void> {
  const siteId = readString(formData, "siteId");
  const postId = readString(formData, "postId");
  const access = await requireEntityAction(siteId, { type: "post" }, "save");
  const { user } = access;
  const t = await getT();
  const actor = { userId: user.id, email: user.email, t };
  const canPublish = hasPublishRight(access);
  // Samma utkastläge som guarden bedömde (granskningen, fynd 13b).
  const draftMode = access.draftMode;

  const title = readString(formData, "title") || t("Namnlöst inlägg", "Untitled post");
  const slugInput = readString(formData, "slug");
  const baseSlug = slugify(slugInput || title) || `inlagg-${nanoid(8)}`;
  const slug = await uniqueSlug(siteId, baseSlug, postId || undefined);

  const excerpt = readString(formData, "excerpt") || null;
  // Formulärposter normaliserar radbrytningar till CRLF; markdown lagras med
  // rena radbrytningar så att texten ser likadan ut oavsett var den skrevs.
  const body = readString(formData, "body").replace(/\r\n?/g, "\n") || null;
  const coverImage = readString(formData, "coverImage") || null;
  const coverImageAlt = readString(formData, "coverImageAlt") || null;
  const published = !draftMode && formData.get("published") === "on";
  const baseRevisionId = readString(formData, "baseRevisionId") || null;

  let postIdForRevalidate = postId;
  let justPublished = false;

  if (postId) {
    const [existing] = await db
      .select()
      .from(posts)
      .where(and(eq(posts.id, postId), eq(posts.siteId, siteId)))
      .limit(1);

    if (!existing) {
      throw new Error("Inlägget hittades inte.");
    }

    const ref = { siteId, type: "post" as const, entityId: postId };
    const live = { data: serializePost(existing), title: existing.title };

    if (draftMode) {
      const next = postDraftFromForm(live.data, { title, slug, excerpt, body, coverImage, coverImageAlt });
      const result = await saveEntity(ref, next, { draftMode: true, actor, canPublish, baseRevisionId, live });
      revalidatePath(`/admin/sites/${siteId}`, "layout");
      redirect(`/admin/sites/${siteId}/posts/${postId}?${result.ok ? "draftsaved=1" : "error=save"}`);
    }

    justPublished = published && !existing.published;
    const next: PostData = {
      title,
      slug,
      excerpt,
      body,
      coverImage,
      coverImageAlt,
      published,
      publishedAt:
        published && !existing.publishedAt
          ? new Date().toISOString()
          : existing.publishedAt
            ? new Date(existing.publishedAt).toISOString()
            : null,
    };
    const result = await saveEntity(ref, next, { draftMode: false, actor, canPublish, live });
    if (!result.ok) {
      throw new Error(result.error);
    }

    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: justPublished ? "posts.publish" : "posts.update",
      detail: justPublished
        ? t(`Publicerade inlägget "${title}"`, `Published the post "${title}"`)
        : t(`Uppdaterade inlägget "${title}"`, `Updated the post "${title}"`),
      // Hela inlägget som det såg ut innan, så att en felredigering (eller en
      // publicering som inte var tänkt) går att ta tillbaka.
      undoData: { kind: "post.update", post: snapshotPost(existing) },
    });
  } else {
    const [created] = await db
      .insert(posts)
      .values({
        siteId,
        title,
        slug,
        excerpt,
        body,
        coverImage,
        coverImageAlt,
        published,
        publishedAt: published ? new Date() : null,
      })
      .returning({ id: posts.id });

    postIdForRevalidate = created.id;
    await recordRevision({ siteId, type: "post", entityId: created.id }, "direct", actor);

    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "posts.create",
      detail: published
        ? t(`Skapade och publicerade inlägget "${title}"`, `Created and published the post "${title}"`)
        : t(`Skapade inlägget "${title}"`, `Created the post "${title}"`),
    });

    if (draftMode) {
      // Nytt inlägg i utkastläge: opublicerat, och man stannar på det för att kunna publicera.
      revalidatePath(`/admin/sites/${siteId}`, "layout");
      redirect(`/admin/sites/${siteId}/posts/${created.id}?draftcreated=1`);
    }
  }

  revalidatePath(`/admin/sites/${siteId}/posts`);
  if (postIdForRevalidate) {
    revalidatePath(`/admin/sites/${siteId}/posts/${postIdForRevalidate}`);
  }
  await triggerSiteRevalidation(siteId);

  redirect(`/admin/sites/${siteId}/posts`);
}

/**
 * "Avpublicera" i utkastläge (där kryssrutan Publicerad inte finns): tar bort
 * inlägget från sajten direkt, med revision och Ångra i aktivitetsloggen.
 * Ett eventuellt utkast ligger kvar.
 */
export async function unpublishPost(siteId: string, postId: string): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "post" }, "publish");
  const { user } = access;
  const [existing] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.siteId, siteId)))
    .limit(1);
  if (!existing) throw new Error("Inlägget hittades inte.");

  if (existing.published) {
    const live = { data: serializePost(existing), title: existing.title };
    const result = await saveEntity(
      { siteId, type: "post", entityId: postId },
      { ...live.data, published: false },
      { draftMode: false, actor: { userId: user.id, email: user.email, t: await getT() }, canPublish: hasPublishRight(access), live },
    );
    if (!result.ok) throw new Error(result.error);
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "posts.update",
      detail: t(`Avpublicerade inlägget "${existing.title}"`, `Unpublished the post "${existing.title}"`),
      undoData: { kind: "post.update", post: snapshotPost(existing) },
    });
    await triggerSiteRevalidation(siteId);
  }

  revalidatePath(`/admin/sites/${siteId}`, "layout");
  redirect(`/admin/sites/${siteId}/posts/${postId}?unpublished=1`);
}

/** Deletes a post. Bound to (siteId, postId) as a <form action> on the edit page. */
export async function deletePost(siteId: string, postId: string): Promise<void> {
  const { user, onlyUnpublished } = await requirePostDelete(siteId, postId);

  // Kontroll och radering i en sats: utan publiceringsrätt raderas bara ett
  // inlägg som fortfarande är opublicerat (granskningen, fynd 9).
  const [existing] = await db
    .delete(posts)
    .where(and(eq(posts.id, postId), eq(posts.siteId, siteId), ...(onlyUnpublished ? [eq(posts.published, false)] : [])))
    .returning();

  if (!existing && onlyUnpublished) {
    const [still] = await db.select({ id: posts.id }).from(posts).where(and(eq(posts.id, postId), eq(posts.siteId, siteId))).limit(1);
    // Publicerades medan vi raderade → kräver publiceringsrätt.
    if (still) redirect(`/admin/sites/${siteId}?error=forbidden-permission`);
  }

  if (existing) {
    await deleteEntityContent({ siteId, type: "post", entityId: postId });
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "posts.delete",
      detail: t(`Tog bort inlägget "${existing.title}"`, `Deleted the post "${existing.title}"`),
      // Hela raden sparas i loggen så att ett felaktigt borttaget inlägg går
      // att lägga tillbaka från aktivitetsloggen.
      undoData: { kind: "post.delete", post: snapshotPost(existing) },
    });
  }

  revalidatePath(`/admin/sites/${siteId}/posts`);
  await triggerSiteRevalidation(siteId);

  redirect(`/admin/sites/${siteId}/posts`);
}
