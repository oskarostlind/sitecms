import Link from "next/link";
import { notFound } from "next/navigation";
import { asc, eq, sql } from "drizzle-orm";
import { Plus, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { memberships, siteRoles, sites, MAX_SITE_ROLES } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import { describePermissions, parsePermissions } from "@/lib/permissions";
import { getT } from "@/lib/ui-lang-server";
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
  const t = await getT();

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
  const errorMessage = roleErrorMessage(t, error);
  const base = `/admin/sites/${siteId}/roller`;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={t("Roller", "Roles")}
        description={t(
          `Bestäm exakt vad en medlem får göra på ${site.name}. Ägare och Redaktör finns alltid; egna roller ger bara det du kryssar i.`,
          `Decide exactly what a member can do on ${site.name}. Owner and Editor are always available; custom roles grant only what you tick.`,
        )}
        actions={
          atLimit ? null : (
            <ButtonLink href={`${base}/ny`} icon={<Plus />}>
              {t("Ny roll", "New role")}
            </ButtonLink>
          )
        }
      />

      <div className="space-y-6">
        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
        {deleted === "1" ? <Alert tone="success">{t("Rollen togs bort.", "The role was deleted.")}</Alert> : null}
        {atLimit ? (
          <Alert tone="info">
            {t(
              `Sajten har ${MAX_SITE_ROLES} roller, som är max. Ta bort en roll som inte används för att skapa en ny.`,
              `The site has ${MAX_SITE_ROLES} roles, which is the maximum. Delete an unused role to create a new one.`,
            )}
          </Alert>
        ) : null}

        <Card>
          <CardHeader>
            <CardTitle>{t("Fasta roller", "Built-in roles")}</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="font-medium text-neutral-900">{t("Ägare", "Owner")}</dt>
                <dd className="mt-0.5 text-neutral-500">
                  {t(
                    "Allt, inklusive inställningar, medlemmar, roller, integration och abonnemang.",
                    "Everything, including settings, members, roles, integration and subscription.",
                  )}
                </dd>
              </div>
              <div className="rounded-lg border border-neutral-200 px-4 py-3">
                <dt className="font-medium text-neutral-900">{t("Redaktör", "Editor")}</dt>
                <dd className="mt-0.5 text-neutral-500">
                  {t(
                    "Allt innehåll, publicering, förfrågningar och trafik — men inga ägarsaker.",
                    "All content, publishing, quote requests and traffic — but none of the owner-only areas.",
                  )}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Egna roller", "Custom roles")}</CardTitle>
            <CardDescription>
              {roles.length === 0
                ? t("Inga egna roller ännu.", "No custom roles yet.")
                : t(
                    `${roles.length} av högst ${MAX_SITE_ROLES}. Ändringar gäller direkt för alla med rollen.`,
                    `${roles.length} of at most ${MAX_SITE_ROLES}. Changes apply immediately to everyone with the role.`,
                  )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {roles.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck />}
                title={t("Skapa en roll", "Create a role")}
                description={t(
                  "T.ex. en skribent som bara får skriva inlägg, eller en säljare som bara ser förfrågningar.",
                  "For example, a writer who can only write posts, or a salesperson who only sees quote requests.",
                )}
                action={
                  <ButtonLink href={`${base}/ny`} icon={<Plus />}>
                    {t("Ny roll", "New role")}
                  </ButtonLink>
                }
                className="py-8"
              />
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>{t("Roll", "Role")}</Th>
                    <Th>{t("Får", "Can")}</Th>
                    <Th className="text-right">{t("Medlemmar", "Members")}</Th>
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
                      <Td className="text-neutral-600">{describePermissions(parsePermissions(role.permissions), t)}</Td>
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
