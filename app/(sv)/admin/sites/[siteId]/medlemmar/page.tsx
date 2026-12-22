import Link from "next/link";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { Mail, RotateCw, Trash2, UserPlus, X } from "lucide-react";
import { db } from "@/lib/db";
import { authTokens, memberships, siteRoles, sites, users } from "@/lib/db/schema";
import { requireSiteOwner } from "@/lib/guard";
import {
  changeMemberRole,
  inviteMember,
  removeMember,
  resendInvite,
  revokeInvite,
} from "@/lib/actions/members";
import { roleChoiceValue, roleDisplayName } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/format";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Select,
  SubmitButton,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

type RoleOption = { id: string; name: string };

/** Rollväljaren i inbjudan och rollbyte: Redaktör, Ägare och sajtens egna roller. */
function RoleOptions({ roles, t }: { roles: RoleOption[]; t: T }) {
  return (
    <>
      <option value="editor">{t("Redaktör", "Editor")}</option>
      <option value="owner">{t("Ägare", "Owner")}</option>
      {roles.length > 0 ? (
        <optgroup label={t("Egna roller", "Custom roles")}>
          {roles.map((r) => (
            <option key={r.id} value={roleChoiceValue({ role: "editor", customRoleId: r.id })}>
              {r.name}
            </option>
          ))}
        </optgroup>
      ) : null}
    </>
  );
}

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i en e-postadress.", "Enter an email address."),
  "invalid-email": tx("Ange en giltig e-postadress.", "Enter a valid email address."),
  "invalid-role": tx("Välj en roll. Rollen kan ha tagits bort — ladda om sidan.", "Choose a role. The role may have been deleted — reload the page."),
  "already-member": tx("Den adressen är redan medlem på sajten.", "That address is already a member of the site."),
  "site-not-found": tx("Hittade inte sajten.", "Couldn't find the site."),
  "invite-not-found": tx(
    "Inbjudan finns inte längre — den kan redan ha accepterats, återkallats eller gått ut.",
    "The invitation no longer exists — it may already have been accepted, revoked or expired.",
  ),
  "member-not-found": tx("Hittade inte medlemmen.", "Couldn't find the member."),
  "hobby-solo": tx(
    "Gratisnivån Hobby gäller när du är ensam på sajten. Välj planen Solo under Abonnemang för att bjuda in någon.",
    "The free Hobby tier applies when you are the only one on the site. Choose the Solo plan under Subscription to invite someone.",
  ),
  "last-owner": tx("Sajten måste ha minst en ägare. Gör någon annan till ägare först.", "The site must have at least one owner. Make someone else an owner first."),
};

export default async function SiteMembersPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{
    error?: string;
    email?: string;
    invited?: string;
    resent?: string;
    mailFailed?: string;
    revoked?: string;
    removed?: string;
    roleChanged?: string;
  }>;
}) {
  const { siteId } = await params;
  const user = await requireSiteOwner(siteId);
  const { error, email, invited, resent, mailFailed, revoked, removed, roleChanged } = await searchParams;

  const [site] = await db.select().from(sites).where(eq(sites.id, siteId)).limit(1);
  if (!site) notFound();
  const t = await getT();

  const [members, pending, roles] = await Promise.all([
    db
      .select({
        id: memberships.id,
        role: memberships.role,
        customRoleId: memberships.customRoleId,
        customRoleName: siteRoles.name,
        createdAt: memberships.createdAt,
        userId: users.id,
        name: users.name,
        email: users.email,
        emailVerifiedAt: users.emailVerifiedAt,
      })
      .from(memberships)
      .innerJoin(users, eq(memberships.userId, users.id))
      .leftJoin(siteRoles, and(eq(siteRoles.id, memberships.customRoleId), eq(siteRoles.siteId, memberships.siteId)))
      .where(eq(memberships.siteId, siteId))
      .orderBy(asc(memberships.createdAt)),
    db
      .select({
        id: authTokens.id,
        email: authTokens.email,
        role: authTokens.membershipRole,
        customRoleName: siteRoles.name,
        createdAt: authTokens.createdAt,
        expiresAt: authTokens.expiresAt,
        invitedByName: users.name,
      })
      .from(authTokens)
      .leftJoin(users, eq(authTokens.invitedByUserId, users.id))
      .leftJoin(siteRoles, and(eq(siteRoles.id, authTokens.customRoleId), eq(siteRoles.siteId, authTokens.siteId)))
      .where(
        and(
          eq(authTokens.type, "invite"),
          eq(authTokens.siteId, siteId),
          isNull(authTokens.usedAt),
          gt(authTokens.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(authTokens.createdAt)),
    db
      .select({ id: siteRoles.id, name: siteRoles.name })
      .from(siteRoles)
      .where(eq(siteRoles.siteId, siteId))
      .orderBy(sql`lower(${siteRoles.name})`),
  ]);

  const ownerCount = members.filter((m) => m.role === "owner").length;
  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={t("Medlemmar", "Members")}
        description={
          <>
            {t(
              `Vilka som kan logga in och arbeta med ${site.name}. Ägare hanterar inställningar, integration och medlemmar; redaktörer redigerar och publicerar allt innehåll. Vill du begränsa vad någon får göra kan du skapa`,
              `Who can sign in and work on ${site.name}. Owners manage settings, integration and members; editors edit and publish all content. To limit what someone can do, you can create`,
            )}{" "}
            <Link
              href={`/admin/sites/${siteId}/roller`}
              className="font-medium text-brand-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
            >
              {t("egna roller", "custom roles")}
            </Link>
            .
          </>
        }
      />

      <div className="space-y-6">
        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
        {invited ? (
          mailFailed ? (
            <Alert tone="warning" title={t("Inbjudan skapad, men mejlet kunde inte skickas", "Invitation created, but the email couldn't be sent")}>
              {t(
                `Inbjudan till ${invited} finns under Väntande inbjudningar. Försök skicka om den om en stund.`,
                `The invitation to ${invited} is listed under Pending invitations. Try resending it in a little while.`,
              )}
            </Alert>
          ) : (
            <Alert tone="success">
              {t(`Inbjudan skickad till ${invited}. Den gäller i 7 dagar.`, `Invitation sent to ${invited}. It is valid for 7 days.`)}
            </Alert>
          )
        ) : null}
        {resent ? (
          mailFailed ? (
            <Alert tone="warning">
              {t(`Mejlet till ${resent} kunde inte skickas. Försök igen om en stund.`, `The email to ${resent} couldn't be sent. Try again in a little while.`)}
            </Alert>
          ) : (
            <Alert tone="success">
              {t(`Ny inbjudan skickad till ${resent}. Den tidigare länken slutade fungera.`, `New invitation sent to ${resent}. The previous link has stopped working.`)}
            </Alert>
          )
        ) : null}
        {revoked === "1" ? <Alert tone="success">{t("Inbjudan återkallades — länken fungerar inte längre.", "The invitation was revoked — the link no longer works.")}</Alert> : null}
        {removed === "1" ? <Alert tone="success">{t("Medlemmen togs bort från sajten.", "The member was removed from the site.")}</Alert> : null}
        {roleChanged === "1" ? <Alert tone="success">{t("Rollen har ändrats.", "The role has been changed.")}</Alert> : null}

        <Card>
          <CardHeader>
            <CardTitle>{t("Bjud in", "Invite")}</CardTitle>
            <CardDescription>
              {t(
                "Vi skickar ett mejl med en länk. Den som bjuds in väljer namn och lösenord när hen accepterar — har hen redan ett konto loggar hen bara in.",
                "We send an email with a link. The person invited chooses a name and password when accepting — if they already have an account, they just sign in.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form action={inviteMember.bind(null, siteId)} className="flex flex-wrap items-end gap-3">
              <Field htmlFor="invite-email" label={t("E-post", "Email")} className="min-w-[220px] flex-1">
                <Input
                  id="invite-email"
                  name="email"
                  type="email"
                  required
                  autoComplete="off"
                  defaultValue={error ? (email ?? "") : ""}
                  placeholder={t("namn@exempel.se", "name@example.com")}
                />
              </Field>
              <Field htmlFor="invite-role" label={t("Roll", "Role")} className="w-48">
                <Select id="invite-role" name="role" defaultValue="editor">
                  <RoleOptions roles={roles} t={t} />
                </Select>
              </Field>
              <SubmitButton icon={<UserPlus />} pendingText={t("Skickar…", "Sending…")}>
                {t("Skicka inbjudan", "Send invitation")}
              </SubmitButton>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Medlemmar", "Members")}</CardTitle>
            <CardDescription>
              {members.length === 1
                ? t("1 person har åtkomst.", "1 person has access.")
                : t(`${members.length} personer har åtkomst.`, `${members.length} people have access.`)}
              {user.role === "admin"
                ? t(" Som administratör har du åtkomst till alla sajter även utan medlemskap.", " As an administrator you have access to all sites, even without membership.")
                : ""}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("Inga medlemmar ännu.", "No members yet.")}</p>
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>{t("Namn", "Name")}</Th>
                    <Th>{t("Roll", "Role")}</Th>
                    <Th>{t("Medlem sedan", "Member since")}</Th>
                    <Th />
                  </Tr>
                </Thead>
                <Tbody>
                  {members.map((m) => {
                    const isSelf = m.userId === user.id;
                    const isLastOwner = m.role === "owner" && ownerCount <= 1;
                    return (
                      <Tr key={m.id}>
                        <Td>
                          <div className="flex items-center gap-2.5">
                            <Avatar name={m.name || m.email} size={28} />
                            <div className="min-w-0">
                              <p className="truncate text-neutral-900">
                                {m.name}
                                {isSelf ? <span className="ml-1.5 text-xs text-neutral-400">{t("(du)", "(you)")}</span> : null}
                              </p>
                              <p className="truncate text-xs text-neutral-500">{m.email}</p>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          {isLastOwner ? (
                            <Badge tone="brand" title={t("Sajten måste ha minst en ägare", "The site must have at least one owner")}>
                              {t("Ägare", "Owner")}
                            </Badge>
                          ) : (
                            <form action={changeMemberRole.bind(null, siteId, m.id)} className="flex items-center gap-2">
                              <label htmlFor={`role-${m.id}`} className="sr-only">
                                {t("Roll för", "Role for")} {m.name}
                              </label>
                              <Select
                                id={`role-${m.id}`}
                                name="role"
                                defaultValue={roleChoiceValue({
                                  role: m.role,
                                  customRoleId: m.role === "editor" && m.customRoleName ? m.customRoleId : null,
                                })}
                                wrapperClassName="w-44"
                                className="h-8 text-sm"
                              >
                                <RoleOptions roles={roles} t={t} />
                              </Select>
                              <SubmitButton size="sm" variant="secondary" pendingText={t("Sparar…", "Saving…")}>
                                {t("Spara", "Save")}
                              </SubmitButton>
                            </form>
                          )}
                        </Td>
                        <Td className="whitespace-nowrap text-neutral-500">{formatDate(m.createdAt, t.lang)}</Td>
                        <Td className="text-right">
                          {isLastOwner ? (
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              className="px-2.5"
                              icon={<Trash2 />}
                              disabled
                              aria-label={t("Ta bort", "Remove")}
                              title={t("Sista ägaren kan inte tas bort", "The last owner can't be removed")}
                            >
                              <span className="sr-only">{t("Ta bort", "Remove")}</span>
                            </Button>
                          ) : (
                            <form action={removeMember.bind(null, siteId, m.id)}>
                              <ConfirmButton
                                variant="danger"
                                size="sm"
                                className="px-2.5"
                                icon={<Trash2 />}
                                aria-label={isSelf ? t("Lämna sajten", "Leave the site") : t(`Ta bort ${m.name}`, `Remove ${m.name}`)}
                                title={isSelf ? t("Lämna sajten", "Leave the site") : t("Ta bort från sajten", "Remove from the site")}
                                confirmText={
                                  isSelf
                                    ? t(`Lämna ${site.name}? Du förlorar åtkomsten till sajten.`, `Leave ${site.name}? You will lose access to the site.`)
                                    : t(
                                        `Ta bort ${m.name} från ${site.name}? Kontot finns kvar men förlorar åtkomsten till sajten.`,
                                        `Remove ${m.name} from ${site.name}? The account remains but loses access to the site.`,
                                      )
                                }
                              >
                                <span className="sr-only">{isSelf ? t("Lämna sajten", "Leave the site") : t("Ta bort", "Remove")}</span>
                              </ConfirmButton>
                            </form>
                          )}
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("Väntande inbjudningar", "Pending invitations")}</CardTitle>
            <CardDescription>
              {t(
                "Inbjudningar som inte har accepterats ännu. De slutar gälla efter 7 dagar.",
                "Invitations that haven't been accepted yet. They expire after 7 days.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pending.length === 0 ? (
              <EmptyState
                icon={<Mail />}
                title={t("Inga väntande inbjudningar", "No pending invitations")}
                description={t("Bjud in en kund eller kollega med formuläret ovan.", "Invite a customer or colleague using the form above.")}
                className="py-8"
              />
            ) : (
              <Table>
                <Thead>
                  <Tr hover={false}>
                    <Th>{t("E-post", "Email")}</Th>
                    <Th>{t("Roll", "Role")}</Th>
                    <Th>{t("Skickad", "Sent")}</Th>
                    <Th>{t("Går ut", "Expires")}</Th>
                    <Th />
                  </Tr>
                </Thead>
                <Tbody>
                  {pending.map((p) => (
                    <Tr key={p.id}>
                      <Td>
                        <p className="truncate text-neutral-900">{p.email}</p>
                        {p.invitedByName ? (
                          <p className="truncate text-xs text-neutral-500">{t("av", "by")} {p.invitedByName}</p>
                        ) : null}
                      </Td>
                      <Td>
                        <Badge tone={p.role === "owner" ? "brand" : "neutral"}>
                          {roleDisplayName(p.role ?? "editor", p.customRoleName, t)}
                        </Badge>
                      </Td>
                      <Td className="whitespace-nowrap text-neutral-500">{formatDateTime(p.createdAt, t.lang)}</Td>
                      <Td className="whitespace-nowrap text-neutral-500">{formatDate(p.expiresAt, t.lang)}</Td>
                      <Td>
                        <div className="flex flex-nowrap justify-end gap-1.5 whitespace-nowrap">
                          <form action={resendInvite.bind(null, siteId, p.id)}>
                            <SubmitButton
                              variant="secondary"
                              size="sm"
                              className="px-2.5"
                              icon={<RotateCw />}
                              aria-label={t(`Skicka om inbjudan till ${p.email}`, `Resend invitation to ${p.email}`)}
                              title={t("Skicka om", "Resend")}
                            >
                              <span className="sr-only">{t("Skicka om", "Resend")}</span>
                            </SubmitButton>
                          </form>
                          <form action={revokeInvite.bind(null, siteId, p.id)}>
                            <ConfirmButton
                              variant="danger"
                              size="sm"
                              className="px-2.5"
                              icon={<X />}
                              aria-label={t(`Återkalla inbjudan till ${p.email}`, `Revoke invitation to ${p.email}`)}
                              title={t("Återkalla", "Revoke")}
                              confirmText={t(
                                `Återkalla inbjudan till ${p.email}? Länken i mejlet slutar fungera.`,
                                `Revoke the invitation to ${p.email}? The link in the email will stop working.`,
                              )}
                            >
                              <span className="sr-only">{t("Återkalla", "Revoke")}</span>
                            </ConfirmButton>
                          </form>
                        </div>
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
