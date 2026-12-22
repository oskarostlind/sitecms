import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { sites, users } from "@/lib/db/schema";
import { auth, googleAuthEnabled } from "@/lib/auth";
import { peekToken } from "@/lib/tokens";
import {
  acceptInviteAction,
  acceptInviteWithPasswordAction,
  switchAccountForInviteAction,
} from "@/lib/actions/members";
import { findSiteRole } from "@/lib/account-flows";
import { roleDisplayName } from "@/lib/permissions";
import { AuthLink, AuthShell, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, Badge, ButtonLink, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Inbjudan", "Invitation"), robots: NOINDEX };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i namn och lösenord.", "Enter your name and password."),
  "name-long": tx("Namnet får vara högst 120 tecken.", "The name can be at most 120 characters."),
  short: tx("Lösenordet måste vara minst 10 tecken.", "The password must be at least 10 characters."),
};

/**
 * /invite?token=… — länken i inbjudningsmejlet.
 *
 * - Konto utan lösenord (nyinbjuden) och inte inloggad: välj namn + lösenord → Acceptera.
 * - Konto med lösenord, inte inloggad: "Logga in för att acceptera" (tillbaka hit efteråt).
 * - Inloggad som rätt konto: knappen Acceptera.
 * - Inloggad som fel konto: meddelande + logga ut och byt konto.
 */
export default async function InvitePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const t = await getT();
  const { token, error } = await searchParams;
  const invite = token && error !== "invalid" ? await peekToken(token, "invite") : null;

  const [site] = invite?.siteId
    ? await db.select({ id: sites.id, name: sites.name }).from(sites).where(eq(sites.id, invite.siteId)).limit(1)
    : [];
  const [invitedUser] = invite
    ? await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          passwordHash: users.passwordHash,
          emailVerifiedAt: users.emailVerifiedAt,
        })
        .from(users)
        .where(eq(users.id, invite.userId))
        .limit(1)
    : [];

  if (!invite || !token || !site || !invitedUser) {
    return (
      <AuthShell
        title={t("Inbjudan fungerar inte", "The invitation does not work")}
        description={t("Länken är ogiltig, har redan använts, har återkallats eller har gått ut (inbjudningar gäller i 7 dagar).", "The link is invalid, has already been used, has been revoked or has expired (invitations are valid for 7 days).")}
        footer={
          <p className="text-neutral-600">
            {t("Har du redan accepterat?", "Already accepted?")} <AuthLink href="/login">{t("Logga in", "Log in")}</AuthLink>
          </p>
        }
      >
        <Alert tone="warning">{t("Be den som bjöd in dig att skicka en ny inbjudan.", "Ask the person who invited you to send a new invitation.")}</Alert>
      </AuthShell>
    );
  }

  const [inviter] = invite.invitedByUserId
    ? await db.select({ name: users.name }).from(users).where(eq(users.id, invite.invitedByUserId)).limit(1)
    : [];
  const inviterName = inviter?.name || t("Sajtens ägare", "The site owner");
  const role = invite.membershipRole ?? "editor";
  // Fas 4: egen roll — slås upp med villkoret att den tillhör inbjudans sajt.
  const customRole = role === "editor" && invite.customRoleId ? await findSiteRole(site.id, invite.customRoleId) : null;
  const errorMessage = error && error !== "wrong-account" ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;
  const invitePath = `/invite?token=${encodeURIComponent(token)}`;

  const session = await auth();
  const sessionUserId = session?.user?.id ?? null;
  const isRightAccount = sessionUserId === invitedUser.id;
  const isWrongAccount = Boolean(sessionUserId) && !isRightAccount;

  const summary = (
    <div className="mb-5 rounded-2xl border border-neutral-200 bg-neutral-50 p-4 text-sm">
      <p className="text-neutral-600">
        <span className="font-medium text-neutral-900">{inviterName}</span> {t("har bjudit in", "has invited")}{" "}
        <span className="font-medium text-neutral-900">{invite.email}</span> {t("till", "to")}
      </p>
      <p className="mt-1 text-base font-semibold text-neutral-900">{site.name}</p>
      <p className="mt-2 flex items-center gap-2 text-neutral-600">
        {t("Roll:", "Role:")} <Badge tone={role === "owner" ? "brand" : "neutral"}>{roleDisplayName(role, customRole?.name, t)}</Badge>
      </p>
      {customRole?.description ? <p className="mt-1.5 text-xs text-neutral-500">{customRole.description}</p> : null}
    </div>
  );

  if (isWrongAccount) {
    return (
      <AuthShell title={t(`Inbjudan till ${site.name}`, `Invitation to ${site.name}`)}>
        {summary}
        <div className="space-y-4">
          <Alert tone="warning" title={t("Du är inloggad med ett annat konto", "You are logged in with a different account")}>
            {t("Du är inloggad som", "You are logged in as")} <strong className="font-semibold">{session?.user?.email}</strong>
            {t(", men inbjudan gäller", ", but the invitation is for")} <strong className="font-semibold">{invite.email}</strong>.{" "}
            {t("Logga ut och logga in med rätt konto för att acceptera.", "Log out and log in with the right account to accept.")}
          </Alert>
          <form action={switchAccountForInviteAction}>
            <input type="hidden" name="token" value={token} />
            <SubmitButton variant="secondary" className="w-full rounded-full!" pendingText={t("Loggar ut…", "Logging out…")}>
              {t("Logga ut och byt konto", "Log out and switch account")}
            </SubmitButton>
          </form>
        </div>
      </AuthShell>
    );
  }

  if (isRightAccount) {
    return (
      <AuthShell title={t(`Inbjudan till ${site.name}`, `Invitation to ${site.name}`)} description={t("Acceptera för att få åtkomst till sajten.", "Accept to get access to the site.")}>
        {summary}
        <form action={acceptInviteAction}>
          <input type="hidden" name="token" value={token} />
          <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Accepterar…", "Accepting…")}>
            {t("Acceptera", "Accept")}
          </SubmitButton>
        </form>
      </AuthShell>
    );
  }

  // Bekräftat konto med lösenord → logga in. Saknas lösenord (nyinbjuden)
  // eller är kontot obekräftat → välj namn + lösenord direkt här.
  if (invitedUser.passwordHash && invitedUser.emailVerifiedAt) {
    return (
      <AuthShell
        title={t(`Inbjudan till ${site.name}`, `Invitation to ${site.name}`)}
        description={t("Du har redan ett konto. Logga in för att acceptera inbjudan.", "You already have an account. Log in to accept the invitation.")}
        footer={
          <p className="text-neutral-600">
            {t("Glömt lösenordet?", "Forgot your password?")} <AuthLink href="/forgot">{t("Välj ett nytt", "Choose a new one")}</AuthLink>
          </p>
        }
      >
        {summary}
        <ButtonLink
          href={`/login?callbackUrl=${encodeURIComponent(invitePath)}&email=${encodeURIComponent(invite.email)}`}
          size="lg"
          className="w-full rounded-full!"
        >
          {t("Logga in för att acceptera", "Log in to accept")}
        </ButtonLink>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t(`Inbjudan till ${site.name}`, `Invitation to ${site.name}`)}
      description={t("Välj namn och lösenord för ditt konto, så kommer du direkt till sajten.", "Choose a name and password for your account and you will go straight to the site.")}
      footer={
        googleAuthEnabled ? (
          <p className="text-neutral-600">
            {t("Vill du hellre använda Google?", "Would you rather use Google?")}{" "}
            <AuthLink href={`/login?callbackUrl=${encodeURIComponent(invitePath)}`}>{t("Logga in med Google", "Log in with Google")}</AuthLink>
          </p>
        ) : undefined
      }
    >
      {summary}
      <form action={acceptInviteWithPasswordAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <input type="email" name="username" autoComplete="username" value={invite.email} readOnly hidden />

        <Field htmlFor="name" label={t("Namn", "Name")}>
          <Input
            className={authInputClassName}
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            defaultValue={invitedUser.name}
          />
        </Field>

        <Field htmlFor="password" label={t("Lösenord", "Password")} hint={t("Minst 10 tecken.", "At least 10 characters.")}>
          <Input
            className={authInputClassName}
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
            aria-describedby="password-hint"
          />
        </Field>

        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}

        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Accepterar…", "Accepting…")}>
          {t("Acceptera", "Accept")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
