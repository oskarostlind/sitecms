import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { requireUser } from "@/lib/guard";
import { changePasswordAction, closeAccountAction } from "@/lib/actions/account";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { formatDate } from "@/lib/format";
import {
  Alert,
  Avatar,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  SubmitButton,
} from "@/components/ui";
import { LanguageSwitch } from "@/components/ui/LanguageSwitch";
import { buttonClassName } from "@/components/ui/Button";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

const ROLE_LABELS: Record<"admin" | "customer", UiText> = {
  admin: tx("Administratör", "Administrator"),
  customer: tx("Kund", "Customer"),
};

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i alla fält.", "Fill in all fields."),
  short: tx("Det nya lösenordet måste vara minst 10 tecken.", "The new password must be at least 10 characters."),
  mismatch: tx("De nya lösenorden stämmer inte överens.", "The new passwords do not match."),
  "wrong-current": tx("Nuvarande lösenord är felaktigt.", "The current password is incorrect."),
  unknown: tx("Kunde inte hitta ditt konto. Försök logga in igen.", "Could not find your account. Try logging in again."),
  "confirm-email": tx("Skriv din e-postadress exakt för att bekräfta att kontot ska avslutas.", "Type your email address exactly to confirm that the account should be closed."),
  "last-owner": tx("Du är ensam ägare till minst en sajt. Lägg till en annan ägare eller ta bort sajten först.", "You are the only owner of at least one site. Add another owner or delete the site first."),
  "last-admin": tx("Du är den sista administratören och kan inte avsluta kontot.", "You are the last administrator and cannot close the account."),
  "billing-cancel": tx("Ditt abonnemang kunde inte avslutas just nu, så kontot har inte tagits bort. Försök igen om en stund.", "Your subscription could not be cancelled right now, so the account has not been deleted. Try again in a moment."),
};

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string }>;
}) {
  const t = await getT();
  const { error, success } = await searchParams;
  const user = await requireUser();
  const [dbUser] = await db
    .select({ emailVerifiedAt: users.emailVerifiedAt, passwordHash: users.passwordHash })
    .from(users)
    .where(eq(users.id, user.id))
    .limit(1);
  const hasPassword = Boolean(dbUser?.passwordHash);
  const emailVerifiedAt = dbUser?.emailVerifiedAt ?? null;

  const errorMessage = error
    ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again."))
    : null;

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t("Mitt konto", "My account")} description={t("Din kontoinformation och lösenord.", "Your account details and password.")} />

      <Card>
        <CardHeader>
          <CardTitle>{t("Kontoinformation", "Account details")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-4">
            <Avatar name={user.name || user.email} size={48} />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-neutral-900">{user.name}</p>
              <p className="truncate text-sm text-neutral-500">{user.email}</p>
            </div>
          </div>
          <dl className="mt-4 divide-y divide-neutral-100 border-t border-neutral-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-neutral-500">{t("Roll", "Role")}</dt>
              <dd>
                <Badge tone={user.role === "admin" ? "brand" : "neutral"}>{t(ROLE_LABELS[user.role])}</Badge>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-neutral-500">{t("E-post", "Email")}</dt>
              <dd>
                {emailVerifiedAt ? (
                  <Badge tone="success" dot title={t(`Bekräftad ${formatDate(emailVerifiedAt)}`, `Confirmed ${formatDate(emailVerifiedAt, "en")}`)}>
                    {t("Bekräftad", "Confirmed")}
                  </Badge>
                ) : (
                  <Badge tone="warning" dot>
                    {t("Ej bekräftad", "Not confirmed")}
                  </Badge>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-4 pt-3">
              <dt className="text-neutral-500">{t("Lösenord", "Password")}</dt>
              <dd className="text-neutral-700">{hasPassword ? t("Valt", "Set") : t("Inget lösenord ännu", "No password yet")}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{hasPassword ? t("Byt lösenord", "Change password") : t("Välj ett lösenord", "Choose a password")}</CardTitle>
          <CardDescription>
            {hasPassword
              ? t("Ange ditt nuvarande lösenord och ditt nya lösenord.", "Enter your current password and your new password.")
              : t(
                  "Du loggar in med Google eller via en inbjudan. Välj ett lösenord om du även vill kunna logga in med e-post och lösenord.",
                  "You log in with Google or via an invitation. Choose a password if you also want to be able to log in with email and password.",
                )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={changePasswordAction} className="space-y-4">
            <input type="email" name="username" autoComplete="username" value={user.email} readOnly hidden />
            {hasPassword ? (
              <Field htmlFor="currentPassword" label={t("Nuvarande lösenord", "Current password")} required>
                <Input
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </Field>
            ) : (
              // lib/actions/account.ts godtar valfritt "nuvarande lösenord" när kontot saknar lösenord.
              <input type="hidden" name="currentPassword" value="-" />
            )}

            <Field htmlFor="newPassword" label={t("Nytt lösenord", "New password")} required hint={t("Minst 10 tecken.", "At least 10 characters.")}>
              <Input
                id="newPassword"
                name="newPassword"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </Field>

            <Field htmlFor="confirmPassword" label={t("Upprepa nytt lösenord", "Repeat new password")} required>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                minLength={10}
                required
              />
            </Field>

            {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}
            {success ? <Alert tone="success">{t("Lösenordet har sparats.", "The password has been saved.")}</Alert> : null}

            <SubmitButton pendingText={t("Sparar…", "Saving…")}>{hasPassword ? t("Spara nytt lösenord", "Save new password") : t("Spara lösenord", "Save password")}</SubmitButton>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          {/* Rubriken är tvåspråkig så att den hittas oavsett valt språk. ui-lang-ok */}
          <CardTitle>Språk / Language</CardTitle>
          <CardDescription>{t("Språket i panelen och i mejlen till dig.", "The language of the panel and of the emails we send you.")}</CardDescription>
        </CardHeader>
        <CardContent>
          <LanguageSwitch className={buttonClassName({ variant: "secondary", size: "sm" })} />
        </CardContent>
      </Card>

      <Card className="border-red-200">
        <CardHeader>
          <CardTitle>{t("Avsluta kontot", "Close account")}</CardTitle>
          <CardDescription>
            {t(
              "Tar bort ditt konto och dina medlemskap. Sajter du är ensam ägare till måste först få en annan ägare eller tas bort.",
              "Deletes your account and your memberships. Sites where you are the only owner must first get another owner or be deleted.",
            )}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form action={closeAccountAction} className="flex flex-wrap items-end gap-3" aria-label={t("Avsluta kontot", "Close account")}>
            <Field htmlFor="confirmEmail" label={t("Skriv din e-postadress för att bekräfta", "Type your email address to confirm")} className="min-w-[240px] flex-1">
              <Input id="confirmEmail" name="confirmEmail" type="email" required autoComplete="off" placeholder={user.email} />
            </Field>
            <ConfirmButton confirmText={t("Avsluta ditt konto permanent?", "Close your account permanently?")}>{t("Avsluta kontot", "Close account")}</ConfirmButton>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
