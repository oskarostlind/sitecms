import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import { Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { authTokens, memberships, pages, siteRoles, users } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import { readCollections, readDraftMode } from "@/lib/permissions/guard";
import { parsePermissions, publishWarning } from "@/lib/permissions";
import { deleteRole, updateRole } from "@/lib/actions/roles";
import { RoleForm } from "@/components/admin/RoleForm";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { Alert, Button, Card, CardContent, CardDescription, CardHeader, CardTitle, PageHeader } from "@/components/ui";
import { roleErrorMessage } from "../errors";

/** /admin/sites/[siteId]/roller/[roleId] — redigera eller ta bort en egen roll. */
export default async function EditRolePage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; roleId: string }>;
  searchParams: Promise<{ error?: string; key?: string; saved?: string }>;
}) {
  const { siteId, roleId } = await params;
  await requireSiteOwner(siteId);
  const { error, key, saved } = await searchParams;

  // Villkoret site_id = siteId: en roll från en annan sajt finns inte här.
  const isUuid = /^[0-9a-f-]{36}$/i.test(roleId);
  const [role] = isUuid
    ? await db
        .select()
        .from(siteRoles)
        .where(and(eq(siteRoles.id, roleId), eq(siteRoles.siteId, siteId)))
        .limit(1)
    : [];
  if (!role) notFound();

  const [holders, pendingInvites, pageRows, collections, draftMode] = await Promise.all([
    db
      .select({ id: memberships.id, name: users.name, email: users.email })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .where(and(eq(memberships.siteId, siteId), eq(memberships.customRoleId, roleId)))
      .orderBy(asc(users.name)),
    db
      .select({ id: authTokens.id, email: authTokens.email })
      .from(authTokens)
      .where(
        and(
          eq(authTokens.siteId, siteId),
          eq(authTokens.customRoleId, roleId),
          eq(authTokens.type, "invite"),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, new Date()),
        ),
      ),
    db
      .select({ slug: pages.slug, title: pages.title })
      .from(pages)
      .where(eq(pages.siteId, siteId))
      .orderBy(asc(pages.sortOrder), asc(pages.title)),
    readCollections(siteId),
    readDraftMode(siteId),
  ]);

  const permissions = parsePermissions(role.permissions);
  const errorMessage = roleErrorMessage(error, key);
  const inUse = holders.length > 0 || pendingInvites.length > 0;
  const membersHref = `/admin/sites/${siteId}/medlemmar`;

  return (
    <div className="max-w-3xl">
      <PageHeader
        title={role.name}
        description={role.description ?? "Egen roll. Ändringar gäller direkt för alla som har rollen."}
        breadcrumbs={[{ label: "Roller", href: `/admin/sites/${siteId}/roller` }, { label: role.name }]}
      />

      <div className="mb-6 space-y-4">
        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
        {saved === "created" ? (
          <Alert tone="success">
            Rollen är skapad. Ge den till någon under{" "}
            <Link href={membersHref} className="font-medium underline underline-offset-2 hover:no-underline">
              Medlemmar
            </Link>
            .
          </Alert>
        ) : saved === "1" ? (
          <Alert tone="success">Rollen är sparad och gäller direkt.</Alert>
        ) : null}
        {publishWarning(permissions, draftMode) ? (
          <Alert tone="warning" title="Rollen kan inte spara något just nu">
            Rollen får redigera men inte publicera, och sajten har inte utkastläge — där sparas allt direkt på sajten.
            Kryssa i &quot;Publicera&quot; eller slå på utkastläge under Inställningar.
          </Alert>
        ) : null}
      </div>

      <RoleForm
        action={updateRole.bind(null, siteId, roleId)}
        defaults={{ name: role.name, description: role.description ?? "", permissions }}
        pages={pageRows}
        collections={collections}
        draftMode={draftMode}
        submitLabel="Spara rollen"
        errorKey={key}
      />

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Vem har rollen</CardTitle>
          <CardDescription>
            {holders.length === 0 ? "Ingen medlem har rollen." : `${holders.length} ${holders.length === 1 ? "medlem" : "medlemmar"}.`}
            {pendingInvites.length > 0
              ? ` ${pendingInvites.length} ${pendingInvites.length === 1 ? "väntande inbjudan" : "väntande inbjudningar"}.`
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {holders.length > 0 || pendingInvites.length > 0 ? (
            <ul className="divide-y divide-neutral-100 text-sm">
              {holders.map((h) => (
                <li key={h.id} className="py-2 first:pt-0">
                  <span className="text-neutral-900">{h.name}</span>{" "}
                  <span className="text-neutral-500">{h.email}</span>
                </li>
              ))}
              {pendingInvites.map((p) => (
                <li key={p.id} className="py-2 first:pt-0">
                  <span className="text-neutral-900">{p.email}</span>{" "}
                  <span className="text-neutral-500">(väntande inbjudan)</span>
                </li>
              ))}
            </ul>
          ) : null}

          {inUse ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button type="button" variant="danger" icon={<Trash2 />} disabled title="Rollen används">
                Ta bort rollen
              </Button>
              <p className="text-sm text-neutral-500">
                Rollen används. Ge medlemmarna en annan roll{pendingInvites.length > 0 ? " och återkalla inbjudningarna" : ""} under{" "}
                <Link href={membersHref} className="font-medium text-brand-700 underline-offset-2 hover:underline">
                  Medlemmar
                </Link>{" "}
                först.
              </p>
            </div>
          ) : (
            <form action={deleteRole.bind(null, siteId, roleId)}>
              <ConfirmButton icon={<Trash2 />} confirmText={`Ta bort rollen ${role.name}? Det går inte att ångra.`}>
                Ta bort rollen
              </ConfirmButton>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
