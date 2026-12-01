/**
 * Standardspråkets innehåll som översättbara fält, per enhet (DB-läsning).
 * Delas av översättningsvyn (lista + redigering) och lib/i18n/save.ts, så
 * att formuläret och sparningen alltid utgår från samma fält.
 *
 * Varje fråga filtrerar på site_id — en enhet från en annan sajt hittas inte.
 */
import { and, asc, desc, eq } from "drizzle-orm";
import { db, blocks, collections, entries, pages, posts, seoMeta, services } from "@/lib/db";
import { fieldLabel } from "@/components/admin/labels";
import { entryTitle, visibleFields } from "@/lib/collections/validate";
import { COLLECTION_FIELD_TYPE_LABELS, type EntryImageValue } from "@/lib/collections/types";
import {
  entryFields,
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

/**
 * Ett fält som INTE översätts (delas mellan språken): visas låst bredvid
 * översättningen med en förklaring (språkväljaren i redigeringsvyerna).
 */
export type SharedField = {
  label: string;
  /** Värdet som det ser ut på alla språk (text), eller null när tomt. */
  value: string | null;
  /** Varför det inte går att översätta, t.ex. "Bilden delas mellan språken." */
  reason: string;
  /** Rubrik för en grupp (t.ex. tjänstens namn), som TranslatableField.group. */
  group?: string;
};

export type LoadedEntity = {
  entityType: TranslatableEntityType;
  entityId: string;
  /** Rubrik i UI, t.ex. sidans titel. */
  title: string;
  /** Kort förklaring under rubriken. */
  description?: string;
  /** Bygger fälten med en given översättning (null = ingen ännu). */
  fields: (translation: unknown) => TranslatableField[];
  /** Fält som delas mellan språken (visas låsta). */
  shared: SharedField[];
  /** Poster: samlingens nyckel (länkar). */
  collectionKey?: string;
};

const SHARED_IMAGE = "Bilden delas mellan språken. Byt den på standardspråket.";
const SHARED_VALUE = "Värdet delas mellan språken. Ändra det på standardspråket.";

/** Typerna som översättningsvyn och språkväljaren hanterar. */
export const VIEW_ENTITY_TYPES = ["page", "post", "services", "seo", "entry"] as const;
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
        shared: pageBlocks
          .filter((block) => block.type === "image")
          .map((block) => ({ label: `${block.label} – bild`, value: block.value, reason: SHARED_IMAGE })),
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
          slug: posts.slug,
          publishedAt: posts.publishedAt,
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
        shared: [
          { label: "Webbadress", value: `/${post.slug}`, reason: "Webbadressen delas mellan språken." },
          { label: "Omslagsbild", value: post.coverImage, reason: SHARED_IMAGE },
          {
            label: "Publicerad",
            value: post.published ? (post.publishedAt ? `Ja, ${post.publishedAt.toISOString().slice(0, 10)}` : "Ja") : "Nej",
            reason: "Publicering och datum gäller alla språk.",
          },
        ],
      };
    }
    case "services": {
      if (entityId !== servicesEntityId(siteId)) return null;
      const items = await db
        .select({ id: services.id, title: services.title, description: services.description, price: services.price, visible: services.visible })
        .from(services)
        .where(eq(services.siteId, siteId))
        .orderBy(asc(services.sortOrder));
      return {
        entityType,
        entityId,
        title: "Tjänster & priser",
        description: "Alla tjänster på sajten. Dolda tjänster syns inte publikt på något språk.",
        fields: (translation) => servicesFields(items, translation as TranslationData["services"] | null),
        shared: items.map((item, index) => ({
          label: "Ordning och synlighet",
          value: `Plats ${index + 1} · ${item.visible ? "synlig" : "dold"}`,
          reason: "Ordning och synlighet delas mellan språken.",
          group: item.title || "Namnlös tjänst",
        })),
      };
    }
    case "seo": {
      const [seo] = await db
        .select({ pageSlug: seoMeta.pageSlug, title: seoMeta.title, description: seoMeta.description, ogImage: seoMeta.ogImage })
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
        shared: [{ label: "Delningsbild", value: seo.ogImage || null, reason: SHARED_IMAGE }],
      };
    }
    case "entry": {
      if (!/^[0-9a-f-]{36}$/i.test(entityId)) return null;
      const [row] = await db
        .select({
          id: entries.id,
          slug: entries.slug,
          data: entries.data,
          published: entries.published,
          sortOrder: entries.sortOrder,
          key: collections.key,
          label: collections.label,
          titleField: collections.titleField,
          hasSlug: collections.hasSlug,
          sortable: collections.sortable,
          fields: collections.fields,
        })
        .from(entries)
        .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, siteId)))
        .where(and(eq(entries.siteId, siteId), eq(entries.id, entityId)))
        .limit(1);
      if (!row) return null;
      const defs = visibleFields(row.fields).map((field) => ({ ...field, label: field.label?.trim() || field.key }));
      const data = (row.data ?? {}) as Record<string, unknown>;
      const shared: SharedField[] = [];
      if (row.hasSlug) shared.push({ label: "Webbadress", value: row.slug ? `/${row.slug}` : null, reason: "Webbadressen delas mellan språken." });
      for (const field of defs) {
        if (field.type === "text" || field.type === "richtext") continue;
        const raw = data[field.key];
        let value: string | null = null;
        if (field.type === "image") value = (raw as EntryImageValue | null)?.value ?? null;
        else if (field.type === "boolean") value = raw === true ? "Ja" : "Nej";
        else if (field.type === "select") value = field.options?.find((option) => option.value === raw)?.label ?? (typeof raw === "string" ? raw : null);
        else if (raw !== null && raw !== undefined && raw !== "") value = String(raw);
        shared.push({
          label: `${field.label} (${COLLECTION_FIELD_TYPE_LABELS[field.type]})`,
          value,
          reason:
            field.type === "image"
              ? SHARED_IMAGE
              : field.type === "select"
                ? "Valet delas mellan språken. Alternativens etiketter översätts inte i den här versionen."
                : SHARED_VALUE,
        });
      }
      if (row.sortable) shared.push({ label: "Ordning", value: `Plats ${row.sortOrder + 1}`, reason: "Ordningen delas mellan språken." });
      const title = entryTitle(row.titleField, row.data) || "(Utan titel)";
      return {
        entityType,
        entityId: row.id,
        title,
        description: row.published ? undefined : "Posten är inte publicerad — översättningen syns när den publiceras.",
        fields: (translation) => entryFields(defs, data, translation as TranslationData["entry"] | null),
        shared,
        collectionKey: row.key,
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
  /** SEO: seo_meta.id (redigeringsvyns adress). */
  seoId?: string;
  /** Poster: samlingens nyckel (redigeringsvyns adress). */
  collectionKey?: string;
};

export type TranslationOverview = {
  pages: OverviewItem[];
  posts: OverviewItem[];
  services: OverviewItem | null;
  seo: OverviewItem[];
  /** Poster i samlingar, med samlingens namn och nyckel (länken till redigeringsvyn). */
  entries: (OverviewItem & { collectionKey: string; collectionLabel: string })[];
};

/** Översättningsvyns lista: varje enhet med "X av Y fält översatta" på språket. */
export async function loadTranslationOverview(siteId: string, locale: string): Promise<TranslationOverview> {
  const [sitePages, siteBlocks, sitePosts, siteServices, siteSeo, translations, siteEntries] = await Promise.all([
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
      .select({ id: seoMeta.id, pageSlug: seoMeta.pageSlug, title: seoMeta.title, description: seoMeta.description })
      .from(seoMeta)
      .where(eq(seoMeta.siteId, siteId))
      .orderBy(asc(seoMeta.pageSlug)),
    getTranslationsForLocale(siteId, locale),
    db
      .select({
        id: entries.id,
        data: entries.data,
        published: entries.published,
        key: collections.key,
        label: collections.label,
        titleField: collections.titleField,
        fields: collections.fields,
      })
      .from(entries)
      .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, siteId)))
      .where(eq(entries.siteId, siteId))
      .orderBy(asc(collections.sortOrder), asc(entries.sortOrder), desc(entries.createdAt)),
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
      seoId: seo.id,
      progress: translationProgress(seoFields(seo, translations.seo.get(seo.pageSlug))),
    })),
    entries: siteEntries.map((entry) => ({
      entityType: "entry" as const,
      entityId: entry.id,
      title: entryTitle(entry.titleField, entry.data) || "(Utan titel)",
      hint: entry.published ? undefined : "Inte publicerad",
      collectionKey: entry.key,
      collectionLabel: entry.label,
      progress: translationProgress(
        entryFields(
          visibleFields(entry.fields).map((f) => ({ ...f, label: f.label ?? f.key })),
          (entry.data ?? {}) as Record<string, unknown>,
          translations.entry.get(entry.id),
        ),
      ),
    })),
  };
}
