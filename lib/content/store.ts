/**
 * Utkast, publicering, versionshistorik och schemaläggning — databasdelen
 * (docs/RELEASE-1.0.md fas 1). Reglerna ligger i lib/content/model.ts.
 *
 * Inget här kontrollerar inloggning: anroparen (server actions, cron, API)
 * står för behörighet och billing-guard. Varje funktion tar däremot `siteId`
 * och läser enheten med `site_id = siteId` — en enhet på en annan sajt finns
 * helt enkelt inte (tenant-isolering).
 *
 * Atomicitet: neon-http saknar interaktiva transaktioner, så varje skrivning
 * byggs som en lista frågor och körs med `db.batch` (en transaktion i Neon)
 * eller, med pg-drivern, i `db.transaction` (runAtomic i lib/db/atomic.ts). Läsningar sker
 * före skrivningen; att ingen annan hunnit publicera emellan garanteras av det
 * unika indexet på (enhet, parent_revision_id) — en samtidig skrivning får
 * unique violation och hela batchen rullas tillbaka.
 */
import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, getTableColumns, gt, inArray, isNotNull, lte, ne, notInArray, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { isUniqueViolation, runAtomic, type AtomicQ } from "@/lib/db/atomic";
import {
  blocks,
  collections,
  contentDrafts,
  contentRevisions,
  contentTranslations,
  db,
  entries,
  pages,
  posts,
  publishRequests,
  seoMeta,
  services,
  sites,
  users,
} from "@/lib/db";
import { writeEntryContent } from "@/lib/collections/write";
import { entryTitle, validateEntryData } from "@/lib/collections/validate";
import type { CollectionField } from "@/lib/collections/types";
import { isDefaultLocale } from "@/lib/i18n/locale-key";
import { localeLabel } from "@/lib/i18n/locales";
import { emptyTranslation } from "@/lib/i18n/diff";
import { sanitizeTranslationData, type TranslationData } from "@/lib/i18n/shapes";
import { getTranslation } from "@/lib/i18n/store";
import { logActivity } from "@/lib/audit";
import { isSiteLocked } from "@/lib/billing/guard";
import { triggerSiteRevalidation, triggerSiteRevalidationInBackground } from "@/lib/revalidate";
import { ceilToMinute, schedulePublishWake } from "@/lib/qstash";
import { translator, type T, type T as Translate } from "@/lib/ui-lang";
import {
  DEFAULT_LOCALE_KEY,
  servicesEntityId,
  diffContentData,
  draftSavedLogDue,
  formatScheduleLong,
  hasPublishConflict,
  mergePageDraft,
  parseContentData,
  parseEntityData,
  planSave,
  postForPublish,
  revisionsToPrune,
  serializePage,
  serializePost,
  serializeSeo,
  serializeServices,
  validateScheduledAt,
  type EntityDataMap,
  type EntityType,
  type EntryDocumentData,
  type FieldChange,
  type PageData,
  type PostData,
  type RevisionKind,
  type SeoData,
  type ServicesData,
} from "@/lib/content/model";

// ---------------------------------------------------------------------------
// Typer
// ---------------------------------------------------------------------------

export type EntityRef<T extends EntityType = EntityType> = {
  siteId: string;
  type: T;
  entityId: string;
  locale?: string;
};

/** Den som gör ändringen. null = systemet (t.ex. schemalagd publicering utan känd användare). */
export type Actor = {
  userId: string;
  email: string;
  /** Den inloggades språk (fel och aktivitetsloggen). Utelämnat (cron, API) = svenska. */
  t?: T;
} | null;

export type LiveEntity<T extends EntityType = EntityType> = {
  data: EntityDataMap[T];
  /** Läsbart namn för aktivitetsloggen och historiken. */
  title: string;
  /** Inlägg och poster: syns enheten på sajten? (ett opublicerat kan publiceras utan utkast) */
  published?: boolean;
  /** Poster: samlingen (för validering vid publicering, slug och länkar). */
  collection?: { id: string; key: string; label: string; titleField: string; fields: CollectionField[] };
  /** Översättning av en sida: blockens typ per nyckel (saneringen vid publicering). */
  blockTypes?: Record<string, string>;
};

export type DraftRow<T extends EntityType = EntityType> = {
  id: string;
  siteId: string;
  type: T;
  entityId: string;
  locale: string;
  /** null = lagrad data gick inte att tolka. */
  data: EntityDataMap[T] | null;
  baseRevisionId: string | null;
  updatedAt: Date;
  updatedBy: string | null;
  scheduledAt: Date | null;
  scheduledBy: string | null;
  loggedAt: Date | null;
  /**
   * Versionsmarkör: `updated_at` exakt (epoch med mikrosekunder, som text).
   * Publiceringen tar bara utkastet om markören är oförändrad (claimDraft),
   * så en sparning som sker under publiceringen aldrig försvinner tyst.
   */
  version: string;
};

export type RevisionRow<T extends EntityType = EntityType> = {
  id: string;
  siteId: string;
  type: T;
  entityId: string;
  locale: string;
  data: EntityDataMap[T] | null;
  kind: RevisionKind;
  parentRevisionId: string | null;
  createdBy: string | null;
  createdByEmail: string | null;
  createdAt: Date;
};

export type StoreError = {
  ok: false;
  code: "not-found" | "no-draft" | "invalid" | "conflict" | "locked";
  error: string;
  changes?: FieldChange[];
  /** Poster: fält som måste fyllas i innan posten kan publiceras. */
  fieldErrors?: Record<string, string>;
};

const SV = translator("sv");
const tOf = (actor: Actor): T => actor?.t ?? SV;

const SYSTEM_USER_ID = "00000000-0000-0000-0000-000000000000";
const SYSTEM_EMAIL = "schemalagt@sitecms";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Lagrad språknyckel: '' = standardspråket (lib/i18n/locale-key.ts). */
const localeOf = (ref: EntityRef) => ref.locale ?? DEFAULT_LOCALE_KEY;
/**
 * En enhet på ett översättningsspråk: "live" är dess rad i
 * content_translations (järnregel 2 — live-tabellerna rörs aldrig), data har
 * översättningens form (lib/i18n/shapes.ts) i utkast, revision och publicerat.
 */
export const isTranslationRef = (ref: Pick<EntityRef, "locale">) => !isDefaultLocale(ref.locale);

function entityWhere(table: typeof contentDrafts | typeof contentRevisions, ref: EntityRef) {
  return and(
    eq(table.siteId, ref.siteId),
    eq(table.entityType, ref.type),
    eq(table.entityId, ref.entityId),
    eq(table.locale, localeOf(ref)),
  );
}

// ---------------------------------------------------------------------------
// Atomisk körning — delad modul lib/db/atomic.ts (neon-http: batch, pg: transaktion)
// ---------------------------------------------------------------------------

type Q = AtomicQ;

// ---------------------------------------------------------------------------
// Läsa live-läget
// ---------------------------------------------------------------------------

/**
 * Översättningens publicerade läge: raden i content_translations (eller en tom
 * översättning). null när enheten inte finns på standardspråket.
 */
async function loadTranslationLive<T extends EntityType>(ref: EntityRef<T>, t: Translate): Promise<LiveEntity<T> | null> {
  const base = await loadLive({ siteId: ref.siteId, type: ref.type, entityId: ref.entityId }, t);
  if (!base) return null;
  const locale = localeOf(ref);
  const translation = await getTranslation(ref.siteId, ref.type, ref.entityId, locale);
  let blockTypes: Record<string, string> | undefined;
  if (ref.type === "page") {
    const rows = await db
      .select({ key: blocks.key, type: blocks.type })
      .from(blocks)
      .where(and(eq(blocks.pageId, ref.entityId), eq(blocks.siteId, ref.siteId)));
    blockTypes = Object.fromEntries(rows.map((row) => [row.key, row.type]));
  }
  return {
    data: (translation ?? emptyTranslation(ref.type)) as unknown as EntityDataMap[T],
    title: `${base.title} (${t.lang === "en" ? localeLabel(locale, "en") : localeLabel(locale).toLowerCase()})`,
    collection: base.collection,
    blockTypes,
  };
}

/**
 * Enhetens publicerade läge, eller null om den inte finns på sajten. På ett
 * översättningsspråk (`ref.locale` ≠ '') är det översättningen.
 */
export async function loadLive<T extends EntityType>(ref: EntityRef<T>, t: Translate = SV): Promise<LiveEntity<T> | null> {
  if (isTranslationRef(ref)) return loadTranslationLive(ref, t);
  const { siteId, entityId } = ref;
  switch (ref.type) {
    case "page": {
      if (!UUID_PATTERN.test(entityId)) return null;
      const [page] = await db
        .select({ title: pages.title })
        .from(pages)
        .where(and(eq(pages.id, entityId), eq(pages.siteId, siteId)))
        .limit(1);
      if (!page) return null;
      const rows = await db
        .select({ key: blocks.key, value: blocks.value, alt: blocks.alt })
        .from(blocks)
        .where(and(eq(blocks.pageId, entityId), eq(blocks.siteId, siteId)))
        .orderBy(asc(blocks.sortOrder), asc(blocks.createdAt));
      return { data: serializePage(rows) as EntityDataMap[T], title: page.title };
    }
    case "post": {
      if (!UUID_PATTERN.test(entityId)) return null;
      const [row] = await db
        .select()
        .from(posts)
        .where(and(eq(posts.id, entityId), eq(posts.siteId, siteId)))
        .limit(1);
      if (!row) return null;
      return { data: serializePost(row) as EntityDataMap[T], title: row.title || t("(Utan titel)", "(Untitled)"), published: row.published };
    }
    case "services": {
      // entity_id = sajtens id; ett kvarlämnat "all" (före beslutet) finns inte.
      if (entityId !== servicesEntityId(siteId)) return null;
      const rows = await db
        .select()
        .from(services)
        .where(eq(services.siteId, siteId))
        .orderBy(asc(services.sortOrder), asc(services.createdAt));
      return { data: serializeServices(rows) as EntityDataMap[T], title: t("Tjänster & priser", "Services & prices") };
    }
    case "seo": {
      const [row] = await db
        .select()
        .from(seoMeta)
        .where(and(eq(seoMeta.siteId, siteId), eq(seoMeta.pageSlug, entityId)))
        .limit(1);
      if (!row) return null;
      return { data: serializeSeo(row) as EntityDataMap[T], title: t(`SEO för /${row.pageSlug}`, `SEO for /${row.pageSlug}`) };
    }
    case "entry": {
      if (!UUID_PATTERN.test(entityId)) return null;
      const [row] = await db
        .select({
          slug: entries.slug,
          data: entries.data,
          published: entries.published,
          collectionId: collections.id,
          key: collections.key,
          label: collections.label,
          titleField: collections.titleField,
          fields: collections.fields,
        })
        .from(entries)
        .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, siteId)))
        .where(and(eq(entries.id, entityId), eq(entries.siteId, siteId)))
        .limit(1);
      if (!row) return null;
      const data: EntryDocumentData = { slug: row.slug ?? null, data: JSON.parse(JSON.stringify(row.data ?? {})) };
      const title = entryTitle(row.titleField, row.data) || t("(Utan titel)", "(Untitled)");
      return {
        data: data as EntityDataMap[T],
        title: `${row.label}: ${title}`,
        published: row.published,
        collection: { id: row.collectionId, key: row.key, label: row.label, titleField: row.titleField, fields: row.fields },
      };
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Utkast och revisioner — läsning
// ---------------------------------------------------------------------------

/** Ny versionsmarkör för ett utkast som skrivs (databasens klocka, mikrosekunder). */
const draftTimestamp = () => sql`clock_timestamp()` as unknown as Date;

/** `updated_at` som exakt text (timestamptz har mikrosekunder; en JS Date bara millisekunder). */
const draftVersionSql = sql<string>`extract(epoch from ${contentDrafts.updatedAt})::text`;

function toDraftRow<T extends EntityType>(row: typeof contentDrafts.$inferSelect & { version: string }): DraftRow<T> {
  return {
    id: row.id,
    siteId: row.siteId,
    type: row.entityType as T,
    entityId: row.entityId,
    locale: row.locale,
    data: parseContentData(row.entityType as T, row.locale, row.data),
    baseRevisionId: row.baseRevisionId,
    updatedAt: row.updatedAt,
    updatedBy: row.updatedBy,
    scheduledAt: row.scheduledAt,
    scheduledBy: row.scheduledBy,
    loggedAt: row.loggedAt,
    version: String(row.version),
  };
}

export async function getDraft<T extends EntityType>(ref: EntityRef<T>): Promise<DraftRow<T> | null> {
  const [row] = await db
    .select({ ...getTableColumns(contentDrafts), version: draftVersionSql })
    .from(contentDrafts)
    .where(entityWhere(contentDrafts, ref))
    .limit(1);
  return row ? toDraftRow<T>(row) : null;
}

/** Sajtens alla utkast (utan data) — för märken i listor och översikten. */
export async function listDrafts(siteId: string): Promise<
  { type: EntityType; entityId: string; locale: string; updatedAt: Date; scheduledAt: Date | null }[]
> {
  const rows = await db
    .select({
      type: contentDrafts.entityType,
      entityId: contentDrafts.entityId,
      locale: contentDrafts.locale,
      updatedAt: contentDrafts.updatedAt,
      scheduledAt: contentDrafts.scheduledAt,
    })
    .from(contentDrafts)
    .where(eq(contentDrafts.siteId, siteId))
    .orderBy(desc(contentDrafts.updatedAt));
  return rows;
}

export async function latestRevisionId(ref: EntityRef): Promise<string | null> {
  const [row] = await db
    .select({ id: contentRevisions.id })
    .from(contentRevisions)
    .where(entityWhere(contentRevisions, ref))
    .orderBy(desc(contentRevisions.createdAt))
    .limit(1);
  return row?.id ?? null;
}

/**
 * Senaste revisionen = den som ingen annan revision har som föregångare.
 * created_at räcker i praktiken, men två revisioner inom samma millisekund
 * ska inte kunna förväxlas — kedjan avgör.
 */
async function latestRevisionStrict(ref: EntityRef): Promise<string | null> {
  const rows = await db
    .select({ id: contentRevisions.id, parent: contentRevisions.parentRevisionId })
    .from(contentRevisions)
    .where(entityWhere(contentRevisions, ref))
    .orderBy(desc(contentRevisions.createdAt))
    .limit(5);
  if (rows.length === 0) return null;
  const parents = new Set(rows.map((r) => r.parent).filter(Boolean));
  return rows.find((r) => !parents.has(r.id))?.id ?? rows[0].id;
}

export type RevisionSummary = {
  id: string;
  kind: RevisionKind;
  createdAt: Date;
  createdBy: string | null;
  createdByEmail: string | null;
};

export async function listRevisions(ref: EntityRef, limit = 100): Promise<RevisionSummary[]> {
  return db
    .select({
      id: contentRevisions.id,
      kind: contentRevisions.kind,
      createdAt: contentRevisions.createdAt,
      createdBy: contentRevisions.createdBy,
      createdByEmail: contentRevisions.createdByEmail,
    })
    .from(contentRevisions)
    .where(entityWhere(contentRevisions, ref))
    .orderBy(desc(contentRevisions.createdAt))
    .limit(limit);
}

/** En revision — bara om den hör till sajten. */
export async function getRevision(siteId: string, revisionId: string): Promise<RevisionRow | null> {
  if (!UUID_PATTERN.test(revisionId)) return null;
  const [row] = await db
    .select()
    .from(contentRevisions)
    .where(and(eq(contentRevisions.id, revisionId), eq(contentRevisions.siteId, siteId)))
    .limit(1);
  if (!row) return null;
  return {
    id: row.id,
    siteId: row.siteId,
    type: row.entityType,
    entityId: row.entityId,
    locale: row.locale,
    data: parseContentData(row.entityType, row.locale, row.data),
    kind: row.kind,
    parentRevisionId: row.parentRevisionId,
    createdBy: row.createdBy,
    createdByEmail: row.createdByEmail,
    createdAt: row.createdAt,
  };
}

export async function getDraftMode(siteId: string): Promise<boolean> {
  const [row] = await db.select({ draftMode: sites.draftMode }).from(sites).where(eq(sites.id, siteId)).limit(1);
  return row?.draftMode ?? false;
}

// ---------------------------------------------------------------------------
// Skrivfrågor
// ---------------------------------------------------------------------------

function revisionInsert(
  q: Q,
  ref: EntityRef,
  input: { id: string; data: unknown; kind: RevisionKind; parent: string | null; actor: Actor },
): BatchItem<"pg"> {
  return q.insert(contentRevisions).values({
    id: input.id,
    siteId: ref.siteId,
    entityType: ref.type,
    entityId: ref.entityId,
    locale: localeOf(ref),
    data: input.data,
    kind: input.kind,
    parentRevisionId: input.parent,
    createdBy: input.actor?.userId ?? null,
    createdByEmail: input.actor?.email ?? null,
  });
}

/** Tar bort enhetens "Begär publicering"-markering (fas 4) på samma språk. */
function publishRequestDelete(q: Q, ref: EntityRef): BatchItem<"pg"> {
  return q
    .delete(publishRequests)
    .where(
      and(
        eq(publishRequests.siteId, ref.siteId),
        eq(publishRequests.entityType, ref.type),
        eq(publishRequests.entityId, ref.entityId),
        eq(publishRequests.locale, localeOf(ref)),
      ),
    );
}

/**
 * Frågorna som skriver `next` till live-tabellerna (bara det som skiljer mot
 * `live`). `publish` gäller poster: Publicera sätter även published/published_at.
 */
function applyQueries<T extends EntityType>(
  q: Q,
  ref: EntityRef<T>,
  live: EntityDataMap[T],
  next: EntityDataMap[T],
  options: { publish?: boolean; actorId?: string | null; blockTypes?: Record<string, string> } = {},
): BatchItem<"pg">[] {
  const now = new Date();
  const { siteId, entityId } = ref;
  const out: BatchItem<"pg">[] = [];
  if (isTranslationRef(ref)) {
    // Översättning: en rad i content_translations (aldrig live-tabellerna).
    const clean = sanitizeTranslationData(ref.type, next, { blockTypes: options.blockTypes }) as Record<string, unknown>;
    out.push(
      q
        .insert(contentTranslations)
        .values({ siteId, entityType: ref.type, entityId, locale: localeOf(ref), data: clean, updatedBy: options.actorId ?? null, updatedAt: now })
        .onConflictDoUpdate({
          target: [contentTranslations.siteId, contentTranslations.entityType, contentTranslations.entityId, contentTranslations.locale],
          set: { data: clean, updatedBy: options.actorId ?? null, updatedAt: now },
        }),
    );
    return out;
  }
  switch (ref.type) {
    case "page": {
      const l = live as PageData;
      const n = next as PageData;
      for (const [key, block] of Object.entries(n.blocks)) {
        const current = l.blocks[key];
        if (!current) continue;
        if ((current.value ?? null) === (block.value ?? null) && (current.alt ?? null) === (block.alt ?? null)) continue;
        out.push(
          q
            .update(blocks)
            .set({ value: block.value, alt: block.alt, updatedAt: now })
            .where(and(eq(blocks.pageId, entityId), eq(blocks.siteId, siteId), eq(blocks.key, key))),
        );
      }
      return out;
    }
    case "post": {
      const n = next as PostData;
      out.push(
        q
          .update(posts)
          .set({
            title: n.title,
            slug: n.slug,
            excerpt: n.excerpt,
            body: n.body,
            coverImage: n.coverImage,
            coverImageAlt: n.coverImageAlt,
            published: n.published,
            publishedAt: n.publishedAt ? new Date(n.publishedAt) : null,
            updatedAt: now,
          })
          .where(and(eq(posts.id, entityId), eq(posts.siteId, siteId))),
      );
      return out;
    }
    case "services": {
      const l = live as ServicesData;
      const n = next as ServicesData;
      const liveById = new Map(l.items.map((item, index) => [item.id, { item, index }]));
      const keepIds = n.items.map((item) => item.id);
      const removed = l.items.filter((item) => !keepIds.includes(item.id)).map((item) => item.id);
      if (removed.length > 0) {
        out.push(q.delete(services).where(and(eq(services.siteId, siteId), inArray(services.id, removed))));
      }
      // Ändras ordningen (eller kommer en ny tjänst till) skrivs sort_order = index
      // på alla rader, så att äldre luckor i sort_order aldrig kan blanda ordningen.
      const kept = l.items.filter((item) => keepIds.includes(item.id)).map((item) => item.id);
      const reorder = n.items.some((item) => !liveById.has(item.id)) || kept.join(",") !== keepIds.filter((id) => liveById.has(id)).join(",");
      n.items.forEach((item, index) => {
        const current = liveById.get(item.id);
        if (!current) {
          out.push(
            q.insert(services).values({
              id: item.id,
              siteId,
              title: item.title,
              description: item.description,
              price: item.price,
              visible: item.visible,
              sortOrder: index,
            }),
          );
          return;
        }
        const c = current.item;
        if (
          !reorder &&
          current.index === index &&
          c.title === item.title &&
          (c.description ?? null) === (item.description ?? null) &&
          (c.price ?? null) === (item.price ?? null) &&
          c.visible === item.visible
        ) {
          return;
        }
        out.push(
          q
            .update(services)
            .set({ title: item.title, description: item.description, price: item.price, visible: item.visible, sortOrder: index, updatedAt: now })
            .where(and(eq(services.id, item.id), eq(services.siteId, siteId))),
        );
      });
      return out;
    }
    case "seo": {
      const n = next as SeoData;
      out.push(
        q
          .update(seoMeta)
          .set({ title: n.title, description: n.description, ogImage: n.ogImage, updatedAt: now })
          .where(and(eq(seoMeta.siteId, siteId), eq(seoMeta.pageSlug, entityId))),
      );
      return out;
    }
    case "entry": {
      out.push(
        writeEntryContent(q, {
          siteId,
          entryId: entityId,
          document: next as EntryDocumentData,
          actorId: options.actorId ?? null,
          now,
          publish: options.publish,
        }),
      );
      return out;
    }
    default:
      return out;
  }
}

/**
 * Första gången en enhet ändras efter fas 1 finns ingen historik. Då sparas
 * först dess nuvarande läge som revision `import`, så att "läget innan"
 * alltid går att återställa. En samtidig skrivning som hinner först är
 * ofarlig (unique violation ignoreras).
 */
export async function ensureBaseline(ref: EntityRef, live: LiveEntity): Promise<string | null> {
  const existing = await latestRevisionStrict(ref);
  if (existing) return existing;
  const id = randomUUID();
  try {
    await revisionInsert(db, ref, { id, data: live.data, kind: "import", parent: null, actor: null });
    return id;
  } catch (err) {
    if (!isUniqueViolation(err)) throw err;
    return latestRevisionStrict(ref);
  }
}

/** Fri slug för ett inlägg (`-2`, `-3` …), utan att räkna inlägget självt. */
async function freePostSlug(siteId: string, base: string, postId: string): Promise<string> {
  let candidate = base;
  for (let attempt = 2; ; attempt += 1) {
    const [conflict] = await db
      .select({ id: posts.id })
      .from(posts)
      .where(and(eq(posts.siteId, siteId), eq(posts.slug, candidate), ne(posts.id, postId)))
      .limit(1);
    if (!conflict) return candidate;
    candidate = `${base}-${attempt}`;
  }
}

/** Fri slug för en post i samlingen (`-2`, `-3` …), utan att räkna posten själv. */
async function freeEntrySlug(siteId: string, collectionId: string, base: string | null, entryId: string): Promise<string | null> {
  if (!base) return base;
  let candidate = base;
  for (let attempt = 2; attempt < 1000; attempt += 1) {
    const [conflict] = await db
      .select({ id: entries.id })
      .from(entries)
      .where(and(eq(entries.siteId, siteId), eq(entries.collectionId, collectionId), eq(entries.slug, candidate), ne(entries.id, entryId)))
      .limit(1);
    if (!conflict) return candidate;
    candidate = `${base}-${attempt}`;
  }
  return `${base}-${randomUUID().slice(0, 6)}`;
}

/** Slug som inte krockar med något annat inlägg / någon annan post i samlingen. */
async function withFreeSlug<T extends EntityType>(ref: EntityRef<T>, live: LiveEntity<T>, next: EntityDataMap[T]): Promise<EntityDataMap[T]> {
  if (isTranslationRef(ref)) return next; // slug delas mellan språken
  if (ref.type === "post") {
    const post = next as PostData;
    return { ...post, slug: await freePostSlug(ref.siteId, post.slug, ref.entityId) } as EntityDataMap[T];
  }
  if (ref.type === "entry" && live.collection) {
    const doc = next as EntryDocumentData;
    return { ...doc, slug: await freeEntrySlug(ref.siteId, live.collection.id, doc.slug, ref.entityId) } as EntityDataMap[T];
  }
  return next;
}

/** Utkastet som en publicering tar: id + versionsmarkören som lästes (+ förfallotid för schemalagd). */
type DraftClaim = { draftId: string; version: string; dueAt?: Date };

/**
 * Första satsen i en publicering: tar bort utkastraden och kastar (22012,
 * division med noll) om den redan är borta ELLER har ändrats sedan den lästes
 * (versionsmarkören `updated_at`), så att resten av transaktionen rullas
 * tillbaka. En schemalagd publicering kräver dessutom att utkastet fortfarande
 * är schemalagt och förfallet. Fungerar likadant i neon-http-batchen och i
 * pg-transaktionen (runAtomic): radlåset från DELETE gör att en samtidig
 * publicering eller sparning hinner klart först, och READ COMMITTED läser om
 * raden efter låset och prövar villkoren mot den nya versionen.
 */
function claimDraft(q: Q, ref: EntityRef, claim: DraftClaim): BatchItem<"pg"> {
  const due = claim.dueAt
    ? sql` and ${contentDrafts.scheduledAt} is not null and ${contentDrafts.scheduledAt} <= ${claim.dueAt.toISOString()}::timestamptz`
    : sql``;
  return q.execute(
    sql`with claimed as (delete from ${contentDrafts} where ${contentDrafts.id} = ${claim.draftId} and ${contentDrafts.siteId} = ${ref.siteId} and extract(epoch from ${contentDrafts.updatedAt}) = ${claim.version}::numeric${due} returning 1) select 1 / (select count(*)::int from claimed) as claimed`,
  ) as unknown as BatchItem<"pg">;
}

/**
 * Första satsen när ett opublicerat inlägg/en opublicerad post publiceras utan
 * utkast: låser raden och kastar (22012) om den redan är publicerad, så att
 * bara EN av två samtidiga publiceringar vinner och bara en revision skrivs.
 * Radlåset gör att den andra väntar och sedan prövar `published = false` mot
 * den nya versionen (READ COMMITTED).
 */
function claimUnpublished(q: Q, ref: EntityRef): BatchItem<"pg"> {
  const table = ref.type === "post" ? posts : entries;
  return q.execute(
    sql`with claimed as (update ${table} set ${sql.identifier("updated_at")} = now() where ${table.id} = ${ref.entityId} and ${table.siteId} = ${ref.siteId} and ${table.published} = false returning 1) select 1 / (select count(*)::int from claimed) as claimed`,
  ) as unknown as BatchItem<"pg">;
}

/** Postgres division_by_zero (22012), även när drivrutinen lindat in felet i `cause`. */
function isDivisionByZero(err: unknown): boolean {
  let current: unknown = err;
  for (let depth = 0; current && depth < 4; depth += 1) {
    if ((current as { code?: unknown }).code === "22012") return true;
    current = (current as { cause?: unknown }).cause;
  }
  return false;
}

/**
 * Skriver `next` live + en revision, atomiskt. Byggs på senaste revisionen;
 * om någon annan hann skriva emellan (unique violation på föregångaren)
 * försöker vi en gång till mot det nya läget när `retry` är satt.
 */
async function writeLive<T extends EntityType>(
  ref: EntityRef<T>,
  input: {
    live: LiveEntity<T>;
    next: EntityDataMap[T];
    kind: RevisionKind;
    actor: Actor;
    /** Publicering av ett utkast: raden tas (villkorat på versionen) först i transaktionen. */
    claim?: DraftClaim;
    /** Publicering utan utkast av ett opublicerat inlägg/en opublicerad post: villkorat på published = false. */
    claimUnpublished?: boolean;
    retry: boolean;
    /** Poster: sätt published/published_at i samma transaktion. */
    publish?: boolean;
  },
): Promise<
  { ok: true; revisionId: string; previousRevisionId: string | null } | { ok: false; conflict: true } | { ok: false; claimLost: true }
> {
  let live = input.live;
  for (let attempt = 0; attempt < (input.retry ? 2 : 1); attempt += 1) {
    const parent = await ensureBaseline(ref, live);
    const revisionId = randomUUID();
    try {
      await runAtomic((q) => [
        // Utkastet tas bort FÖRST i transaktionen och satsen fäller hela batchen
        // om raden redan är borta. En samtidig publicering av samma utkast väntar
        // på radlåset och får sedan 0 rader → division med noll → rollback, så
        // samma utkast kan aldrig publiceras två gånger — inte heller när den
        // andra läste senaste revisionen efter att den första skrivit.
        ...(input.claim ? [claimDraft(q, ref, input.claim)] : []),
        ...(input.claimUnpublished ? [claimUnpublished(q, ref)] : []),
        ...applyQueries(q, ref, live.data, input.next, {
          publish: input.publish,
          actorId: input.actor?.userId ?? null,
          blockTypes: live.blockTypes,
        }),
        revisionInsert(q, ref, { id: revisionId, data: input.next, kind: input.kind, parent, actor: input.actor }),
        // "Begär publicering" (fas 4) är besvarad när utkastet publiceras.
        ...(input.claim ? [publishRequestDelete(q, ref)] : []),
      ]);
      return { ok: true, revisionId, previousRevisionId: parent };
    } catch (err) {
      // Utkastet är borta (publicerat av någon annan) eller ändrat sedan det lästes.
      if ((input.claim || input.claimUnpublished) && isDivisionByZero(err)) return { ok: false, claimLost: true };
      if (!isUniqueViolation(err)) throw err;
      const fresh = await loadLive(ref, tOf(input.actor));
      if (!fresh) return { ok: false, conflict: true };
      live = fresh;
    }
  }
  return { ok: false, conflict: true };
}

// ---------------------------------------------------------------------------
// Spara
// ---------------------------------------------------------------------------

export type SaveResult =
  /** previousRevisionId = läget före sparningen (för Ångra via revisioner). */
  | { ok: true; mode: "direct"; revisionId: string; previousRevisionId: string | null }
  | {
      ok: true;
      mode: "draft";
      draft: { updatedAt: Date; scheduledAt: Date | null } | null;
      /** Additivt: en schemaläggning togs bort eftersom den som sparade saknar publiceringsrätt. */
      scheduleCleared?: boolean;
    }
  | StoreError;

/**
 * Spara-knappen. `next` = enhetens fullständiga nya läge (anroparen lägger
 * ändringarna över utkastet eller live, se model.ts). draft_mode avgör om det
 * går live (+ revision `direct`) eller bara till utkastet. `baseRevisionId`
 * = revisionen som redigeraren laddades mot; den blir utkastets bas när ett
 * nytt utkast skapas.
 *
 * `canPublish` = den som sparar har publiceringsrätt (lib/permissions/guard.ts
 * `hasPublishRight`). Utan den nollas en schemaläggning i SAMMA sats som
 * utkastet skrivs — annars skulle cron/lat publicering senare publicera text
 * som ingen med publiceringsrätt granskat. Den som har publiceringsrätt
 * behåller schemaläggningen. Utan publiceringsrätt skrivs ALDRIG live, oavsett
 * `draftMode`: guarden och anroparen läser utkastläget var för sig, och slås
 * utkastläget av mellan guarden och sparningen blir det ett utkast i stället
 * för en direkt publicering (granskningen, fynd 13b).
 */
export async function saveEntity<T extends EntityType>(
  ref: EntityRef<T>,
  next: EntityDataMap[T],
  options: { draftMode: boolean; actor: Actor; canPublish: boolean; baseRevisionId?: string | null; live?: LiveEntity<T> | null },
): Promise<SaveResult> {
  const t = tOf(options.actor);
  const live = options.live ?? (await loadLive(ref, t));
  if (!live) return { ok: false, code: "not-found", error: t("Innehållet finns inte längre. Ladda om sidan.", "The content no longer exists. Reload the page.") };
  const draft = await getDraft(ref);
  // Utan publiceringsrätt överlever ingen schemaläggning sparningen.
  const clearSchedule = !options.canPublish;
  const wasScheduled = Boolean(draft?.scheduledAt);

  const plan = planSave({
    type: ref.type,
    draftMode: options.draftMode || !options.canPublish,
    live: live.data,
    next,
    draftScheduled: wasScheduled && !clearSchedule,
    locale: localeOf(ref),
  });

  if (plan.action === "direct") {
    const toWrite = await withFreeSlug(ref, live, next);
    const result = await writeLive(ref, { live, next: toWrite, kind: "direct", actor: options.actor, retry: true });
    if (!result.ok) return { ok: false, code: "conflict", error: t("Någon annan sparade samtidigt. Ladda om sidan och försök igen.", "Someone else saved at the same time. Reload the page and try again.") };
    return { ok: true, mode: "direct", revisionId: result.revisionId, previousRevisionId: result.previousRevisionId };
  }

  if (plan.action === "remove-draft") {
    if (draft) {
      await db.delete(contentDrafts).where(and(eq(contentDrafts.id, draft.id), eq(contentDrafts.siteId, ref.siteId)));
      if (wasScheduled) await logScheduleCleared(ref, live.title, options.actor);
    }
    return { ok: true, mode: "draft", draft: null, ...(wasScheduled ? { scheduleCleared: true } : {}) };
  }

  const now = new Date();
  let base = draft?.baseRevisionId ?? null;
  if (!draft) {
    const latest = await ensureBaseline(ref, live);
    const requested = options.baseRevisionId && UUID_PATTERN.test(options.baseRevisionId) ? options.baseRevisionId : null;
    base = requested ?? latest;
  }
  const logDue = draftSavedLogDue(draft?.loggedAt ?? null, now);

  const [row] = await db
    .insert(contentDrafts)
    .values({
      siteId: ref.siteId,
      entityType: ref.type,
      entityId: ref.entityId,
      locale: localeOf(ref),
      data: plan.data,
      baseRevisionId: base,
      updatedBy: options.actor?.userId ?? null,
      // clock_timestamp(): mikrosekunder — versionsmarkören som publiceringen villkoras på.
      updatedAt: draftTimestamp(),
      loggedAt: logDue ? now : null,
    })
    .onConflictDoUpdate({
      target: [contentDrafts.siteId, contentDrafts.entityType, contentDrafts.entityId, contentDrafts.locale],
      set: {
        data: plan.data,
        updatedBy: options.actor?.userId ?? null,
        updatedAt: draftTimestamp(),
        ...(logDue ? { loggedAt: now } : {}),
        // Samma sats som texten skrivs: ingen schemalagd publicering av ogranskad text.
        ...(clearSchedule ? { scheduledAt: null, scheduledBy: null } : {}),
      },
    })
    .returning({ updatedAt: contentDrafts.updatedAt, scheduledAt: contentDrafts.scheduledAt });

  const scheduleCleared = clearSchedule && wasScheduled;
  if (scheduleCleared) await logScheduleCleared(ref, live.title, options.actor);

  if (logDue && options.actor) {
    await logActivity({
      userId: options.actor.userId,
      userEmail: options.actor.email,
      siteId: ref.siteId,
      action: "content.draft_saved",
      detail: t(`Sparade ett utkast: ${live.title}`, `Saved a draft: ${live.title}`),
    });
  }

  return {
    ok: true,
    mode: "draft",
    draft: row ?? { updatedAt: now, scheduledAt: null },
    ...(scheduleCleared ? { scheduleCleared: true } : {}),
  };
}

/**
 * Aktivitetsrad när en sparning utan publiceringsrätt tog bort en
 * schemaläggning. Bygger på utkastet som lästes före sparningen (själva
 * nollningen sker atomiskt i spar-satsen; loggraden är information).
 */
async function logScheduleCleared(ref: EntityRef, title: string, actor: Actor): Promise<void> {
  const t = tOf(actor);
  await logActivity({
    userId: actor?.userId ?? SYSTEM_USER_ID,
    userEmail: actor?.email ?? SYSTEM_EMAIL,
    siteId: ref.siteId,
    action: "content.schedule_canceled",
    detail: t(
      `Schemaläggningen togs bort: ${title} ändrades av någon utan publiceringsrätt och behöver publiceras på nytt`,
      `Schedule removed: ${title} was changed by someone without publishing rights and needs to be published again`,
    ),
  });
}

/**
 * Skriver en revision `direct` för enhetens nuvarande live-läge — för
 * ändringar som går förbi saveEntity (nytt inlägg, ny SEO-post, Ångra i
 * aktivitetsloggen). Inte atomisk med själva ändringen; ett fel loggas men
 * stoppar aldrig anroparen.
 */
export async function recordRevision(ref: EntityRef, kind: RevisionKind, actor: Actor): Promise<string | null> {
  try {
    const live = await loadLive(ref, tOf(actor));
    if (!live) return null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const parent = await latestRevisionStrict(ref);
      const id = randomUUID();
      try {
        await revisionInsert(db, ref, { id, data: live.data, kind, parent, actor });
        return id;
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
      }
    }
  } catch (err) {
    console.error(`recordRevision: ${ref.type} ${ref.entityId}`, err);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Publicera, förkasta
// ---------------------------------------------------------------------------

export type PublishResult = { ok: true; revisionId: string; title: string } | StoreError;

/** Ett opublicerat inlägg eller en opublicerad post kan publiceras/schemaläggas som den är. */
function publishableWithoutDraft(ref: EntityRef, live: LiveEntity): boolean {
  return (ref.type === "post" || ref.type === "entry") && live.published === false;
}

function mergeForPublish<T extends EntityType>(
  type: T,
  live: EntityDataMap[T],
  draft: EntityDataMap[T],
  now: Date,
  translation = false,
): EntityDataMap[T] {
  // En översättning publiceras som den är (saneras mot sidans block i applyQueries).
  if (translation) return draft;
  if (type === "page") return mergePageDraft(live as PageData, draft as PageData) as EntityDataMap[T];
  if (type === "post") return postForPublish(draft as PostData, live as PostData, now) as EntityDataMap[T];
  return draft;
}

/**
 * Publicerar utkastet: applicera på live-tabellerna → revision → radera
 * utkastet, i EN transaktion. Kontrollerar base_revision_id mot senaste
 * revisionen (konflikt om någon annan publicerat emellan) om inte `force`.
 * Ett opublicerat inlägg utan utkast kan också publiceras (publiceras som det är).
 *
 * Ändras utkastet medan publiceringen pågår (någon sparar) tas det inte —
 * claimDraft villkoras på versionen som lästes. Då läses utkastet om och
 * publiceringen görs en gång till mot den nya versionen när `retryOnChange`
 * är satt (schemalagd publicering, "Publicera alla"); annars blir det en
 * konflikt. Ingen sparning försvinner tyst och en äldre version går aldrig
 * live över en nyare.
 */
export async function publishDraft<T extends EntityType>(
  ref: EntityRef<T>,
  options: {
    actor: Actor;
    force?: boolean;
    kind?: "publish" | "scheduled";
    skipRevalidate?: boolean;
    now?: Date;
    /** Försök en gång till om utkastet ändrades under publiceringen. Standard: på för `kind: "scheduled"`. */
    retryOnChange?: boolean;
  },
): Promise<PublishResult> {
  const kind = options.kind ?? "publish";
  const retryOnChange = options.retryOnChange ?? kind === "scheduled";
  const first = await publishDraftOnce(ref, options);
  if (first !== "changed") return first;
  if (retryOnChange) {
    const second = await publishDraftOnce(ref, options);
    if (second !== "changed") return second;
  }
  const t = tOf(options.actor);
  return {
    ok: false,
    code: "conflict",
    error: t("Utkastet ändrades medan det publicerades. Ladda om sidan och försök igen.", "The draft changed while it was being published. Reload the page and try again."),
  };
}

async function publishDraftOnce<T extends EntityType>(
  ref: EntityRef<T>,
  options: { actor: Actor; force?: boolean; kind?: "publish" | "scheduled"; skipRevalidate?: boolean; now?: Date },
): Promise<PublishResult | "changed"> {
  const now = options.now ?? new Date();
  // Schemalagd publicering sker utan inloggad användare: svenska.
  const t = options.kind === "scheduled" ? SV : tOf(options.actor);
  const live = await loadLive(ref, t);
  const draft = await getDraft(ref);
  const kind = options.kind ?? "publish";
  if (kind === "scheduled" && (!draft?.scheduledAt || draft.scheduledAt.getTime() > now.getTime())) {
    // Schemaläggningen togs bort (t.ex. av en sparning utan publiceringsrätt) eller flyttades.
    return { ok: false, code: "no-draft", error: t("Utkastet är inte schemalagt längre.", "The draft is no longer scheduled.") };
  }
  if (!live) {
    // Enheten har tagits bort — ett kvarlämnat utkast kan aldrig publiceras.
    if (draft) await db.delete(contentDrafts).where(and(eq(contentDrafts.id, draft.id), eq(contentDrafts.siteId, ref.siteId)));
    return { ok: false, code: "not-found", error: t("Innehållet finns inte längre.", "The content no longer exists.") };
  }

  let draftData: EntityDataMap[T];
  if (draft) {
    if (!draft.data) return { ok: false, code: "invalid", error: t("Utkastet går inte att läsa. Förkasta det och försök igen.", "The draft can't be read. Discard it and try again.") };
    draftData = draft.data;
  } else if (publishableWithoutDraft(ref, live)) {
    draftData = live.data;
  } else {
    return { ok: false, code: "no-draft", error: t("Det finns inget utkast att publicera.", "There is no draft to publish.") };
  }

  const next = await withFreeSlug(ref, live, mergeForPublish(ref.type, live.data, draftData, now, isTranslationRef(ref)));

  // Poster: obligatoriska fält måste vara ifyllda innan posten syns publikt
  // (fält kan ha blivit obligatoriska i configen efter att utkastet sparades).
  if (ref.type === "entry" && live.collection && !isTranslationRef(ref)) {
    const check = validateEntryData(live.collection.fields, { ...(next as EntryDocumentData).data }, t);
    if (!check.ok) {
      return {
        ok: false,
        code: "invalid",
        error: t("Posten kan inte publiceras förrän de markerade fälten är ifyllda.", "The entry can't be published until the highlighted fields are filled in."),
        fieldErrors: check.fieldErrors,
      };
    }
  }

  if (draft && !options.force) {
    const latest = await latestRevisionStrict(ref);
    if (hasPublishConflict({ baseRevisionId: draft.baseRevisionId, latestRevisionId: latest })) {
      return {
        ok: false,
        code: "conflict",
        error: t("Någon annan har publicerat ändringar sedan du började på utkastet.", "Someone else has published changes since you started the draft."),
        changes: diffContentData(ref.type, localeOf(ref), live.data, next, t),
      };
    }
  }

  const result = await writeLive(ref, {
    live,
    next,
    kind,
    actor: options.actor,
    claim: draft ? { draftId: draft.id, version: draft.version, ...(kind === "scheduled" ? { dueAt: now } : {}) } : undefined,
    // Utan utkast publiceras ett opublicerat inlägg/en opublicerad post som det är — bara en gång.
    claimUnpublished: !draft,
    retry: false,
    publish: ref.type === "entry" && !isTranslationRef(ref),
  });
  if (!result.ok && "claimLost" in result) {
    // Antingen hann en samtidig publicering (cron + lat, två flikar) före med samma
    // utkast, eller så sparade någon i utkastet medan vi publicerade.
    if (!draft) return { ok: false, code: "no-draft", error: t("Det har redan publicerats.", "It has already been published.") };
    const current = await getDraft(ref);
    if (!current || current.id !== draft.id) return { ok: false, code: "no-draft", error: t("Utkastet har redan publicerats.", "The draft has already been published.") };
    return "changed";
  }
  if (!result.ok) {
    return {
      ok: false,
      code: "conflict",
      error: t("Någon annan publicerade samtidigt. Ladda om sidan och försök igen.", "Someone else published at the same time. Reload the page and try again."),
      changes: diffContentData(ref.type, localeOf(ref), (await loadLive(ref, t))?.data ?? null, next, t),
    };
  }

  await logActivity({
    userId: options.actor?.userId ?? SYSTEM_USER_ID,
    userEmail: options.actor?.email ?? SYSTEM_EMAIL,
    siteId: ref.siteId,
    action: "content.published",
    detail: kind === "scheduled" ? t(`Publicerade enligt schema: ${live.title}`, `Published on schedule: ${live.title}`) : t(`Publicerade: ${live.title}`, `Published: ${live.title}`),
  });

  if (!options.skipRevalidate) await triggerSiteRevalidation(ref.siteId);
  return { ok: true, revisionId: result.revisionId, title: live.title };
}

export async function discardDraft(ref: EntityRef, actor: Actor): Promise<{ ok: true; discarded: boolean }> {
  const draft = await getDraft(ref);
  if (!draft) return { ok: true, discarded: false };
  await runAtomic((q) => [
    q.delete(contentDrafts).where(and(eq(contentDrafts.id, draft.id), eq(contentDrafts.siteId, ref.siteId))),
    // Ett förkastat utkast väntar inte längre på publicering (fas 4).
    publishRequestDelete(q, ref),
  ]);
  if (actor) {
    const t = tOf(actor);
    const live = await loadLive(ref, t);
    await logActivity({
      userId: actor.userId,
      userEmail: actor.email,
      siteId: ref.siteId,
      action: "content.draft_discarded",
      detail: t(`Förkastade utkastet: ${live?.title ?? ref.entityId}`, `Discarded the draft: ${live?.title ?? ref.entityId}`),
    });
  }
  return { ok: true, discarded: true };
}

/**
 * Städar efter en enhet som raderats (sida, inlägg, SEO-rad, post): utkast på
 * ALLA språk, publicerade översättningar och "Begär publicering"-markeringar.
 * Revisionerna ligger kvar (historiken). Ingen loggning; kastar aldrig.
 */
export async function deleteEntityContent(ref: Pick<EntityRef, "siteId" | "type" | "entityId">): Promise<void> {
  try {
    await runAtomic((q) => [
      q.delete(contentDrafts).where(and(eq(contentDrafts.siteId, ref.siteId), eq(contentDrafts.entityType, ref.type), eq(contentDrafts.entityId, ref.entityId))),
      q
        .delete(contentTranslations)
        .where(and(eq(contentTranslations.siteId, ref.siteId), eq(contentTranslations.entityType, ref.type), eq(contentTranslations.entityId, ref.entityId))),
      q.delete(publishRequests).where(and(eq(publishRequests.siteId, ref.siteId), eq(publishRequests.entityType, ref.type), eq(publishRequests.entityId, ref.entityId))),
    ]);
  } catch (err) {
    console.error(`deleteEntityContent misslyckades: ${ref.type} ${ref.entityId}`, err);
  }
}

// ---------------------------------------------------------------------------
// Schemaläggning
// ---------------------------------------------------------------------------

export async function scheduleDraft(
  ref: EntityRef,
  at: Date,
  options: { actor: Actor; now?: Date },
): Promise<{ ok: true; scheduledAt: Date } | StoreError> {
  const now = options.now ?? new Date();
  const t = tOf(options.actor);
  const problem = validateScheduledAt(at, now, t);
  if (problem) return { ok: false, code: "invalid", error: problem };

  const live = await loadLive(ref, t);
  if (!live) return { ok: false, code: "not-found", error: t("Innehållet finns inte längre.", "The content no longer exists.") };
  let draft = await getDraft(ref);

  if (!draft) {
    // Ett opublicerat inlägg kan schemaläggas som det är: utkastet blir en kopia av live.
    if (publishableWithoutDraft(ref, live)) {
      const base = await ensureBaseline(ref, live);
      await db
        .insert(contentDrafts)
        .values({
          siteId: ref.siteId,
          entityType: ref.type,
          entityId: ref.entityId,
          locale: localeOf(ref),
          data: live.data,
          baseRevisionId: base,
          updatedBy: options.actor?.userId ?? null,
        })
        .onConflictDoNothing();
      draft = await getDraft(ref);
    }
    if (!draft) return { ok: false, code: "no-draft", error: t("Det finns inget utkast att schemalägga. Spara en ändring först.", "There is no draft to schedule. Save a change first.") };
  }

  await db
    .update(contentDrafts)
    .set({ scheduledAt: at, scheduledBy: options.actor?.userId ?? null })
    .where(and(eq(contentDrafts.id, draft.id), eq(contentDrafts.siteId, ref.siteId)));

  // Beställ en väckning av /api/cron/publish vid `at` (QStash). Den enda platsen där
  // scheduled_at sätts till ett datum — alla enhetstyper och språk går hit. Väntas in så
  // att anropet inte klipps när funktionen avslutas; kastar aldrig ("failed" loggas), och
  // utan QStash-nycklar eller längre fram än 7 dagar tar lat publicering + dagliga cronen över.
  await schedulePublishWake(at, { now });

  if (options.actor) {
    await logActivity({
      userId: options.actor.userId,
      userEmail: options.actor.email,
      siteId: ref.siteId,
      action: "content.scheduled",
      detail: t(`Schemalade publicering av ${live.title} till ${formatScheduleLong(at, t)}`, `Scheduled publication of ${live.title} for ${formatScheduleLong(at, t)}`),
    });
  }
  return { ok: true, scheduledAt: at };
}

export async function cancelSchedule(ref: EntityRef, actor: Actor): Promise<{ ok: true; canceled: boolean }> {
  const draft = await getDraft(ref);
  if (!draft?.scheduledAt) return { ok: true, canceled: false };
  await db
    .update(contentDrafts)
    .set({ scheduledAt: null, scheduledBy: null })
    .where(and(eq(contentDrafts.id, draft.id), eq(contentDrafts.siteId, ref.siteId)));
  if (actor) {
    const t = tOf(actor);
    const live = await loadLive(ref, t);
    await logActivity({
      userId: actor.userId,
      userEmail: actor.email,
      siteId: ref.siteId,
      action: "content.schedule_canceled",
      detail: t(`Avbröt schemalagd publicering: ${live?.title ?? ref.entityId}`, `Cancelled scheduled publication: ${live?.title ?? ref.entityId}`),
    });
  }
  return { ok: true, canceled: true };
}

/** Finns förfallna schemalagda utkast för sajten? En indexerad fråga (content_drafts_site_scheduled_idx). */
export async function hasDueDrafts(siteId: string, now: Date = new Date()): Promise<boolean> {
  const rows = await db
    .select({ one: sql<number>`1` })
    .from(contentDrafts)
    .where(and(eq(contentDrafts.siteId, siteId), isNotNull(contentDrafts.scheduledAt), lte(contentDrafts.scheduledAt, now)))
    .limit(1);
  return rows.length > 0;
}

/**
 * Distinkta publiceringstider (avrundade uppåt till hel minut) för schemalagda utkast
 * inom `withinMs` efter `now`, på alla sajter. Dagliga cronen beställer en QStash-väckning
 * per tid: det täcker utkast schemalagda längre fram än QStash-gränsen (7 dagar) och läker
 * tappade leveranser. Låsta sajter tas med; publishDue hoppar över dem vid leveransen.
 */
export async function scheduledWakeTimes(options: { now?: Date; withinMs: number }): Promise<Date[]> {
  const now = options.now ?? new Date();
  const until = new Date(now.getTime() + options.withinMs);
  const rows = await db
    .selectDistinct({ at: contentDrafts.scheduledAt })
    .from(contentDrafts)
    .where(and(isNotNull(contentDrafts.scheduledAt), gt(contentDrafts.scheduledAt, now), lte(contentDrafts.scheduledAt, until)));
  const minutes = new Set<number>();
  for (const { at } of rows) if (at) minutes.add(ceilToMinute(at).getTime());
  return Array.from(minutes)
    .sort((a, b) => a - b)
    .map((ms) => new Date(ms));
}

export type PublishDueSummary = {
  published: number;
  skippedLocked: number;
  failed: number;
  /** Additivt: utkast som aldrig kan publiceras (t.ex. obligatoriskt fält tomt) — schemaläggningen togs bort. */
  stopped: number;
  sites: string[];
};

/**
 * Publicerar förfallna schemalagda utkast (äldst först, högst `limit`).
 *
 * Låsta sajter filtreras bort i själva frågan, så att `limit` bara räknar
 * publicerbara rader och en låst sajt aldrig blockerar kön för andra. Deras
 * utkast ligger kvar schemalagda och publiceras när sajten låses upp
 * (`skippedLocked` = antalet som väntar). Ett utkast som aldrig kan publiceras
 * (`invalid`: oläsbart, eller en post med tomt obligatoriskt fält) får sin
 * schemaläggning borttagen och en aktivitetsrad — utkastet finns kvar och
 * körs inte om vid varje anrop. Tillfälliga fel (konflikt, databasfel)
 * försöks igen nästa gång.
 *
 * En schemalagd publicering vinner över en konflikt (användaren bad
 * uttryckligen om den), men två samtidiga körningar (cron + lat) kan aldrig
 * publicera samma utkast två gånger (claimDraft).
 *
 * `isLocked` byter ut billing-kontrollen (tester). `revalidate: "background"`
 * skickar webhooken utan att vänta på den (läsvägar, se publishDueLazily).
 */
export async function publishDue(
  options: {
    siteId?: string;
    limit?: number;
    now?: Date;
    isLocked?: (siteId: string) => Promise<boolean>;
    revalidate?: "await" | "background";
  } = {},
): Promise<PublishDueSummary> {
  const now = options.now ?? new Date();
  const limit = Math.max(1, Math.min(options.limit ?? 20, 500));
  const isLocked = options.isLocked ?? isSiteLocked;
  const dueWhere = and(
    isNotNull(contentDrafts.scheduledAt),
    lte(contentDrafts.scheduledAt, now),
    ...(options.siteId ? [eq(contentDrafts.siteId, options.siteId)] : []),
  );
  const summary: PublishDueSummary = { published: 0, skippedLocked: 0, failed: 0, stopped: 0, sites: [] };

  // 1. Sajterna med förfallna utkast, och vilka av dem som är låsta.
  const dueSites = await db.selectDistinct({ siteId: contentDrafts.siteId }).from(contentDrafts).where(dueWhere);
  if (dueSites.length === 0) return summary;
  const locked: string[] = [];
  for (const { siteId } of dueSites) if (await isLocked(siteId)) locked.push(siteId);
  if (locked.length > 0) {
    const [row] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(contentDrafts)
      .where(and(dueWhere, inArray(contentDrafts.siteId, locked)));
    summary.skippedLocked = Number(row?.n ?? 0);
  }
  if (locked.length === dueSites.length) return summary;

  // 2. Publicerbara rader: låsta sajter är bortfiltrerade före LIMIT.
  const due = await db
    .select({
      siteId: contentDrafts.siteId,
      type: contentDrafts.entityType,
      entityId: contentDrafts.entityId,
      locale: contentDrafts.locale,
      scheduledBy: contentDrafts.scheduledBy,
    })
    .from(contentDrafts)
    .where(and(dueWhere, ...(locked.length > 0 ? [notInArray(contentDrafts.siteId, locked)] : [])))
    .orderBy(asc(contentDrafts.scheduledAt))
    .limit(limit);

  const actorCache = new Map<string, Actor>();
  const touched = new Set<string>();

  for (const item of due) {
    let actor: Actor = null;
    if (item.scheduledBy) {
      if (!actorCache.has(item.scheduledBy)) {
        const [user] = await db.select({ id: users.id, email: users.email }).from(users).where(eq(users.id, item.scheduledBy)).limit(1);
        actorCache.set(item.scheduledBy, user ? { userId: user.id, email: user.email } : null);
      }
      actor = actorCache.get(item.scheduledBy) ?? null;
    }
    const ref: EntityRef = { siteId: item.siteId, type: item.type, entityId: item.entityId, locale: item.locale };
    try {
      const result = await publishDraft(ref, { actor, force: true, kind: "scheduled", skipRevalidate: true, now });
      if (result.ok) {
        summary.published += 1;
        touched.add(item.siteId);
      } else if (result.code === "invalid") {
        // Permanent: kan aldrig publiceras som det ser ut. Utkastet ligger kvar, schemaläggningen tas bort.
        summary.stopped += 1;
        await stopSchedule(ref, now, result.error);
      } else if (result.code !== "no-draft" && result.code !== "conflict" && result.code !== "not-found") {
        // not-found: enheten är borttagen (eller ett kvarlämnat entity_id som "all") — publishDraft har städat utkastet.
        summary.failed += 1;
        console.error(`publishDue: ${item.type} ${item.entityId} på ${item.siteId}: ${result.error}`);
      }
    } catch (err) {
      summary.failed += 1;
      console.error(`publishDue: ${item.type} ${item.entityId} på ${item.siteId}`, err);
    }
  }

  for (const siteId of touched) {
    if (options.revalidate === "background") triggerSiteRevalidationInBackground(siteId);
    else await triggerSiteRevalidation(siteId);
  }
  summary.sites = Array.from(touched);
  return summary;
}

/** Tar bort schemaläggningen på ett utkast som inte kan publiceras och skriver en aktivitetsrad. */
async function stopSchedule(ref: EntityRef, now: Date, reason: string): Promise<void> {
  const cleared = await db
    .update(contentDrafts)
    .set({ scheduledAt: null, scheduledBy: null })
    .where(and(entityWhere(contentDrafts, ref), isNotNull(contentDrafts.scheduledAt), lte(contentDrafts.scheduledAt, now)))
    .returning({ id: contentDrafts.id });
  if (cleared.length === 0) return; // någon annan hann ändra schemaläggningen
  const live = await loadLive(ref).catch(() => null);
  await logActivity({
    userId: SYSTEM_USER_ID,
    userEmail: SYSTEM_EMAIL,
    siteId: ref.siteId,
    action: "content.schedule_canceled",
    detail: `Schemalagd publicering stoppades: ${live?.title ?? ref.entityId} — ${reason} Utkastet finns kvar.`, // ui-lang-ok: cron utan användare, loggas på svenska
  });
}

/**
 * Lat publicering: körs före content-/posts-/collections-API:t och när panelen
 * laddas för sajten. Kostar en indexerad fråga när inget är schemalagt; fel
 * sväljs — API:t och panelen ska alltid svara. Revalidate-webhooken skickas i
 * bakgrunden (after()): svaret väntar aldrig på kundens sajt.
 */
export async function publishDueLazily(siteId: string): Promise<number> {
  try {
    if (!(await hasDueDrafts(siteId))) return 0;
    return (await publishDue({ siteId, limit: 20, revalidate: "background" })).published;
  } catch (err) {
    console.error(`publishDueLazily: sajt ${siteId}`, err);
    return 0;
  }
}

// ---------------------------------------------------------------------------
// Återställ, rensa
// ---------------------------------------------------------------------------

export type RestoreResult = ({ ok: true; mode: "draft" | "direct"; title: string }) | StoreError;

/**
 * "Återställ den här versionen": i draft_mode blir revisionen ett utkast
 * (ersätter ett befintligt; en schemaläggning tas bort), annars publiceras
 * den direkt med revision `restore`. Block som inte längre finns hoppas över.
 */
export async function restoreRevision(
  siteId: string,
  revisionId: string,
  options: { actor: Actor; draftMode: boolean },
): Promise<RestoreResult> {
  const t = tOf(options.actor);
  const revision = await getRevision(siteId, revisionId);
  if (!revision) return { ok: false, code: "not-found", error: t("Versionen finns inte.", "The version doesn't exist.") };
  if (!revision.data) return { ok: false, code: "invalid", error: t("Versionen går inte att läsa.", "The version can't be read.") };
  const ref: EntityRef = { siteId, type: revision.type, entityId: revision.entityId, locale: revision.locale };
  const live = await loadLive(ref, t);
  if (!live) return { ok: false, code: "not-found", error: t("Innehållet finns inte längre.", "The content no longer exists.") };

  const merged =
    revision.type === "page" && !isTranslationRef(ref)
      ? mergePageDraft(live.data as PageData, revision.data as PageData)
      : revision.data;
  const next = await withFreeSlug(ref, live, merged);

  if (options.draftMode) {
    const latest = await ensureBaseline(ref, live);
    await db
      .insert(contentDrafts)
      .values({
        siteId,
        entityType: ref.type,
        entityId: ref.entityId,
        locale: localeOf(ref),
        data: next,
        baseRevisionId: latest,
        updatedBy: options.actor?.userId ?? null,
      })
      .onConflictDoUpdate({
        target: [contentDrafts.siteId, contentDrafts.entityType, contentDrafts.entityId, contentDrafts.locale],
        set: { data: next, baseRevisionId: latest, updatedBy: options.actor?.userId ?? null, updatedAt: draftTimestamp(), scheduledAt: null, scheduledBy: null },
      });
  } else {
    const result = await writeLive(ref, { live, next, kind: "restore", actor: options.actor, retry: true });
    if (!result.ok) return { ok: false, code: "conflict", error: t("Någon annan sparade samtidigt. Försök igen.", "Someone else saved at the same time. Try again.") };
    await triggerSiteRevalidation(siteId);
  }

  if (options.actor) {
    await logActivity({
      userId: options.actor.userId,
      userEmail: options.actor.email,
      siteId,
      action: "content.restored",
      detail: options.draftMode
        ? t(`Återställde en tidigare version som utkast: ${live.title}`, `Restored an earlier version as a draft: ${live.title}`)
        : t(`Återställde en tidigare version: ${live.title}`, `Restored an earlier version: ${live.title}`),
    });
  }
  return { ok: true, mode: options.draftMode ? "draft" : "direct", title: live.title };
}

/**
 * Rensar gamla revisioner (dagliga cronen): per enhet behålls de 50 senaste
 * och allt yngre än 90 dagar (model.ts revisionsToPrune). Bara enheter med
 * fler än 50 revisioner läses.
 */
export async function pruneRevisions(options: { siteId?: string; now?: Date } = {}): Promise<number> {
  const now = options.now ?? new Date();
  const candidates = await db
    .select({
      siteId: contentRevisions.siteId,
      type: contentRevisions.entityType,
      entityId: contentRevisions.entityId,
      locale: contentRevisions.locale,
    })
    .from(contentRevisions)
    .where(options.siteId ? eq(contentRevisions.siteId, options.siteId) : undefined)
    .groupBy(contentRevisions.siteId, contentRevisions.entityType, contentRevisions.entityId, contentRevisions.locale)
    .having(gt(sql<number>`count(*)`, 50));

  let pruned = 0;
  for (const entity of candidates) {
    const ref: EntityRef = { siteId: entity.siteId, type: entity.type, entityId: entity.entityId, locale: entity.locale };
    const rows = await db
      .select({ id: contentRevisions.id, createdAt: contentRevisions.createdAt })
      .from(contentRevisions)
      .where(entityWhere(contentRevisions, ref));
    const ids = revisionsToPrune(rows, now);
    for (let i = 0; i < ids.length; i += 200) {
      const chunk = ids.slice(i, i + 200);
      await db.delete(contentRevisions).where(and(eq(contentRevisions.siteId, entity.siteId), inArray(contentRevisions.id, chunk)));
      pruned += chunk.length;
    }
  }
  return pruned;
}

// ---------------------------------------------------------------------------
// Redigerarnas och förhandsgranskningens underlag
// ---------------------------------------------------------------------------

export type EditorDraftState = {
  draftMode: boolean;
  /** Revisionen redigeraren utgår från (skickas tillbaka vid Spara). */
  baseRevisionId: string | null;
  draft: { updatedAt: string; scheduledAt: string | null } | null;
};

/** Det en redigeringsvy behöver: utkastet (om något) och basen. */
export async function getEditorState<T extends EntityType>(
  ref: EntityRef<T>,
): Promise<{ state: EditorDraftState; draftData: EntityDataMap[T] | null }> {
  const [draftMode, draft, latest] = await Promise.all([getDraftMode(ref.siteId), getDraft(ref), latestRevisionId(ref)]);
  return {
    state: {
      draftMode,
      baseRevisionId: draft?.baseRevisionId ?? latest,
      draft: draft ? { updatedAt: draft.updatedAt.toISOString(), scheduledAt: draft.scheduledAt?.toISOString() ?? null } : null,
    },
    draftData: draft?.data ?? null,
  };
}

/**
 * Vilka utkast en förhandsgranskning får visa: `(typ, entity_id) → bool`.
 * Byggs av lib/permissions/content-guard.ts `previewDraftAccess` utifrån
 * sessionens användare. Utelämnad = alla (ägare/redaktör, interna anrop).
 */
export type PreviewDraftAllow = (type: EntityType, entityId: string) => boolean;

/**
 * Sajtens utkast som förhandsgranskningen lägger över live (docs/LIVE-PREVIEW.md + fas 1),
 * begränsat till enheter som sessionens användare får redigera (`allow`).
 */
export async function previewDrafts(siteId: string, allow?: PreviewDraftAllow | null): Promise<{
  pages: Map<string, PageData>;
  services: ServicesData | null;
  seo: Map<string, SeoData>;
}> {
  const rows = await db
    .select({ type: contentDrafts.entityType, entityId: contentDrafts.entityId, data: contentDrafts.data })
    .from(contentDrafts)
    .where(and(eq(contentDrafts.siteId, siteId), eq(contentDrafts.locale, DEFAULT_LOCALE_KEY), notInArray(contentDrafts.entityType, ["post"])));
  const out = { pages: new Map<string, PageData>(), services: null as ServicesData | null, seo: new Map<string, SeoData>() };
  for (const row of rows) {
    if (allow && !allow(row.type, row.entityId)) continue;
    if (row.type === "page") {
      const data = parseEntityData("page", row.data);
      if (data) out.pages.set(row.entityId, data);
    } else if (row.type === "services") {
      out.services = parseEntityData("services", row.data);
    } else if (row.type === "seo") {
      const data = parseEntityData("seo", row.data);
      if (data) out.seo.set(row.entityId, data);
    }
  }
  return out;
}

/**
 * Förhandsgranskning på ett översättningsspråk: sajtens utkast på språket
 * (sidor, tjänster, SEO) per enhet. Läggs över de publicerade översättningarna.
 */
export async function previewTranslationDrafts(siteId: string, locale: string, allow?: PreviewDraftAllow | null): Promise<{
  page: Map<string, TranslationData["page"]>;
  services: Map<string, TranslationData["services"]>;
  seo: Map<string, TranslationData["seo"]>;
}> {
  const out = { page: new Map(), services: new Map(), seo: new Map() } as {
    page: Map<string, TranslationData["page"]>;
    services: Map<string, TranslationData["services"]>;
    seo: Map<string, TranslationData["seo"]>;
  };
  if (isDefaultLocale(locale)) return out;
  const rows = await db
    .select({ type: contentDrafts.entityType, entityId: contentDrafts.entityId, data: contentDrafts.data })
    .from(contentDrafts)
    .where(and(eq(contentDrafts.siteId, siteId), eq(contentDrafts.locale, locale), inArray(contentDrafts.entityType, ["page", "services", "seo"])));
  for (const row of rows) {
    if (allow && !allow(row.type, row.entityId)) continue;
    const data = parseContentData(row.type, locale, row.data);
    if (!data) continue;
    (out[row.type as "page" | "services" | "seo"] as Map<string, unknown>).set(row.entityId, data);
  }
  return out;
}

/** Publicerar eller förkastar alla sajtens utkast (när utkastläget slås av). */
export async function resolveAllDrafts(
  siteId: string,
  how: "publish" | "discard",
  actor: Actor,
): Promise<{ done: number; failed: number }> {
  const drafts = await listDrafts(siteId);
  let done = 0;
  let failed = 0;
  for (const d of drafts) {
    const ref: EntityRef = { siteId, type: d.type, entityId: d.entityId, locale: d.locale };
    if (how === "discard") {
      await discardDraft(ref, actor);
      done += 1;
      continue;
    }
    const result = await publishDraft(ref, { actor, force: true, skipRevalidate: true, retryOnChange: true });
    if (result.ok) done += 1;
    else if (result.code === "not-found") done += 1;
    else failed += 1;
  }
  if (how === "publish" && done > 0) await triggerSiteRevalidation(siteId);
  return { done, failed };
}
