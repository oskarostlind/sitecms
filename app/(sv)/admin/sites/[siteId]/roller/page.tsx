import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { Plus, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { memberships, siteRoles, sites, MAX_SITE_ROLES } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import { describePermissions, parsePermissions } from "@/lib/permissions";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";
import { roleErrorMessage } from "./errors";

/** /admin/sites/[siteId]/roller — sajtens egna roller (bara ägare/admin). */
export default async function SiteRolesPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const { siteId } = await params;
  await requireSiteOwner(siteId);
  const { error, deleted } = await searchParams;

  const [site] = await db.select({ id: sites.id, name: sites.name }).from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) notFound();

  const roles = await db
    .select({
      id: siteRoles.id,
      name: siteRoles.name,
      description: siteRoles.description,
      permissions: siteRoles.permissions,
      members: sql<number>`(select count(*)::int from ${memberships} where ${memberships.customRoleId} = ${siteRoles.id} and ${memberships.siteId} = ${siteRoles.siteId})`,
    })
    .from(siteRoles)
    .where(eq(siteRoles.siteId, siteId))
    .orderBy(sql`lower(${siteRoles.name})`, asc(siteRoles.createdAt));

  const atLimit = roles.length >= MAX_SITE_ROLES;
  const errorMessage = roleErrorMessage(error);
  const base = `/admin/sites/${siteId}/roller`;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Roller"
        description={`Bestäm exakt vad en medlem får göra på ${site.name}. Ägare och Redaktör finns alltid; egna roller ger bara det du kryssar i.`}
        actions={
          atLimit ? null : (
            <ButtonLink href={`${base}/ny`} icon={<Plus />}>
              Ny roll
            </ButtonLink>
          )
        }
      />

      <div className="space-y-6">
        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
        {deleted === "1" ? <Alert tone="success">Rollen togs bort.</Alert> : null}
        {atLimit ? (
          <Alert tone="info">Sajten har {MAX_SITE_ROLES} roller, som är max. Ta bort en roll som inte används för att skapa en ny.</Alert>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>Fasta roller</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="font-medium text-neutral-900">Ägare</dt>
                <dd className="mt-0.5 text-neutral-500">Allt, inklusive inställningar, medlemmar, roller, integration och abonnemang.</dd>
              </div>
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="font-medium text-neutral-900">Redaktör</dt>
                <dd className="mt-0.5 text-neutral-500">Allt innehåll, publicering, förfrågningar och trafik — men inga ägarsaker.</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Egna roller</CardTitle>
            <CardDescription>
              {roles.length === 0
                ? "Inga egna roller ännu."
                : `${roles.length} av högst ${MAX_SITE_ROLES}. Ändringar gäller direkt för alla med rollen.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {roles.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck />}
                title="Skapa en roll"
                description="T.ex. en skribent som bara får skriva inlägg, eller en säljare som bara ser förfrågningar."
                action={
                  <ButtonLink href={`${base}/ny`} icon={<Plus />}>
                    Ny roll
                  </ButtonLink>
                }
                className="py-8"
              />
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>Roll</Th>
                    <Th>Får</Th>
                    <Th className="text-right">Medlemmar</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {roles.map((role) => (
                    <Tr key={role.id}>
                      <Td>
                        <Link
                          href={`${base}/${role.id}`}
                          className="font-medium text-neutral-900 underline-offset-2 hover:text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
                        >
                          {role.name}
                        </Link>
                        {role.description ? <p className="mt-0.5 line-clamp-2 text-xs text-neutral-500">{role.description}</p> : null}
                      </Td>
                      <Td className="text-neutral-600">{describePermissions(parsePermissions(role.permissions))}</Td>
                      <Td className="text-right">
                        <Badge tone={role.members > 0 ? "brand" : "neutral"}>{role.members}</Badge>
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
