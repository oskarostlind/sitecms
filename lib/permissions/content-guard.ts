import { redirect } from "next/navigation";
import { and, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db";
import { blocks, collections, entries, memberships, pages, posts, publishRequests, seoMeta, siteRoles, users } from "@/lib/db/schema";
import type { PreviewDraftAllow } from "@/lib/content/store";
import type { AuthUser } from "@/lib/guard";
import { isSiteLocked, SITE_LOCKED_MESSAGE } from "@/lib/billing/guard";
import { translator, tx, type T, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
import { getRevision, listDrafts } from "@/lib/content/store";
import { DEFAULT_LOCALE_KEY, toStoredLocale } from "@/lib/i18n/locale-key";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { editorHref } from "@/lib/content/links";
import { isUndoData } from "@/lib/undo-data";
import {
  can,
  canEditEntity,
  canPublishEntity,
  canRequestPublish,
  entityPermission,
  PERMISSION_KEYS,
  resolveAccess,
  type Access,
  type Capability,
  type ContentEntity,
} from "./index";
import { canEntityAction, canSeeActivityForRole, contentEntityFromRef, type DraftAccess, type EntityAction } from "./rules";

export type { DraftAccess } from "./rules";
import {
  FORBIDDEN_PERMISSION_ERROR,
  FORBIDDEN_PERMISSION_MESSAGE,
  getSiteAccess,
  readDraftMode,
  requireEntityWrite,
  requirePermission,
  requireSiteAccessDetails,
  requireWritePermission,
  type SiteAccessDetails,
} from "./guard";
import { listPublishRequests } from "./publish-request";

/**
 * Behörighetsguards per innehållsenhet för actions och sidor
 * (docs/RELEASE-1.0.md, "Behörighetsmatrisen"). Server-only, INTE en
 * "use server"-fil. Bygger på lib/permissions/guard.ts:
 *
 * - `requireEntityAction` — redirect-varianten för form-actions och sidor
 *   (`?error=forbidden-permission` / `?error=locked`).
 * - `checkEntityAction` / `checkContentTarget` / `checkBlocksAction` /
 *   `checkUndoAction` — för actions som returnerar ett resultat till klienten.
 *   Icke-medlemmar redirectas som förut (`/admin?error=forbidden`).
 *
 * Alla skrivande åtgärder (allt utom `view`) går genom billing-guarden i samma
 * anrop. Enheten slås alltid upp med site_id — ett id från en annan sajt ger
 * ingen behörighet.
 */

export type EntityCheck =
  | { ok: true; access: SiteAccessDetails; draftMode: boolean }
  | { ok: false; code: "forbidden" | "locked"; error: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function asAccess(details: SiteAccessDetails): Access {
  return { isOwner: details.isOwner, permissions: details.permissions };
}

function forbiddenRedirect(siteId: string): never {
  redirect(`/admin/sites/${siteId}?error=${FORBIDDEN_PERMISSION_ERROR}`);
}

/** Byggs vid anropet, så att felet kommer på panelens språk. */
async function forbidden(): Promise<EntityCheck> {
  const t = await getT();
  return { ok: false, code: "forbidden", error: t(FORBIDDEN_PERMISSION_MESSAGE) };
}
async function locked(): Promise<EntityCheck> {
  const t = await getT();
  return { ok: false, code: "locked", error: t(SITE_LOCKED_MESSAGE) };
}

// ---------------------------------------------------------------------------
// Enheter
// ---------------------------------------------------------------------------

type Ref = { type: string; entityId: string };

/** Slår upp enheterna (sidans slug, postens samling) med villkoret site_id = siteId. */
export async function resolveContentEntities(siteId: string, refs: readonly Ref[]): Promise<(ContentEntity | null)[]> {
  const pageIds = [...new Set(refs.filter((r) => r.type === "page" && UUID.test(r.entityId)).map((r) => r.entityId))];
  const entryIds = [...new Set(refs.filter((r) => r.type === "entry" && UUID.test(r.entityId)).map((r) => r.entityId))];
  const [pageRows, entryRows] = await Promise.all([
    pageIds.length
      ? db.select({ id: pages.id, slug: pages.slug }).from(pages).where(and(eq(pages.siteId, siteId), inArray(pages.id, pageIds)))
      : Promise.resolve([]),
    entryIds.length
      ? db
          .select({ id: entries.id, key: collections.key })
          .from(entries)
          .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, entries.siteId)))
          .where(and(eq(entries.siteId, siteId), inArray(entries.id, entryIds)))
      : Promise.resolve([]),
  ]);
  const slugs = new Map(pageRows.map((r) => [r.id, r.slug]));
  const keys = new Map(entryRows.map((r) => [r.id, r.key]));
  return refs.map((r) =>
    contentEntityFromRef(r.type, r.entityId, { pageSlug: (id) => slugs.get(id), entryCollection: (id) => keys.get(id) }),
  );
}

export async function resolveContentEntity(siteId: string, type: string, entityId: string): Promise<ContentEntity | null> {
  if (typeof type !== "string" || typeof entityId !== "string" || !entityId || entityId.length > 200) return null;
  const [entity] = await resolveContentEntities(siteId, [{ type, entityId }]);
  return entity ?? null;
}

// ---------------------------------------------------------------------------
// Guards
// ---------------------------------------------------------------------------

type ActionOptions = {
  /** `delete`: är enheten publicerad? */
  published?: boolean;
  /** Ersätter sajtens utkastläge (t.ex. översättningar som i dag alltid skrivs live). */
  draftMode?: boolean;
};

/**
 * Resultat-varianten. Enhet null (finns inte på sajten): ägaren släpps vidare
 * till actionens egen "finns inte"-hantering, alla andra nekas.
 */
export async function checkEntityAction(
  siteId: string,
  entity: ContentEntity | null,
  action: EntityAction,
  options: ActionOptions = {},
): Promise<EntityCheck> {
  const details = await requireSiteAccessDetails(siteId);
  const draftMode = options.draftMode ?? (await readDraftMode(siteId));
  if (entity) {
    if (!canEntityAction(asAccess(details), entity, action, { draftMode, published: options.published })) return forbidden();
  } else if (!details.isOwner) {
    return forbidden();
  }
  if (action !== "view" && (await isSiteLocked(siteId))) return await locked();
  return { ok: true, access: details, draftMode };
}

/**
 * Redirect-varianten (form-actions och sidor). save/publish/restore/discard
 * går via requireEntityWrite (fas 4:s guard, inkl. billing).
 */
export async function requireEntityAction(
  siteId: string,
  entity: ContentEntity | null,
  action: EntityAction,
  options: ActionOptions = {},
): Promise<SiteAccessDetails & { draftMode: boolean }> {
  const draftMode = options.draftMode ?? (await readDraftMode(siteId));
  if (!entity) {
    const details = await requireSiteAccessDetails(siteId);
    if (!details.isOwner) forbiddenRedirect(siteId);
    if (action !== "view" && (await isSiteLocked(siteId))) redirect(`/admin/sites/${siteId}?error=locked`);
    return { ...details, draftMode };
  }
  switch (action) {
    case "save":
    case "publish":
    case "restore":
    case "discard":
      return { ...(await requireEntityWrite(siteId, entity, action, draftMode)), draftMode };
    case "undo":
      return { ...(await requireEntityWrite(siteId, entity, "restore", false)), draftMode };
    case "delete":
      return {
        ...(await requireEntityWrite(siteId, entity, options.published === false ? "discard" : "publish", draftMode)),
        draftMode,
      };
    case "request": {
      const details = await requireEntityWrite(siteId, entity, "save", true);
      if (!canRequestPublish(asAccess(details), entity, draftMode)) forbiddenRedirect(siteId);
      return { ...details, draftMode };
    }
    case "edit": {
      const { permission, target } = entityPermission(entity);
      return { ...(await requireWritePermission(siteId, permission, target)), draftMode };
    }
    case "view": {
      const { permission, target } = entityPermission(entity);
      return { ...(await requirePermission(siteId, permission, target)), draftMode };
    }
  }
}

/** Sparraden/historiken: `{ siteId, type, entityId }` från klienten. */
export async function checkContentTarget(
  target: { siteId: string; type: string; entityId: string },
  action: EntityAction,
): Promise<EntityCheck> {
  const entity = await resolveContentEntity(target.siteId, target.type, target.entityId);
  return checkEntityAction(target.siteId, entity, action);
}

/** "Återställ den här versionen": enheten tas från revisionen (site_id-kontrollerad). */
export async function requireRevisionRestore(siteId: string, revisionId: string): Promise<SiteAccessDetails & { draftMode: boolean }> {
  await requireSiteAccessDetails(siteId);
  const revision = typeof revisionId === "string" ? await getRevision(siteId, revisionId) : null;
  if (!revision) redirect(`/admin/sites/${siteId}?error=not-found`);
  const entity = await resolveContentEntity(siteId, revision.type, revision.entityId);
  return requireEntityAction(siteId, entity, "restore");
}

/**
 * Resultatet av en radera-guard. `onlyUnpublished` = rollen saknar
 * publiceringsrätt och släpptes igenom för att enheten var opublicerad när den
 * lästes: själva DELETE:n MÅSTE då villkoras på `published = false` (kontroll
 * och radering atomiskt — publiceras enheten emellan raderas ingenting).
 */
export type DeleteGuardResult = SiteAccessDetails & { draftMode: boolean; onlyUnpublished: boolean };

/** Inlägg: ta bort (publicerat → kräver publicering). */
export async function requirePostDelete(siteId: string, postId: string): Promise<DeleteGuardResult> {
  const [row] = UUID.test(String(postId))
    ? await db.select({ published: posts.published }).from(posts).where(and(eq(posts.id, postId), eq(posts.siteId, siteId))).limit(1)
    : [];
  const entity: ContentEntity = { type: "post" };
  const details = await requireEntityAction(siteId, entity, "delete", { published: row ? row.published : false });
  return { ...details, onlyUnpublished: !canPublishEntity(asAccess(details), entity) };
}

/** Post i en samling: ta bort (publicerad → kräver publicering). */
export async function requireEntryDelete(
  siteId: string,
  collectionKey: string,
  entryId: string,
): Promise<DeleteGuardResult> {
  const [row] = UUID.test(String(entryId))
    ? await db
        .select({ published: entries.published })
        .from(entries)
        .where(and(eq(entries.id, entryId), eq(entries.siteId, siteId)))
        .limit(1)
    : [];
  const entity: ContentEntity = { type: "entry", collectionKey: String(collectionKey) };
  const details = await requireEntityAction(siteId, entity, "delete", { published: row ? row.published : false });
  return { ...details, onlyUnpublished: !canPublishEntity(asAccess(details), entity) };
}

/** Samlingar (resultat-actions): enheten är samlingens nyckel. */
export async function checkEntryAction(siteId: string, collectionKey: string, action: EntityAction): Promise<EntityCheck> {
  if (typeof collectionKey !== "string" || !collectionKey) return checkEntityAction(siteId, null, action);
  return checkEntityAction(siteId, { type: "entry", collectionKey }, action);
}

/**
 * Spara en post (saveEntryAction). Sedan integrationen B sparas en befintlig
 * post som utkast i utkastläge (lib/collections/store.ts saveEntry →
 * saveEntity) och en ny post skapas alltid opublicerad — enhetens vanliga
 * "spara" gäller alltså: utkastläge → collections.edit[nyckel], annars även
 * content.publish (canSaveEntity). Publicera går via setEntryPublishedAction
 * eller sparradens publishContent ("publish").
 */
export async function checkEntrySave(siteId: string, collectionKey: string, entryId: string | null): Promise<EntityCheck> {
  void entryId; // posten slås upp med site_id + samlingen i lagringslagret
  const entity: ContentEntity | null =
    typeof collectionKey === "string" && collectionKey ? { type: "entry", collectionKey } : null;
  return checkEntityAction(siteId, entity, "save");
}

/**
 * Block (updateBlocks, förhandsgranskningen): varje block slås upp med
 * site_id och behörigheten krävs för VARJE sida som berörs. Okända block
 * ignoreras av actionen som förut; berörs ingen känd sida krävs pages.edit
 * för minst en sida.
 */
export async function checkBlocksAction(siteId: string, blockIds: readonly unknown[], action: EntityAction): Promise<EntityCheck> {
  const details = await requireSiteAccessDetails(siteId);
  const access = asAccess(details);
  const draftMode = await readDraftMode(siteId);
  const ids = [...new Set((Array.isArray(blockIds) ? blockIds : []).filter((id): id is string => typeof id === "string" && UUID.test(id)))];
  const rows = ids.length
    ? await db
        .selectDistinct({ slug: pages.slug })
        .from(blocks)
        .innerJoin(pages, and(eq(pages.id, blocks.pageId), eq(pages.siteId, blocks.siteId)))
        .where(and(eq(blocks.siteId, siteId), inArray(blocks.id, ids)))
    : [];
  // Inga kända block → inget skrivs, men kräv ändå rätt att redigera någon sida.
  if (rows.length === 0 && !can(access, "pages.edit")) return forbidden();
  for (const row of rows) {
    if (!canEntityAction(access, { type: "page", pageSlug: row.slug }, action, { draftMode })) return forbidden();
  }
  if (action !== "view" && (await isSiteLocked(siteId))) return await locked();
  return { ok: true, access: details, draftMode };
}

/** Ångra i aktivitetsloggen: enheterna ur undo_data (block → sidor, inlägg, revision → enheten). */
export async function checkUndoAction(siteId: string, undoData: unknown): Promise<EntityCheck> {
  if (!isUndoData(undoData)) {
    // Inget att ångra — actionen svarar själv; kräv ändå medlemskap.
    const details = await requireSiteAccessDetails(siteId);
    return { ok: true, access: details, draftMode: false };
  }
  if (undoData.kind === "blocks") return checkBlocksAction(siteId, undoData.blocks.map((b) => b.blockId), "undo");
  if (undoData.kind === "revision") {
    // Ändring via revisioner (poster m.fl., alla språk): enhetens behörighet + history.restore.
    // Ångra skriver alltid live (restoreRevision direkt) → "undo" = utan utkastläge.
    const entity = await resolveContentEntity(siteId, undoData.entityType, undoData.entityId);
    return checkEntityAction(siteId, entity, "undo");
  }
  return checkEntityAction(siteId, { type: "post" }, "undo");
}

/**
 * Översättning: samma behörighet som enheten den översätter, på alla språk.
 * Sedan integrationen C sparas översättningen som utkast i utkastläge
 * (lib/i18n/save.ts → saveEntity) — då räcker redigeringsrätt; utan
 * utkastläge skrivs den live och kräver även content.publish.
 */
export async function requireTranslationSave(
  siteId: string,
  entityType: string,
  entityId: string,
): Promise<SiteAccessDetails & { draftMode: boolean }> {
  const entity = await resolveContentEntity(siteId, entityType, entityId);
  return requireEntityAction(siteId, entity, "save");
}

/** Läs-sidor för en enhet (historiken, översättningsvyn). */
export async function requireEntityView(siteId: string, type: unknown, entityId: unknown): Promise<SiteAccessDetails> {
  const entity =
    typeof type === "string" && typeof entityId === "string" ? await resolveContentEntity(siteId, type, entityId) : null;
  return requireEntityAction(siteId, entity, "view");
}

/** Historiksidan: `?typ=&id=` direkt från searchParams. */
export async function requireHistoryView(siteId: string, query: { typ?: string; id?: string }): Promise<SiteAccessDetails> {
  return requireEntityView(siteId, query.typ, query.id);
}

/** Samlingssidorna: nyckeln från URL:en (kan vara URL-kodad). */
export async function requireCollectionView(siteId: string, rawKey: string): Promise<SiteAccessDetails> {
  let key = rawKey;
  try {
    key = decodeURIComponent(rawKey);
  } catch {
    // ogiltig kodning → används som den är (hittas inte)
  }
  return requirePermission(siteId, "collections.edit", key);
}

// ---------------------------------------------------------------------------
// Förhandsgranskningen
// ---------------------------------------------------------------------------

/**
 * Vilka utkast förhandsgranskningen får visa för sessionens användare
 * (preview_sessions.user_id): bara enheter användaren får redigera — samma
 * regel som redigeringsvyerna. Behörigheten slås upp vid varje anrop, så
 * befintliga sessioner fungerar som förut och en ändrad roll gäller direkt.
 * Ägare/admin och redaktörer utan egen roll ser allt (oförändrat). Ingen
 * åtkomst längre (medlemskapet borttaget) → inga utkast, bara live.
 */
export async function previewDraftAccess(siteId: string, userId: string): Promise<PreviewDraftAllow> {
  const [row] = await db
    .select({ id: users.id, email: users.email, name: users.name, role: users.role })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!row) return () => false;
  const details = await getSiteAccess({ id: row.id, email: row.email, name: row.name ?? "", role: row.role === "admin" ? "admin" : "customer" }, siteId);
  if (!details) return () => false;
  if (details.isOwner) return () => true;
  const access = asAccess(details);
  const pageRows = await db.select({ id: pages.id, slug: pages.slug }).from(pages).where(eq(pages.siteId, siteId));
  const slugs = new Map(pageRows.map((r) => [r.id, r.slug]));
  return (type, entityId) => {
    const entity = contentEntityFromRef(type, entityId, { pageSlug: (id) => slugs.get(id), entryCollection: () => undefined });
    return entity ? canEditEntity(access, entity) : false;
  };
}

// ---------------------------------------------------------------------------
// Begär publicering
// ---------------------------------------------------------------------------

/**
 * Begärt språk (RIKTIG kod från klienten, t.ex. "en"; tomt = standardspråket)
 * → lagrad nyckel i publish_requests/content_drafts (arkitektbeslut: '' =
 * standardspråket, lib/i18n/locale-key.ts). `null` = språket finns inte på sajten.
 */
export async function storedRequestLocale(siteId: string, locale: string | null | undefined): Promise<string | null> {
  if (locale === null || locale === undefined || String(locale).trim() === "") return DEFAULT_LOCALE_KEY;
  const settings = await getSiteLocaleSettings(siteId);
  return settings ? toStoredLocale(settings, String(locale)) : null;
}

const requestKey = (type: string, entityId: string, locale: string) => `${type}\u0000${entityId}\u0000${locale}`;

/**
 * Sparradens behörigheter + väntande begäran för en enhet (DraftBar `access`).
 * `ref.locale` är den LAGRADE nyckeln ('' / utelämnad = standardspråket).
 * Behörigheten är densamma på alla språk.
 */
export async function draftAccessFor(
  siteId: string,
  details: SiteAccessDetails,
  ref: { type: string; entityId: string; locale?: string | null },
  draftMode: boolean,
): Promise<DraftAccess> {
  const access = asAccess(details);
  const entity = await resolveContentEntity(siteId, ref.type, ref.entityId);
  if (!entity) return { canPublish: details.isOwner, canRequestPublish: false, request: null };
  let request: DraftAccess["request"] = null;
  try {
    const [row] = await db
      .select({ email: publishRequests.requestedByEmail, name: users.name, at: publishRequests.requestedAt })
      .from(publishRequests)
      .leftJoin(users, eq(users.id, publishRequests.requestedBy))
      .where(
        and(
          eq(publishRequests.siteId, siteId),
          eq(publishRequests.entityType, ref.type),
          eq(publishRequests.entityId, ref.entityId),
          eq(publishRequests.locale, ref.locale ?? DEFAULT_LOCALE_KEY),
        ),
      )
      .limit(1);
    if (row) request = { by: row.name?.trim() || row.email, at: new Date(row.at).toISOString() };
  } catch (err) {
    console.error("draftAccessFor: kunde inte läsa begäran", err instanceof Error ? err.message : err);
  }
  return {
    canPublish: canPublishEntity(access, entity),
    canRequestPublish: canRequestPublish(access, entity, draftMode),
    request,
  };
}

export type PendingPublishRequest = {
  entityType: string;
  entityId: string;
  locale: string;
  title: string;
  href: string;
  requestedBy: string;
  requestedAt: Date;
};

/**
 * Översiktens "Väntar på publicering": begäranden vars utkast fortfarande
 * finns och som användaren själv får publicera (canPublishEntity per enhet).
 */
export async function listPendingPublishRequests(
  siteId: string,
  details: SiteAccessDetails,
  t: T = translator("sv"),
): Promise<PendingPublishRequest[]> {
  const access = asAccess(details);
  if (!can(access, "content.publish")) return [];
  try {
    const [requests, drafts] = await Promise.all([listPublishRequests(siteId), listDrafts(siteId)]);
    if (requests.length === 0) return [];
    const withDraft = new Set(drafts.map((d) => requestKey(d.type, d.entityId, d.locale ?? DEFAULT_LOCALE_KEY)));
    const pending = requests.filter((r) => withDraft.has(requestKey(r.entityType, r.entityId, r.locale)));
    if (pending.length === 0) return [];
    const entities = await resolveContentEntities(siteId, pending.map((r) => ({ type: r.entityType, entityId: r.entityId })));
    const titles = await entityTitles(siteId, pending.map((r) => ({ type: r.entityType, entityId: r.entityId })));
    const emails = [...new Set(pending.map((r) => r.requestedByEmail))];
    const names = new Map(
      (await db.select({ email: users.email, name: users.name }).from(users).where(inArray(users.email, emails))).map((u) => [
        u.email,
        u.name,
      ]),
    );
    const out: PendingPublishRequest[] = [];
    pending.forEach((r, i) => {
      const entity = entities[i];
      const info = titles[i];
      if (!entity || !info || !canPublishEntity(access, entity)) return;
      out.push({
        entityType: r.entityType,
        entityId: r.entityId,
        locale: r.locale,
        title: r.locale ? `${t(info.title)} (${r.locale})` : t(info.title),
        href: info.href,
        requestedBy: names.get(r.requestedByEmail)?.trim() || r.requestedByEmail,
        requestedAt: new Date(r.requestedAt),
      });
    });
    return out;
  } catch (err) {
    console.error(`listPendingPublishRequests: sajt ${siteId}`, err instanceof Error ? err.message : err);
    return [];
  }
}

/** Läsbar etikett (svenska och engelska) + länk till redigeringsvyn per enhet (null = finns inte). */
export async function entityTitles(siteId: string, refs: readonly Ref[]): Promise<({ title: UiText; label: UiText; href: string } | null)[]> {
  const ids = (type: string) => [...new Set(refs.filter((r) => r.type === type && UUID.test(r.entityId)).map((r) => r.entityId))];
  const seoSlugs = [...new Set(refs.filter((r) => r.type === "seo").map((r) => r.entityId))];
  const [pageRows, postRows, seoRows, entryRows] = await Promise.all([
    ids("page").length
      ? db.select({ id: pages.id, title: pages.title }).from(pages).where(and(eq(pages.siteId, siteId), inArray(pages.id, ids("page"))))
      : Promise.resolve([]),
    ids("post").length
      ? db.select({ id: posts.id, title: posts.title }).from(posts).where(and(eq(posts.siteId, siteId), inArray(posts.id, ids("post"))))
      : Promise.resolve([]),
    seoSlugs.length
      ? db.select({ id: seoMeta.id, slug: seoMeta.pageSlug }).from(seoMeta).where(and(eq(seoMeta.siteId, siteId), inArray(seoMeta.pageSlug, seoSlugs)))
      : Promise.resolve([]),
    ids("entry").length
      ? db
          .select({ id: entries.id, key: collections.key, singular: collections.singular, slug: entries.slug })
          .from(entries)
          .innerJoin(collections, and(eq(collections.id, entries.collectionId), eq(collections.siteId, entries.siteId)))
          .where(and(eq(entries.siteId, siteId), inArray(entries.id, ids("entry"))))
      : Promise.resolve([]),
  ]);
  const pageTitle = new Map(pageRows.map((r) => [r.id, r.title]));
  const postTitle = new Map(postRows.map((r) => [r.id, r.title]));
  const seoId = new Map(seoRows.map((r) => [r.slug, r.id]));
  const entry = new Map(entryRows.map((r) => [r.id, r]));
  return refs.map((r) => {
    switch (r.type) {
      case "page": {
        const t = pageTitle.get(r.entityId);
        return t ? { title: tx(t, t), label: tx(`sidan ${t}`, `the page ${t}`), href: editorHref(siteId, "page", r.entityId)! } : null;
      }
      case "post": {
        const t = postTitle.get(r.entityId);
        return t ? { title: tx(`Inlägg: ${t}`, `Post: ${t}`), label: tx(`inlägget "${t}"`, `the post "${t}"`), href: editorHref(siteId, "post", r.entityId)! } : null;
      }
      case "services":
        return { title: tx("Tjänster & priser", "Services & prices"), label: tx("tjänsterna", "the services"), href: editorHref(siteId, "services", r.entityId)! };
      case "seo":
        return seoId.has(r.entityId)
          ? { title: tx(`SEO för /${r.entityId}`, `SEO for /${r.entityId}`), label: tx(`SEO för /${r.entityId}`, `SEO for /${r.entityId}`), href: editorHref(siteId, "seo", r.entityId, { seoId: seoId.get(r.entityId) ?? null })! }
          : null;
      case "entry": {
        const e = entry.get(r.entityId);
        return e
          ? {
              // Samlingens namn och postens slug är sajtens eget innehåll och översätts inte.
              title: tx(`${e.singular || e.key}${e.slug ? `: ${e.slug}` : ""}`, `${e.singular || e.key}${e.slug ? `: ${e.slug}` : ""}`),
              label: tx(
                `${(e.singular || e.key).toLowerCase()}${e.slug ? ` "${e.slug}"` : ""}`,
                `${(e.singular || e.key).toLowerCase()}${e.slug ? ` "${e.slug}"` : ""}`,
              ),
              href: `/admin/sites/${siteId}/samlingar/${encodeURIComponent(e.key)}/${r.entityId}`,
            }
          : null;
      }
      default:
        return null;
    }
  });
}

// ---------------------------------------------------------------------------
// Listor och översikten
// ---------------------------------------------------------------------------

/** Översiktens "Opublicerade ändringar" (och liknande listor): bara enheter rollen får redigera. */
export async function filterEntityItems<T extends { type: string; entityId: string }>(
  siteId: string,
  details: SiteAccessDetails,
  items: readonly T[],
): Promise<T[]> {
  if (details.isOwner || items.length === 0) return [...items];
  const access = asAccess(details);
  const entities = await resolveContentEntities(siteId, items);
  return items.filter((_, i) => {
    const entity = entities[i];
    return entity ? canEntityAction(access, entity, "view", { draftMode: false }) : false;
  });
}

/** Översättningsvyns översikt: bara enheter (och samlingar) rollen får redigera. */
export async function filterTranslationOverview<
  O extends { pages: I[]; posts: I[]; services: I | null; seo: I[]; entries?: E[] },
  I extends { entityId: string },
  E extends { collectionKey: string },
>(siteId: string, details: SiteAccessDetails, overview: O): Promise<O> {
  if (details.isOwner) return overview;
  const access = asAccess(details);
  const pageItems = await filterEntityItems(
    siteId,
    details,
    overview.pages.map((item) => ({ type: "page", entityId: item.entityId, item })),
  );
  return {
    ...overview,
    pages: pageItems.map((p) => p.item),
    posts: can(access, "posts.edit") ? overview.posts : [],
    services: can(access, "services.edit") ? overview.services : null,
    seo: can(access, "seo.edit") ? overview.seo : [],
    ...(overview.entries ? { entries: overview.entries.filter((e) => can(access, "collections.edit", e.collectionKey)) } : {}),
  };
}

/** Första sidan rollen får redigera (översiktens "Redigera startsidan"). */
export function firstEditablePage<T extends { slug: string }>(details: SiteAccessDetails, list: readonly T[]): T | undefined {
  const access = asAccess(details);
  return list.find((p) => can(access, "pages.edit", p.slug));
}

/** Är det här en "vanlig" redaktör (alla behörigheter, ingen egen roll)? */
function isPlainEditor(details: SiteAccessDetails): boolean {
  if (details.isOwner || details.customRole) return false;
  const access = asAccess(details);
  return PERMISSION_KEYS.every((key) => can(access, key));
}

/** Aktivitetsloggen per sajt: egna roller ser bara rader för delar de får se. */
export function filterActivityRows<T extends { action: string }>(details: SiteAccessDetails, rows: readonly T[]): T[] {
  const access = asAccess(details);
  const custom = !details.isOwner && !isPlainEditor(details);
  return rows.filter((row) => canSeeActivityForRole(access, custom, row.action));
}

/**
 * Sajter (bland `siteIds`) där användaren har behörigheten — för vyer över
 * flera sajter (/admin: trafik och SEO-poäng per sajt). En fråga.
 */
export async function sitesWithPermission(user: AuthUser, siteIds: readonly string[], capability: Capability): Promise<string[]> {
  if (user.role === "admin" || siteIds.length === 0) return [...siteIds];
  const rows = await db
    .select({
      siteId: memberships.siteId,
      role: memberships.role,
      customRoleId: memberships.customRoleId,
      roleId: siteRoles.id,
      permissions: siteRoles.permissions,
    })
    .from(memberships)
    .leftJoin(siteRoles, and(eq(siteRoles.id, memberships.customRoleId), eq(siteRoles.siteId, memberships.siteId)))
    .where(and(eq(memberships.userId, user.id), inArray(memberships.siteId, [...siteIds])));
  return rows
    .filter((row) => {
      const hasCustomRole = row.role === "editor" && row.customRoleId !== null;
      const access = resolveAccess({
        isAdmin: false,
        membershipRole: row.role,
        customRolePermissions: hasCustomRole ? (row.roleId ? row.permissions : {}) : null,
      });
      return can(access, capability);
    })
    .map((row) => row.siteId);
}
