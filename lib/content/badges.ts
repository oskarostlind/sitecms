import { and, eq, inArray } from "drizzle-orm";
import { db, collections, entries, pages, posts, seoMeta } from "@/lib/db";
import { isSiteLocked } from "@/lib/billing/guard";
import { editorHref } from "@/lib/content/links";
import { listDrafts, publishDueLazily } from "@/lib/content/store";
import { draftStatus, type DraftStatus, type EntityType } from "@/lib/content/model";
import { entryTitle } from "@/lib/collections/validate";
import { isDefaultLocale } from "@/lib/i18n/locale-key";
import { localeLabel } from "@/lib/i18n/locales";
import { getT } from "@/lib/ui-lang-server";
import type { UiLang } from "@/lib/ui-lang";

export type DraftBadgeMap = Map<string, DraftStatus>;

export const draftKey = (type: EntityType, entityId: string) => `${type}:${entityId}`;

/** "Utkast" → "Utkast · Engelska" för ett utkast på ett översättningsspråk. */
function withLocaleLabel(status: DraftStatus, locale: string, lang: UiLang): DraftStatus {
  return isDefaultLocale(locale) ? status : { ...status, label: `${status.label} · ${localeLabel(locale, lang)}` };
}

/**
 * Märken för listor och översikten ("Utkast" / "Schemalagd 20 dec 08:00" /
 * "… väntar – sajten är låst"). Publicerar först förfallna schemalagda utkast
 * (lat publicering) så att listan aldrig visar något som redan borde vara ute.
 * Billing läses bara när något är schemalagt. Fel → tom karta (panelen ska
 * alltid gå att öppna, även innan migrationen körts).
 *
 * En enhet har ett märke: standardspråkets utkast om det finns, annars det
 * första utkastet på ett översättningsspråk (med språket i etiketten).
 */
export async function getDraftBadges(siteId: string): Promise<DraftBadgeMap> {
  const map: DraftBadgeMap = new Map();
  try {
    await publishDueLazily(siteId);
    const drafts = await listDrafts(siteId);
    const locked = drafts.some((d) => d.scheduledAt) ? await isSiteLocked(siteId) : false;
    const now = new Date();
    const t = await getT();
    // Standardspråket först så att det vinner.
    const ordered = [...drafts.filter((d) => isDefaultLocale(d.locale)), ...drafts.filter((d) => !isDefaultLocale(d.locale))];
    for (const d of ordered) {
      const key = draftKey(d.type, d.entityId);
      if (map.has(key)) continue;
      map.set(key, withLocaleLabel(draftStatus({ scheduledAt: d.scheduledAt, locked, now }, t), d.locale, t.lang));
    }
  } catch (err) {
    console.error(`getDraftBadges: sajt ${siteId}`, err);
  }
  return map;
}

export type DraftOverviewItem = {
  type: EntityType;
  entityId: string;
  /** Lagrad språknyckel ('' = standardspråket). */
  locale: string;
  title: string;
  href: string;
  status: DraftStatus;
  updatedAt: Date;
};

/**
 * Översiktens lista "Opublicerade ändringar": varje utkast (alla enhetstyper
 * och språk) med namn, märke och länk till redigeringsvyn på rätt språk.
 * Fel → tom lista.
 */
export async function getDraftOverview(siteId: string): Promise<DraftOverviewItem[]> {
  try {
    await publishDueLazily(siteId);
    const drafts = await listDrafts(siteId);
    if (drafts.length === 0) return [];
    const locked = drafts.some((d) => d.scheduledAt) ? await isSiteLocked(siteId) : false;
    const uuid = /^[0-9a-f-]{36}$/i;
    const ids = (type: EntityType) => [...new Set(drafts.filter((d) => d.type === type).map((d) => d.entityId))];
    const uuids = (type: EntityType) => ids(type).filter((id) => uuid.test(id));
    const [pageRows, postRows, seoRows, entryRows] = await Promise.all([
      uuids("page").length
        ? db.select({ id: pages.id, title: pages.title }).from(pages).where(and(eq(pages.siteId, siteId), inArray(pages.id, uuids("page"))))
        : Promise.resolve([]),
      uuids("post").length
        ? db.select({ id: posts.id, title: posts.title }).from(posts).where(and(eq(posts.siteId, siteId), inArray(posts.id, uuids("post"))))
        : Promise.resolve([]),
      ids("seo").length
        ? db.select({ id: seoMeta.id, slug: seoMeta.pageSlug }).from(seoMeta).where(and(eq(seoMeta.siteId, siteId), inArray(seoMeta.pageSlug, ids("seo"))))
        : Promise.resolve([]),
      uuids("entry").length
        ? db
            .select({ id: entries.id, data: entries.data, key: collections.key, label: collections.label, titleField: collections.titleField })
            .from(entries)
            .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, siteId)))
            .where(and(eq(entries.siteId, siteId), inArray(entries.id, uuids("entry"))))
        : Promise.resolve([]),
    ]);
    const pageTitle = new Map(pageRows.map((r) => [r.id, r.title]));
    const postTitle = new Map(postRows.map((r) => [r.id, r.title]));
    const seoId = new Map(seoRows.map((r) => [r.slug, r.id]));
    const entryInfo = new Map(entryRows.map((r) => [r.id, r]));
    const now = new Date();
    const t = await getT();
    const items: DraftOverviewItem[] = [];
    for (const d of drafts) {
      const status = withLocaleLabel(draftStatus({ scheduledAt: d.scheduledAt, locked, now }, t), d.locale, t.lang);
      const locale = isDefaultLocale(d.locale) ? null : d.locale;
      let title: string | undefined;
      let collectionKey: string | null = null;
      if (d.type === "page") title = pageTitle.get(d.entityId);
      else if (d.type === "post") title = postTitle.get(d.entityId) ? t(`Inlägg: ${postTitle.get(d.entityId)}`, `Post: ${postTitle.get(d.entityId)}`) : undefined;
      else if (d.type === "services") title = d.entityId === siteId ? t("Tjänster & priser", "Services & prices") : undefined;
      else if (d.type === "seo") title = seoId.has(d.entityId) ? t(`SEO för /${d.entityId}`, `SEO for /${d.entityId}`) : undefined;
      else if (d.type === "entry") {
        const info = entryInfo.get(d.entityId);
        if (info) {
          title = `${info.label}: ${entryTitle(info.titleField, info.data) || t("(Utan titel)", "(Untitled)")}`;
          collectionKey = info.key;
        }
      }
      const href = editorHref(siteId, d.type, d.entityId, { seoId: seoId.get(d.entityId), collectionKey, locale });
      if (!title || !href) continue; // enheten finns inte längre (eller ett kvarlämnat entity_id)
      items.push({ type: d.type, entityId: d.entityId, locale: d.locale, title, href, status, updatedAt: d.updatedAt });
    }
    return items;
  } catch (err) {
    console.error(`getDraftOverview: sajt ${siteId}`, err);
    return [];
  }
}
