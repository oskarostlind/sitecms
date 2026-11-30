import { and, eq, inArray } from "drizzle-orm";
import { db, pages, posts, seoMeta } from "@/lib/db";
import { isSiteLocked } from "@/lib/billing/guard";
import { editorHref } from "@/lib/content/links";
import { listDrafts, publishDueLazily } from "@/lib/content/store";
import { draftStatus, type DraftStatus, type EntityType } from "@/lib/content/model";

export type DraftBadgeMap = Map<string, DraftStatus>;

export const draftKey = (type: EntityType, entityId: string) => `${type}:${entityId}`;

/**
 * Märken för listor och översikten ("Utkast" / "Schemalagd 20 dec 08:00" /
 * "… väntar – sajten är låst"). Publicerar först förfallna schemalagda utkast
 * (lat publicering) så att listan aldrig visar något som redan borde vara ute.
 * Billing läses bara när något är schemalagt. Fel → tom karta (panelen ska
 * alltid gå att öppna, även innan migrationen körts).
 */
export async function getDraftBadges(siteId: string): Promise<DraftBadgeMap> {
  const map: DraftBadgeMap = new Map();
  try {
    await publishDueLazily(siteId);
    const drafts = await listDrafts(siteId);
    const locked = drafts.some((d) => d.scheduledAt) ? await isSiteLocked(siteId) : false;
    const now = new Date();
    for (const d of drafts) map.set(draftKey(d.type, d.entityId), draftStatus({ scheduledAt: d.scheduledAt, locked, now }));
  } catch (err) {
    console.error(`getDraftBadges: sajt ${siteId}`, err);
  }
  return map;
}

export type DraftOverviewItem = {
  type: EntityType;
  entityId: string;
  title: string;
  href: string;
  status: DraftStatus;
  updatedAt: Date;
};

/**
 * Översiktens lista "Opublicerade ändringar": varje utkast med namn, märke
 * och länk till redigeringsvyn. Fel → tom lista.
 */
export async function getDraftOverview(siteId: string): Promise<DraftOverviewItem[]> {
  try {
    await publishDueLazily(siteId);
    const drafts = await listDrafts(siteId);
    if (drafts.length === 0) return [];
    const locked = drafts.some((d) => d.scheduledAt) ? await isSiteLocked(siteId) : false;
    const ids = (type: EntityType) => drafts.filter((d) => d.type === type).map((d) => d.entityId);
    const uuid = /^[0-9a-f-]{36}$/i;
    const [pageRows, postRows, seoRows] = await Promise.all([
      ids("page").length
        ? db.select({ id: pages.id, title: pages.title }).from(pages).where(and(eq(pages.siteId, siteId), inArray(pages.id, ids("page").filter((id) => uuid.test(id)))))
        : Promise.resolve([]),
      ids("post").length
        ? db.select({ id: posts.id, title: posts.title }).from(posts).where(and(eq(posts.siteId, siteId), inArray(posts.id, ids("post").filter((id) => uuid.test(id)))))
        : Promise.resolve([]),
      ids("seo").length
        ? db.select({ id: seoMeta.id, slug: seoMeta.pageSlug }).from(seoMeta).where(and(eq(seoMeta.siteId, siteId), inArray(seoMeta.pageSlug, ids("seo"))))
        : Promise.resolve([]),
    ]);
    const pageTitle = new Map(pageRows.map((r) => [r.id, r.title]));
    const postTitle = new Map(postRows.map((r) => [r.id, r.title]));
    const seoId = new Map(seoRows.map((r) => [r.slug, r.id]));
    const now = new Date();
    const items: DraftOverviewItem[] = [];
    for (const d of drafts) {
      const status = draftStatus({ scheduledAt: d.scheduledAt, locked, now });
      let title: string | undefined;
      if (d.type === "page") title = pageTitle.get(d.entityId);
      else if (d.type === "post") title = postTitle.get(d.entityId) ? `Inlägg: ${postTitle.get(d.entityId)}` : undefined;
      else if (d.type === "services") title = "Tjänster & priser";
      else if (d.type === "seo") title = seoId.has(d.entityId) ? `SEO för /${d.entityId}` : undefined;
      const href = editorHref(siteId, d.type, d.entityId, seoId.get(d.entityId));
      if (!title || !href) continue; // enheten finns inte längre
      items.push({ type: d.type, entityId: d.entityId, title, href, status, updatedAt: d.updatedAt });
    }
    return items;
  } catch (err) {
    console.error(`getDraftOverview: sajt ${siteId}`, err);
    return [];
  }
}
