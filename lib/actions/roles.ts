"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq, gt, isNotNull, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { authTokens, memberships, pages, siteRoles, MAX_SITE_ROLES } from "@/lib/db/schema";
import { requireSiteOwnerWrite } from "@/lib/billing/guard";
import { logActivity } from "@/lib/audit";
import { getT } from "@/lib/ui-lang-server";
import {
  PermissionValidationError,
  describePermissions,
  normalizeRoleDescription,
  normalizeRoleName,
  type PermissionSet,
} from "@/lib/permissions";
import { permissionsFromForm } from "@/lib/permissions/form";
import { readCollections } from "@/lib/permissions/guard";

/**
 * Sajtens egna roller (/admin/sites/[siteId]/roller). Bara ägare/admin —
 * roller är en ägarsak och kan aldrig delas ut via en egen roll.
 * Alla tre går via requireSiteOwnerWrite (ägare + billing-guarden).
 *
 * Rollernas behörigheter läses ur formuläret med permissionsFromForm (bara
 * kända fältnamn) och valideras strikt innan de sparas.
 */

function rolesUrl(siteId: string, params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const q = search.toString();
  return `/admin/sites/${siteId}/roller${q ? `?${q}` : ""}`;
}

function roleUrl(siteId: string, roleId: string, params: Record<string, string | undefined> = {}): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) search.set(key, value);
  const q = search.toString();
  return `/admin/sites/${siteId}/roller/${roleId}${q ? `?${q}` : ""}`;
}

/** Postgres-felkod ur ett drizzle-/drivrutinsfel (kan ligga i `cause`). */
function pgCode(err: unknown): string | null {
  let current: unknown = err;
  for (let i = 0; i < 4 && current && typeof current === "object"; i += 1) {
    const code = (current as { code?: unknown }).code;
    if (typeof code === "string" && /^[0-9A-Z]{5}$/.test(code)) return code;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

type ParsedRole = { name: string; description: string | null; permissions: PermissionSet };

async function parseRoleForm(siteId: string, formData: FormData): Promise<ParsedRole | { error: string; key?: string }> {
  const name = normalizeRoleName(formData.get("name"));
  if (!name) return { error: "invalid-name" };
  const description = normalizeRoleDescription(formData.get("description"));

  const [pageRows, collections] = await Promise.all([
    db.select({ slug: pages.slug }).from(pages).where(eq(pages.siteId, siteId)),
    readCollections(siteId),
  ]);
  try {
    const permissions = permissionsFromForm(formData, {
      pages: pageRows.map((p) => p.slug),
      collections: collections.map((c) => c.key),
    });
    return { name, description, permissions };
  } catch (err) {
    if (err instanceof PermissionValidationError) {
      return { error: err.code === "empty-list" ? "empty-list" : "invalid-permissions", key: err.key };
    }
    throw err;
  }
}

/** Skapa en roll. formData: name, description, perm.*, scope.*, target.* */
export async function createRole(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const parsed = await parseRoleForm(siteId, formData);
  if ("error" in parsed) redirect(`${rolesUrl(siteId)}/ny?error=${parsed.error}${parsed.key ? `&key=${encodeURIComponent(parsed.key)}` : ""}`);

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(siteRoles)
    .where(eq(siteRoles.siteId, siteId));
  if (count >= MAX_SITE_ROLES) redirect(rolesUrl(siteId, { error: "limit" }));

  let roleId: string;
  try {
    const [row] = await db
      .insert(siteRoles)
      .values({ siteId, name: parsed.name, description: parsed.description, permissions: parsed.permissions })
      .returning({ id: siteRoles.id });
    roleId = row.id;
  } catch (err) {
    if (pgCode(err) === "23505") redirect(`${rolesUrl(siteId)}/ny?error=name-taken`);
    throw err;
  }

  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "roles.create",
    detail: t(
      `Skapade rollen ${parsed.name} (${describePermissions(parsed.permissions, t)})`,
      `Created the role ${parsed.name} (${describePermissions(parsed.permissions, t)})`,
    ),
  });

  revalidatePath(rolesUrl(siteId));
  redirect(roleUrl(siteId, roleId, { saved: "created" }));
}

/** Ändra namn, beskrivning och behörigheter. Gäller direkt för alla medlemmar med rollen. */
export async function updateRole(siteId: string, roleId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const [existing] = await db
    .select({ id: siteRoles.id, name: siteRoles.name })
    .from(siteRoles)
    .where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)))
    .limit(1);
  if (!existing) redirect(rolesUrl(siteId, { error: "not-found" }));

  const parsed = await parseRoleForm(siteId, formData);
  if ("error" in parsed) redirect(roleUrl(siteId, roleId, { error: parsed.error, key: parsed.key }));

  try {
    await db
      .update(siteRoles)
      .set({ name: parsed.name, description: parsed.description, permissions: parsed.permissions, updatedAt: new Date() })
      .where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)));
  } catch (err) {
    if (pgCode(err) === "23505") redirect(roleUrl(siteId, roleId, { error: "name-taken" }));
    throw err;
  }

  const t = await getT();
  const summary = describePermissions(parsed.permissions, t);
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "roles.update",
    detail:
      existing.name === parsed.name
        ? t(`Ändrade rollen ${parsed.name} (${summary})`, `Changed the role ${parsed.name} (${summary})`)
        : t(`Ändrade rollen ${existing.name} → ${parsed.name} (${summary})`, `Changed the role ${existing.name} → ${parsed.name} (${summary})`),
  });

  // Menyn för medlemmar med rollen ändras.
  revalidatePath("/admin", "layout");
  redirect(roleUrl(siteId, roleId, { saved: "1" }));
}

/**
 * Radera en roll. Blockeras när någon medlem har rollen eller en väntande
 * inbjudan bär den — ägaren måste flytta medlemmarna först (kontraktet).
 * Den sammansatta främmande nyckeln (ON DELETE NO ACTION) stoppar raderingen
 * även om något hinner ändras mellan kontrollen och DELETE.
 */
export async function deleteRole(siteId: string, roleId: string): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);

  const [existing] = await db
    .select({ id: siteRoles.id, name: siteRoles.name })
    .from(siteRoles)
    .where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)))
    .limit(1);
  if (!existing) redirect(rolesUrl(siteId, { error: "not-found" }));

  const now = new Date();
  const [[{ members }], [{ invites }]] = await Promise.all([
    db
      .select({ members: sql<number>`count(*)::int` })
      .from(memberships)
      .where(and(eq(memberships.siteId, siteId), eq(memberships.customRoleId, roleId))),
    db
      .select({ invites: sql<number>`count(*)::int` })
      .from(authTokens)
      .where(
        and(
          eq(authTokens.siteId, siteId),
          eq(authTokens.customRoleId, roleId),
          eq(authTokens.type, "invite"),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, now),
        ),
      ),
  ]);
  if (members > 0) redirect(roleUrl(siteId, roleId, { error: "in-use" }));
  if (invites > 0) redirect(roleUrl(siteId, roleId, { error: "in-use-invites" }));

  // Förbrukade och utgångna inbjudningar kan aldrig användas igen — släpp deras
  // koppling så att främmande nyckeln inte blockerar. Väntande rörs aldrig
  // (att nolla dem skulle göra mottagaren till redaktör = fler behörigheter).
  await db
    .update(authTokens)
    .set({ customRoleId: null })
    .where(
      and(
        eq(authTokens.siteId, siteId),
        eq(authTokens.customRoleId, roleId),
        or(isNotNull(authTokens.usedAt), lt(authTokens.expiresAt, now)),
      ),
    );

  try {
    await db.delete(siteRoles).where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)));
  } catch (err) {
    if (pgCode(err) === "23503") redirect(roleUrl(siteId, roleId, { error: "in-use" }));
    throw err;
  }

  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "roles.delete",
    detail: t(`Tog bort rollen ${existing.name}`, `Deleted the role ${existing.name}`),
  });

  revalidatePath("/admin", "layout");
  redirect(rolesUrl(siteId, { deleted: "1" }));
}
