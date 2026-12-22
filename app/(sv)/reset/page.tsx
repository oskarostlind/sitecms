import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { peekToken } from "@/lib/tokens";
import { resetPasswordWithTokenAction } from "@/lib/actions/auth";
import { AuthLink, AuthShell, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, ButtonLink, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Välj nytt lösenord", "Choose a new password"), robots: NOINDEX };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i lösenordet två gånger.", "Enter the password twice."),
  short: tx("Lösenordet måste vara minst 10 tecken.", "The password must be at least 10 characters."),
  mismatch: tx("Lösenorden stämmer inte överens.", "The passwords do not match."),
};

/** /reset?token=… — länken i "Välj ett nytt lösenord"-mejlet. */
export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const t = await getT();
  const { token, error } = await searchParams;
  const row = token && error !== "invalid" ? await peekToken(token, "reset") : null;

  if (!row) {
    return (
      <AuthShell
        title={t("Länken fungerar inte", "The link does not work")}
        description={t("Länken för att välja nytt lösenord är ogiltig, har redan använts eller har gått ut (den gäller i 2 timmar).", "The link for choosing a new password is invalid, has already been used or has expired (it is valid for 2 hours).")}
        footer={
          <p>
            <AuthLink href="/login">{t("Tillbaka till inloggningen", "Back to login")}</AuthLink>
          </p>
        }
      >
        <ButtonLink href="/forgot" size="lg" className="w-full rounded-full!">
          {t("Skicka en ny länk", "Send a new link")}
        </ButtonLink>
      </AuthShell>
    );
  }

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  return (
    <AuthShell
      title={t("Välj ett nytt lösenord", "Choose a new password")}
      description={
        <>
          {t("För kontot", "For the account")} <strong className="font-medium text-neutral-700">{row.email}</strong>.
        </>
      }
    >
      <form action={resetPasswordWithTokenAction} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        {/* Hjälper lösenordshanterare att spara rätt användarnamn. */}
        <input type="email" name="username" autoComplete="username" value={row.email} readOnly hidden />

        <Field htmlFor="password" label={t("Nytt lösenord", "New password")} hint={t("Minst 10 tecken.", "At least 10 characters.")}>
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

        <Field htmlFor="confirmPassword" label={t("Upprepa lösenordet", "Repeat the password")}>
          <Input
            className={authInputClassName}
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={10}
            required
          />
        </Field>

        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}

        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Sparar…", "Saving…")}>
          {t("Spara och logga in", "Save and log in")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
