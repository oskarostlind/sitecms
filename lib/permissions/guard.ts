import { notFound, redirect } from "next/navigation";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { collections, memberships, pages, siteRoles, sites } from "@/lib/db/schema";
import { requireUser, type AuthUser, type SiteRole } from "@/lib/guard";
import { isSiteLocked, SITE_LOCKED_MESSAGE } from "@/lib/billing/guard";
import { tx } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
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
import type { CustomRoleNavEntry } from "./rules";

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
export const FORBIDDEN_PERMISSION_MESSAGE = tx(
  "Din roll på den här sajten ger inte behörighet till det.",
  "Your role on this site doesn't permit that.",
);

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

/**
 * Har rollen publiceringsrätt (`content.publish`)? Gäller hela sajten (inte
 * per mål) — redigeringsrätten på enheten kontrolleras separat av guarden.
 * Skickas till lib/content/store.ts `saveEntity` som `canPublish`: en
 * sparning utan publiceringsrätt tar bort en schemaläggning och skrivs
 * aldrig live (granskningen av release 1.0, fynd 1 och 13b).
 */
export function hasPublishRight(details: Pick<SiteAccessDetails, "isOwner" | "permissions"> | null): boolean {
  return details ? can({ isOwner: details.isOwner, permissions: details.permissions }, "content.publish") : false;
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
  const t = await getT();
  if (!user) return { ok: false, code: "unauthenticated", error: t("Du är inte inloggad.", "You are not signed in.") };
  const details = await getSiteAccess(user, siteId);
  if (!details) return { ok: false, code: "no-access", error: t("Du har inte åtkomst till den här sajten.", "You don't have access to this site.") };
  if (!test(asAccess(details))) return { ok: false, code: "forbidden", error: t(FORBIDDEN_PERMISSION_MESSAGE) };
  if (options.write && (await isSiteLocked(siteId))) return { ok: false, code: "locked", error: t(SITE_LOCKED_MESSAGE) };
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

/**
 * Läs-varianten (sideditorns sida): får öppna sidan med id. Finns sidan inte
 * på sajten (t.ex. ett id från en annan sajt) svarar den 404 för den som får
 * redigera någon sida — som före fas 4 — och forbidden för övriga roller.
 */
export async function requirePageViewById(siteId: string, pageId: string): Promise<SiteAccessDetails & { pageSlug: string }> {
  const details = await requireSiteAccessDetails(siteId);
  const [page] = await db
    .select({ slug: pages.slug })
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.siteId, siteId)))
    .limit(1);
  if (!page) {
    if (can(asAccess(details), "pages.edit")) notFound();
    forbidden(siteId);
  }
  if (!can(asAccess(details), "pages.edit", page.slug)) forbidden(siteId);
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
 * något alls + rollens samlingsmål (menyraderna per samling filtreras på dem).
 * Sajter som inte finns i svaret visar menyn som idag (ägare/redaktör).
 * Används av app/(sv)/admin/layout.tsx → AdminShell.
 */
export async function getCustomRoleNav(user: AuthUser): Promise<Record<string, CustomRoleNavEntry>> {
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
    const out: Record<string, CustomRoleNavEntry> = {};
    for (const row of rows) {
      const access = resolveAccess({
        isAdmin: false,
        membershipRole: "editor",
        customRolePermissions: row.roleId ? row.permissions : {},
      });
      out[row.siteId] = { keys: grantedKeys(access), collections: access?.permissions["collections.edit"] ?? null };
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
// Sajtens utkastläge (fas 1) och samlingar (fas 2) för rollformuläret
// ---------------------------------------------------------------------------

/** sites.draft_mode (false om sajten inte finns). */
export async function readDraftMode(siteId: string): Promise<boolean> {
  const [row] = await db.select({ draftMode: sites.draftMode }).from(sites).where(eq(sites.id, siteId)).limit(1);
  return row?.draftMode === true;
}

/**
 * Sajtens samlingar i menyordning. Används av rollformuläret för valet "bara
 * vissa samlingar" och av lib/actions/roles.ts för att filtrera rollens mål.
 * Kastar vid databasfel — en tom lista här skulle tyst ta bort samlingsmål
 * när en roll sparas.
 */
export async function readCollections(siteId: string): Promise<{ key: string; label: string }[]> {
  const rows = await db
    .select({ key: collections.key, label: collections.label })
    .from(collections)
    .where(eq(collections.siteId, siteId))
    .orderBy(asc(collections.sortOrder), asc(collections.label));
  return rows.map((r) => ({ key: r.key, label: r.label || r.key }));
}
