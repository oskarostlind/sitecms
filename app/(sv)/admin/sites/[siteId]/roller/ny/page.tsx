import { notFound, redirect } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { pages, siteRoles, sites, MAX_SITE_ROLES } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import { readCollections, readDraftMode } from "@/lib/permissions/guard";
import { createRole } from "@/lib/actions/roles";
import { RoleForm } from "@/components/admin/RoleForm";
import { Alert, PageHeader } from "@/components/ui";
import { roleErrorMessage } from "../errors";

/** /admin/sites/[siteId]/roller/ny — skapa en egen roll. */
export default async function NewRolePage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ error?: string; key?: string }>;
}) {
  const { siteId } = await params;
  await requireSiteOwner(siteId);
  const { error, key } = await searchParams;

  const [site] = await db.select({ id: sites.id, name: sites.name }).from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) notFound();

  const [[{ count }], pageRows, collections, draftMode] = await Promise.all([
    db.select({ count: sql<number>`count(*)::int` }).from(siteRoles).where(eq(siteRoles.siteId, siteId)),
    db
      .select({ slug: pages.slug, title: pages.title })
      .from(pages)
      .where(eq(pages.siteId, siteId))
      .orderBy(asc(pages.sortOrder), asc(pages.title)),
    readCollections(siteId),
    readDraftMode(siteId),
  ]);
  if (count >= MAX_SITE_ROLES) redirect(`/admin/sites/${siteId}/roller?error=limit`);

  const errorMessage = roleErrorMessage(error, key);

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Ny roll"
        description="Ge rollen ett namn och kryssa i vad den får göra. Du väljer roll för varje person under Medlemmar."
        breadcrumbs={[{ label: "Roller", href: `/admin/sites/${siteId}/roller` }, { label: "Ny roll" }]}
      />
      {errorMessage ? (
        <Alert tone="danger" className="mb-6">
          {errorMessage}
        </Alert>
      ) : null}
      <RoleForm
        action={createRole.bind(null, siteId)}
        defaults={{ name: "", description: "", permissions: {} }}
        pages={pageRows}
        collections={collections}
        draftMode={draftMode}
        submitLabel="Skapa rollen"
        errorKey={key}
      />
    </div>
  );
}
