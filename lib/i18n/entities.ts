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
import { translator, tx, type T } from "../ui-lang";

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

const SHARED_IMAGE = tx("Bilden delas mellan språken. Byt den på standardspråket.", "The image is shared between languages. Change it in the default language.");
const SHARED_VALUE = tx("Värdet delas mellan språken. Ändra det på standardspråket.", "The value is shared between languages. Change it in the default language.");

/** Typerna som översättningsvyn och språkväljaren hanterar. */
export const VIEW_ENTITY_TYPES = ["page", "post", "services", "seo", "entry"] as const;
export type ViewEntityType = (typeof VIEW_ENTITY_TYPES)[number];

export function isViewEntityType(value: unknown): value is ViewEntityType {
  return typeof value === "string" && (VIEW_ENTITY_TYPES as readonly string[]).includes(value);
}

/** Läser en enhet ur live-tabellerna; null om den inte finns på sajten. */
export async function loadEntity(
  siteId: string,
  entityType: ViewEntityType,
  entityId: string,
  t: T = translator("sv"),
): Promise<LoadedEntity | null> {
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
      const pageBlocks = rows.map((row) => ({ ...row, label: row.label?.trim() || fieldLabel(t, row.key) }));
      return {
        entityType,
        entityId: page.id,
        title: page.title,
        description: page.description ?? undefined,
        fields: (translation) => pageFields(pageBlocks, translation as TranslationData["page"] | null, t),
        shared: pageBlocks
          .filter((block) => block.type === "image")
          .map((block) => ({ label: t(`${block.label} – bild`, `${block.label} – image`), value: block.value, reason: t(SHARED_IMAGE) })),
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
        description: post.published
          ? undefined
          : t("Inlägget är inte publicerat — översättningen syns när det publiceras.", "The post isn’t published — the translation appears once it’s published."),
        fields: (translation) => postFields(post, translation as TranslationData["post"] | null, t),
        shared: [
          { label: t("Webbadress", "URL"), value: `/${post.slug}`, reason: t("Webbadressen delas mellan språken.", "The URL is shared between languages.") },
          { label: t("Omslagsbild", "Cover image"), value: post.coverImage, reason: t(SHARED_IMAGE) },
          {
            label: t("Publicerad", "Published"),
            value: post.published
              ? post.publishedAt
                ? t(`Ja, ${post.publishedAt.toISOString().slice(0, 10)}`, `Yes, ${post.publishedAt.toISOString().slice(0, 10)}`)
                : t("Ja", "Yes")
              : t("Nej", "No"),
            reason: t("Publicering och datum gäller alla språk.", "Publishing and dates apply to all languages."),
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
        title: t("Tjänster & priser", "Services & prices"),
        description: t("Alla tjänster på sajten. Dolda tjänster syns inte publikt på något språk.", "All services on the site. Hidden services aren’t shown publicly in any language."),
        fields: (translation) => servicesFields(items, translation as TranslationData["services"] | null, t),
        shared: items.map((item, index) => ({
          label: t("Ordning och synlighet", "Order and visibility"),
          value: t(`Plats ${index + 1} · ${item.visible ? "synlig" : "dold"}`, `Position ${index + 1} · ${item.visible ? "visible" : "hidden"}`),
          reason: t("Ordning och synlighet delas mellan språken.", "Order and visibility are shared between languages."),
          group: item.title || t("Namnlös tjänst", "Untitled service"),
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
        description: t(
          "Sidtitel och beskrivning som visas i sökresultaten. Delningsbilden delas mellan språken.",
          "Page title and description shown in search results. The sharing image is shared between languages.",
        ),
        fields: (translation) => seoFields(seo, translation as TranslationData["seo"] | null, t),
        shared: [{ label: t("Delningsbild", "Sharing image"), value: seo.ogImage || null, reason: t(SHARED_IMAGE) }],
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
      if (row.hasSlug) {
        shared.push({ label: t("Webbadress", "URL"), value: row.slug ? `/${row.slug}` : null, reason: t("Webbadressen delas mellan språken.", "The URL is shared between languages.") });
      }
      for (const field of defs) {
        if (field.type === "text" || field.type === "richtext") continue;
        const raw = data[field.key];
        let value: string | null = null;
        if (field.type === "image") value = (raw as EntryImageValue | null)?.value ?? null;
        else if (field.type === "boolean") value = raw === true ? t("Ja", "Yes") : t("Nej", "No");
        else if (field.type === "select") value = field.options?.find((option) => option.value === raw)?.label ?? (typeof raw === "string" ? raw : null);
        else if (raw !== null && raw !== undefined && raw !== "") value = String(raw);
        shared.push({
          label: `${field.label} (${t(COLLECTION_FIELD_TYPE_LABELS[field.type])})`,
          value,
          reason:
            field.type === "image"
              ? t(SHARED_IMAGE)
              : field.type === "select"
                ? t(
                    "Valet delas mellan språken. Alternativens etiketter översätts inte i den här versionen.",
                    "The choice is shared between languages. Option labels aren’t translated in this version.",
                  )
                : t(SHARED_VALUE),
        });
      }
      if (row.sortable) {
        shared.push({
          label: t("Ordning", "Order"),
          value: t(`Plats ${row.sortOrder + 1}`, `Position ${row.sortOrder + 1}`),
          reason: t("Ordningen delas mellan språken.", "The order is shared between languages."),
        });
      }
      const title = entryTitle(row.titleField, row.data) || t("(Utan titel)", "(Untitled)");
      return {
        entityType,
        entityId: row.id,
        title,
        description: row.published
          ? undefined
          : t("Posten är inte publicerad — översättningen syns när den publiceras.", "The entry isn’t published — the translation appears once it’s published."),
        fields: (translation) => entryFields(defs, data, translation as TranslationData["entry"] | null, t),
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
export async function loadTranslationOverview(siteId: string, locale: string, t: T = translator("sv")): Promise<TranslationOverview> {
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
          t,
        ),
      ),
    })),
    posts: sitePosts.map((post) => ({
      entityType: "post" as const,
      entityId: post.id,
      title: post.title,
      hint: post.published ? undefined : t("Utkast", "Draft"),
      progress: translationProgress(postFields(post, translations.post.get(post.id), t)),
    })),
    services:
      siteServices.length > 0
        ? {
            entityType: "services",
            entityId: servicesEntityId(siteId),
            title: t("Tjänster & priser", "Services & prices"),
            hint:
              siteServices.length === 1
                ? t("1 tjänst", "1 service")
                : t(`${siteServices.length} tjänster`, `${siteServices.length} services`),
            progress: translationProgress(servicesFields(siteServices, translations.services.get(servicesEntityId(siteId)), t)),
          }
        : null,
    seo: siteSeo.map((seo) => ({
      entityType: "seo" as const,
      entityId: seo.pageSlug,
      title: seo.pageSlug,
      seoId: seo.id,
      progress: translationProgress(seoFields(seo, translations.seo.get(seo.pageSlug), t)),
    })),
    entries: siteEntries.map((entry) => ({
      entityType: "entry" as const,
      entityId: entry.id,
      title: entryTitle(entry.titleField, entry.data) || t("(Utan titel)", "(Untitled)"),
      hint: entry.published ? undefined : t("Inte publicerad", "Not published"),
      collectionKey: entry.key,
      collectionLabel: entry.label,
      progress: translationProgress(
        entryFields(
          visibleFields(entry.fields).map((f) => ({ ...f, label: f.label ?? f.key })),
          (entry.data ?? {}) as Record<string, unknown>,
          translations.entry.get(entry.id),
          t,
        ),
      ),
    })),
  };
}
