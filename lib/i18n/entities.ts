/**
 * Standardspråkets innehåll som översättbara fält, per enhet (DB-läsning).
 * Delas av översättningsvyn (lista + redigering) och lib/i18n/save.ts, så
 * att formuläret och sparningen alltid utgår från samma fält.
 *
 * Varje fråga filtrerar på site_id — en enhet från en annan sajt hittas inte.
 */
import { and, asc, desc, eq } from "drizzle-orm";
import { db, blocks, pages, posts, seoMeta, services } from "@/lib/db";
import { fieldLabel } from "@/components/admin/labels";
import {
  pageFields,
  postFields,
  seoFields,
  servicesFields,
  translationProgress,
  type TranslatableField,
  type TranslationProgress,
} from "./fields";
import { servicesEntityId, type TranslatableEntityType, type TranslationData } from "./shapes";
import { getTranslationsForLocale } from "./store";

export type LoadedEntity = {
  entityType: TranslatableEntityType;
  entityId: string;
  /** Rubrik i UI, t.ex. sidans titel. */
  title: string;
  /** Kort förklaring under rubriken. */
  description?: string;
  /** Bygger fälten med en given översättning (null = ingen ännu). */
  fields: (translation: unknown) => TranslatableField[];
};

/** Typerna som översättningsvyn hanterar i Fas 3 (entry kopplas in med Fas 2). */
export const VIEW_ENTITY_TYPES = ["page", "post", "services", "seo"] as const;
export type ViewEntityType = (typeof VIEW_ENTITY_TYPES)[number];

export function isViewEntityType(value: unknown): value is ViewEntityType {
  return typeof value === "string" && (VIEW_ENTITY_TYPES as readonly string[]).includes(value);
}

/** Läser en enhet ur live-tabellerna; null om den inte finns på sajten. */
export async function loadEntity(siteId: string, entityType: ViewEntityType, entityId: string): Promise<LoadedEntity | null> {
  switch (entityType) {
    case "page": {
      const [page] = await db
        .select({ id: pages.id, title: pages.title, description: pages.description })
        .from(pages)
        .where(and(eq(pages.siteId, siteId), eq(pages.id, entityId)))
        .limit(1);
      if (!page) return null;
      const rows = await db
        .select({ key: blocks.key, type: blocks.type, value: blocks.value, alt: blocks.alt, label: blocks.label })
        .from(blocks)
        .where(and(eq(blocks.siteId, siteId), eq(blocks.pageId, page.id)))
        .orderBy(asc(blocks.sortOrder));
      const pageBlocks = rows.map((row) => ({ ...row, label: row.label?.trim() || fieldLabel(row.key) }));
      return {
        entityType,
        entityId: page.id,
        title: page.title,
        description: page.description ?? undefined,
        fields: (translation) => pageFields(pageBlocks, translation as TranslationData["page"] | null),
      };
    }
    case "post": {
      const [post] = await db
        .select({
          id: posts.id,
          title: posts.title,
          excerpt: posts.excerpt,
          body: posts.body,
          coverImage: posts.coverImage,
          coverImageAlt: posts.coverImageAlt,
          published: posts.published,
        })
        .from(posts)
        .where(and(eq(posts.siteId, siteId), eq(posts.id, entityId)))
        .limit(1);
      if (!post) return null;
      return {
        entityType,
        entityId: post.id,
        title: post.title,
        description: post.published ? undefined : "Inlägget är inte publicerat — översättningen syns när det publiceras.",
        fields: (translation) => postFields(post, translation as TranslationData["post"] | null),
      };
    }
    case "services": {
      if (entityId !== servicesEntityId(siteId)) return null;
      const items = await db
        .select({ id: services.id, title: services.title, description: services.description, price: services.price })
        .from(services)
        .where(eq(services.siteId, siteId))
        .orderBy(asc(services.sortOrder));
      return {
        entityType,
        entityId,
        title: "Tjänster & priser",
        description: "Alla tjänster på sajten. Dolda tjänster syns inte publikt på något språk.",
        fields: (translation) => servicesFields(items, translation as TranslationData["services"] | null),
      };
    }
    case "seo": {
      const [seo] = await db
        .select({ pageSlug: seoMeta.pageSlug, title: seoMeta.title, description: seoMeta.description })
        .from(seoMeta)
        .where(and(eq(seoMeta.siteId, siteId), eq(seoMeta.pageSlug, entityId)))
        .limit(1);
      if (!seo) return null;
      return {
        entityType,
        entityId: seo.pageSlug,
        title: `SEO: ${seo.pageSlug}`,
        description: "Sidtitel och beskrivning som visas i sökresultaten. Delningsbilden delas mellan språken.",
        fields: (translation) => seoFields(seo, translation as TranslationData["seo"] | null),
      };
    }
  }
}

export type OverviewItem = {
  entityType: ViewEntityType;
  entityId: string;
  title: string;
  hint?: string;
  progress: TranslationProgress;
};

export type TranslationOverview = {
  pages: OverviewItem[];
  posts: OverviewItem[];
  services: OverviewItem | null;
  seo: OverviewItem[];
};

/** Översättningsvyns lista: varje enhet med "X av Y fält översatta" på språket. */
export async function loadTranslationOverview(siteId: string, locale: string): Promise<TranslationOverview> {
  const [sitePages, siteBlocks, sitePosts, siteServices, siteSeo, translations] = await Promise.all([
    db.select({ id: pages.id, title: pages.title }).from(pages).where(eq(pages.siteId, siteId)).orderBy(asc(pages.sortOrder)),
    db
      .select({ pageId: blocks.pageId, key: blocks.key, type: blocks.type, value: blocks.value, alt: blocks.alt, label: blocks.label })
      .from(blocks)
      .where(eq(blocks.siteId, siteId))
      .orderBy(asc(blocks.sortOrder)),
    db
      .select({
        id: posts.id,
        title: posts.title,
        excerpt: posts.excerpt,
        body: posts.body,
        coverImage: posts.coverImage,
        coverImageAlt: posts.coverImageAlt,
        published: posts.published,
      })
      .from(posts)
      .where(eq(posts.siteId, siteId))
      .orderBy(desc(posts.createdAt)),
    db
      .select({ id: services.id, title: services.title, description: services.description, price: services.price })
      .from(services)
      .where(eq(services.siteId, siteId))
      .orderBy(asc(services.sortOrder)),
    db
      .select({ pageSlug: seoMeta.pageSlug, title: seoMeta.title, description: seoMeta.description })
      .from(seoMeta)
      .where(eq(seoMeta.siteId, siteId))
      .orderBy(asc(seoMeta.pageSlug)),
    getTranslationsForLocale(siteId, locale),
  ]);

  const blocksByPage = new Map<string, typeof siteBlocks>();
  for (const block of siteBlocks) {
    const list = blocksByPage.get(block.pageId) ?? [];
    list.push(block);
    blocksByPage.set(block.pageId, list);
  }

  return {
    pages: sitePages.map((page) => ({
      entityType: "page" as const,
      entityId: page.id,
      title: page.title,
      progress: translationProgress(
        pageFields(
          (blocksByPage.get(page.id) ?? []).map((b) => ({ ...b, label: b.label ?? b.key })),
          translations.page.get(page.id),
        ),
      ),
    })),
    posts: sitePosts.map((post) => ({
      entityType: "post" as const,
      entityId: post.id,
      title: post.title,
      hint: post.published ? undefined : "Utkast",
      progress: translationProgress(postFields(post, translations.post.get(post.id))),
    })),
    services:
      siteServices.length > 0
        ? {
            entityType: "services",
            entityId: servicesEntityId(siteId),
            title: "Tjänster & priser",
            hint: `${siteServices.length} ${siteServices.length === 1 ? "tjänst" : "tjänster"}`,
            progress: translationProgress(servicesFields(siteServices, translations.services.get(servicesEntityId(siteId)))),
          }
        : null,
    seo: siteSeo.map((seo) => ({
      entityType: "seo" as const,
      entityId: seo.pageSlug,
      title: seo.pageSlug,
      progress: translationProgress(seoFields(seo, translations.seo.get(seo.pageSlug))),
    })),
  };
}
