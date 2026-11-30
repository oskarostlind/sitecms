import { redirect } from "next/navigation";
import { and, eq, isNotNull, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { memberships, pages, siteRoles } from "@/lib/db/schema";
import { requireUser, type AuthUser, type SiteRole } from "@/lib/guard";
import { isSiteLocked, SITE_LOCKED_MESSAGE } from "@/lib/billing/guard";
import {
  can,
  canAny,
  canUploadMedia,
  grantedKeys,
  resolveAccess,
  type Access,
  type Capability,
  type ContentEntity,
  type PermissionKey,
  type PermissionSet,
  canEditEntity,
  canPublishEntity,
  canRestoreEntity,
  canSaveEntity,
} from "./index";

/**
 * Behörighetsguards (fas 4). Server-only.
 *
 * Varje panelsida och action som gäller en sajt ska gå via någon av dessa i
 * stället för requireSiteAccess/requireSiteOwner. Skrivande actions använder
 * requireWritePermission (behörighet OCH billing-guarden i samma anrop — det
 * går inte att glömma den ena). Läs-sidor använder requirePermission.
 *
 * lib/guard.ts lämnas orörd (samma signaturer) — ägarsaker kan fortsätta
 * använda requireSiteOwner/requireSiteOwnerWrite.
 */

export type SiteAccessDetails = {
  user: AuthUser;
  /** Fasta rollen ('owner' för admin). */
  siteRole: SiteRole;
  isOwner: boolean;
  isAdmin: boolean;
  /** Egen roll (bara för redaktörsmedlemskap med custom_role_id). */
  customRole: { id: string; name: string } | null;
  permissions: PermissionSet;
};

export const FORBIDDEN_PERMISSION_ERROR = "forbidden-permission";
export const FORBIDDEN_PERMISSION_MESSAGE = "Din roll på den här sajten ger inte behörighet till det.";

function asAccess(details: SiteAccessDetails): Access {
  return { isOwner: details.isOwner, permissions: details.permissions };
}

/**
 * Användarens åtkomst på sajten, eller null. Rollen hämtas med villkoret
 * site_roles.site_id = memberships.site_id i själva join:en — en roll från en
 * annan sajt ger aldrig behörigheter här (och den sammansatta främmande
 * nyckeln i migration 0016 gör att en sådan rad inte ens kan finnas).
 */
export async function getSiteAccess(user: AuthUser, siteId: string): Promise<SiteAccessDetails | null> {
  if (user.role === "admin") {
    const access = resolveAccess({ isAdmin: true, membershipRole: null })!;
    return { user, siteRole: "owner", isOwner: true, isAdmin: true, customRole: null, permissions: access.permissions };
  }

  const [row] = await db
    .select({
      role: memberships.role,
      customRoleId: memberships.customRoleId,
      roleId: siteRoles.id,
      roleName: siteRoles.name,
      rolePermissions: siteRoles.permissions,
    })
    .from(memberships)
    .leftJoin(
      siteRoles,
      and(eq(siteRoles.id, memberships.customRoleId), eq(siteRoles.siteId, memberships.siteId)),
    )
    .where(and(eq(memberships.userId, user.id), eq(memberships.siteId, siteId)))
    .limit(1);

  if (!row) return null;

  const hasCustomRole = row.role === "editor" && row.customRoleId !== null;
  // custom_role_id satt men rollen hittades inte i samma sajt → inga
  // behörigheter (fail closed), aldrig redaktörens.
  const customPermissions = hasCustomRole ? (row.roleId ? row.rolePermissions : {}) : null;
  const access = resolveAccess({ isAdmin: false, membershipRole: row.role, customRolePermissions: customPermissions });
  if (!access) return null;

  return {
    user,
    siteRole: row.role,
    isOwner: access.isOwner,
    isAdmin: false,
    customRole: hasCustomRole && row.roleId && row.roleName ? { id: row.roleId, name: row.roleName } : null,
    permissions: access.permissions,
  };
}

/** Inloggad + åtkomst till sajten (vilken roll som helst). Redirect som requireSiteAccess annars. */
export async function requireSiteAccessDetails(siteId: string): Promise<SiteAccessDetails> {
  const user = await requireUser();
  const details = await getSiteAccess(user, siteId);
  if (!details) redirect("/admin?error=forbidden");
  return details;
}

function forbidden(siteId: string): never {
  redirect(`/admin/sites/${siteId}?error=${FORBIDDEN_PERMISSION_ERROR}`);
}

/** `can` på en hämtad åtkomst. */
export function hasPermission(details: SiteAccessDetails | null, capability: Capability, target?: string): boolean {
  return details ? can(asAccess(details), capability, target) : false;
}

/**
 * Kräver behörigheten (läs-sidor och actions som inte skriver innehåll).
 * Saknas den → `/admin/sites/[siteId]?error=forbidden-permission`.
 * För avgränsade behörigheter utan target räcker det med "något mål" — se `can`.
 */
export async function requirePermission(siteId: string, capability: Capability, target?: string): Promise<SiteAccessDetails> {
  const details = await requireSiteAccessDetails(siteId);
  if (!can(asAccess(details), capability, target)) forbidden(siteId);
  return details;
}

/** Minst en av behörigheterna (t.ex. SEO & Trafik: seo.edit eller traffic.view). */
export async function requireAnyPermission(siteId: string, capabilities: readonly Capability[]): Promise<SiteAccessDetails> {
  const details = await requireSiteAccessDetails(siteId);
  if (!canAny(asAccess(details), capabilities)) forbidden(siteId);
  return details;
}

/**
 * Behörighet + billing-guarden (docs/BILLING.md) i ett anrop. Alla skrivande
 * actions ska använda den här (eller checkWritePermission) — aldrig bara den
 * ena. Låst sajt → `?error=locked` som assertSiteWritable.
 */
export async function requireWritePermission(siteId: string, capability: Capability, target?: string): Promise<SiteAccessDetails> {
  const details = await requirePermission(siteId, capability, target);
  if (await isSiteLocked(siteId)) redirect(`/admin/sites/${siteId}?error=locked`);
  return details;
}

export type PermissionCheck =
  | { ok: true; access: SiteAccessDetails }
  | { ok: false; code: "unauthenticated" | "no-access" | "forbidden" | "locked"; error: string };

/**
 * Som requireWritePermission men utan redirect — för actions som returnerar
 * ett resultat till klienten och för API-routes (POST /api/upload).
 * `write: false` hoppar över billing-kontrollen (rena läsningar).
 */
export async function checkPermission(
  user: AuthUser | null,
  siteId: string,
  test: (access: Access) => boolean,
  options: { write: boolean },
): Promise<PermissionCheck> {
  if (!user) return { ok: false, code: "unauthenticated", error: "Du är inte inloggad." };
  const details = await getSiteAccess(user, siteId);
  if (!details) return { ok: false, code: "no-access", error: "Du har inte åtkomst till den här sajten." };
  if (!test(asAccess(details))) return { ok: false, code: "forbidden", error: FORBIDDEN_PERMISSION_MESSAGE };
  if (options.write && (await isSiteLocked(siteId))) return { ok: false, code: "locked", error: SITE_LOCKED_MESSAGE };
  return { ok: true, access: details };
}

/** checkPermission för en enskild behörighet, med skrivkontroll. */
export async function checkWritePermission(
  user: AuthUser | null,
  siteId: string,
  capability: Capability,
  target?: string,
): Promise<PermissionCheck> {
  return checkPermission(user, siteId, (a) => can(a, capability, target), { write: true });
}

/** Uppladdning av bilder (POST /api/upload): media.manage eller någon innehållsbehörighet. */
export async function checkUploadPermission(user: AuthUser | null, siteId: string): Promise<PermissionCheck> {
  return checkPermission(user, siteId, canUploadMedia, { write: true });
}

// ---------------------------------------------------------------------------
// Färdiga hjälpare för integrationen med fas 1/2 (se slutrapporten för tabellen)
// ---------------------------------------------------------------------------

/** Redigera block på en sida (slug). Skrivande — inkluderar billing. */
export async function requirePageEdit(siteId: string, pageSlug: string): Promise<SiteAccessDetails> {
  return requireWritePermission(siteId, "pages.edit", pageSlug);
}

/**
 * Som requirePageEdit men från pages.id. Slugen slås upp med villkoret
 * site_id = siteId — ett page-id från en annan sajt ger "forbidden".
 */
export async function requirePageEditById(siteId: string, pageId: string): Promise<SiteAccessDetails & { pageSlug: string }> {
  const details = await requireSiteAccessDetails(siteId);
  const [page] = await db
    .select({ slug: pages.slug })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.siteId, siteId)))
    .limit(1);
  if (!page || !can(asAccess(details), "pages.edit", page.slug)) forbidden(siteId);
  if (await isSiteLocked(siteId)) redirect(`/admin/sites/${siteId}?error=locked`);
  return { ...details, pageSlug: page.slug };
}

/** Läs-varianten (sideditorns sida): får öppna sidan med id. */
export async function requirePageViewById(siteId: string, pageId: string): Promise<SiteAccessDetails & { pageSlug: string }> {
  const details = await requireSiteAccessDetails(siteId);
  const [page] = await db
    .select({ slug: pages.slug })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.siteId, siteId)))
    .limit(1);
  if (!page || !can(asAccess(details), "pages.edit", page.slug)) forbidden(siteId);
  return { ...details, pageSlug: page.slug };
}

export const requirePostEdit = (siteId: string) => requireWritePermission(siteId, "posts.edit");
export const requireServicesEdit = (siteId: string) => requireWritePermission(siteId, "services.edit");
export const requireSeoEdit = (siteId: string) => requireWritePermission(siteId, "seo.edit");
export const requireMediaManage = (siteId: string) => requireWritePermission(siteId, "media.manage");
export const requireCollectionEdit = (siteId: string, collectionKey: string) =>
  requireWritePermission(siteId, "collections.edit", collectionKey);

/**
 * Generisk guard för fas 1:s spara/publicera/återställ per enhet.
 * - "save": redigera + (draftMode || content.publish) — canSaveEntity
 * - "publish" (även schemalägg/avbryt schemaläggning): redigera + content.publish
 * - "restore": history.restore + redigera + (draftMode || content.publish)
 * - "discard" (förkasta utkast): redigera
 * Alla inkluderar billing-guarden.
 */
export async function requireEntityWrite(
  siteId: string,
  entity: ContentEntity,
  action: "save" | "publish" | "restore" | "discard",
  draftMode: boolean,
): Promise<SiteAccessDetails> {
  const details = await requireSiteAccessDetails(siteId);
  const access = asAccess(details);
  const allowed =
    action === "save"
      ? canSaveEntity(access, entity, draftMode)
      : action === "publish"
        ? canPublishEntity(access, entity)
        : action === "restore"
          ? canRestoreEntity(access, entity, draftMode)
          : canEditEntity(access, entity);
  if (!allowed) forbidden(siteId);
  if (await isSiteLocked(siteId)) redirect(`/admin/sites/${siteId}?error=locked`);
  return details;
}

// ---------------------------------------------------------------------------
// Menyn
// ---------------------------------------------------------------------------

/**
 * Sajter där användaren har en egen roll → de behörighetsnycklar rollen ger
 * något alls. Sajter som inte finns i svaret visar menyn som idag
 * (ägare/redaktör). Används av app/admin/layout.tsx → AdminShell.
 */
export async function getCustomRoleNav(user: AuthUser): Promise<Record<string, PermissionKey[]>> {
  if (user.role === "admin") return {};
  try {
    const rows = await db
      .select({
        siteId: memberships.siteId,
        roleId: siteRoles.id,
        permissions: siteRoles.permissions,
      })
      .from(memberships)
      .leftJoin(
        siteRoles,
        and(eq(siteRoles.id, memberships.customRoleId), eq(siteRoles.siteId, memberships.siteId)),
      )
      .where(and(eq(memberships.userId, user.id), eq(memberships.role, "editor"), isNotNull(memberships.customRoleId)));
    const out: Record<string, PermissionKey[]> = {};
    for (const row of rows) {
      const access = resolveAccess({
        isAdmin: false,
        membershipRole: "editor",
        customRolePermissions: row.roleId ? row.permissions : {},
      });
      out[row.siteId] = grantedKeys(access);
    }
    return out;
  } catch (err) {
    // Fel här får aldrig fälla panelen: då döljs inget i menyn, men varje
    // sida och action kontrollerar ändå behörigheten själv.
    console.error("getCustomRoleNav: kunde inte läsa roller", err instanceof Error ? err.message : err);
    return {};
  }
}

// ---------------------------------------------------------------------------
// Läsa sajtens utkastläge defensivt (sites.draft_mode kommer i fas 1)
// ---------------------------------------------------------------------------

/**
 * sites.draft_mode, eller false om kolumnen inte finns ännu (fas 1 ej
 * sammanslagen) eller inte går att läsa. Rå SQL med avsikt: schemat i den här
 * grenen känner inte till kolumnen. Byt mot `sites.draftMode` vid integrationen.
 */
export async function readDraftMode(siteId: string): Promise<boolean> {
  try {
    const result = (await db.execute(
      sql`select "draft_mode" as "draftMode" from "sites" where "id" = ${siteId} limit 1`,
    )) as unknown as { rows?: { draftMode?: unknown }[] };
    return result.rows?.[0]?.draftMode === true;
  } catch {
    return false;
  }
}

/**
 * Sajtens samlingar (fas 2), eller [] om tabellen inte finns ännu. Används av
 * rollformuläret för valet "bara vissa samlingar". Byt mot drizzle-tabellen
 * `collections` vid integrationen.
 */
export async function readCollections(siteId: string): Promise<{ key: string; label: string }[]> {
  try {
    const result = (await db.execute(
      sql`select "key", "label" from "collections" where "site_id" = ${siteId} order by "sort_order", "label"`,
    )) as unknown as { rows?: { key?: unknown; label?: unknown }[] };
    return (result.rows ?? [])
      .filter((r): r is { key: string; label: string } => typeof r.key === "string")
      .map((r) => ({ key: r.key, label: typeof r.label === "string" && r.label ? r.label : r.key }));
  } catch {
    return [];
  }
}
