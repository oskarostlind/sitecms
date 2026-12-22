import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { MailCheck } from "lucide-react";
import { forgotPasswordAction } from "@/lib/actions/auth";
import { AuthLink, AuthShell, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Glömt lösenord", "Forgot password"), robots: NOINDEX };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  "invalid-email": tx("Ange en giltig e-postadress.", "Enter a valid email address."),
};

export default async function ForgotPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; sent?: string; email?: string }>;
}) {
  const t = await getT();
  const { error, sent, email } = await searchParams;

  if (sent === "1") {
    return (
      <AuthShell
        title={t("Kolla din mejl", "Check your email")}
        footer={
          <p>
            <AuthLink href="/login">{t("Tillbaka till inloggningen", "Back to login")}</AuthLink>
          </p>
        }
      >
        <div className="space-y-4">
          <Alert tone="success" icon={<MailCheck />}>
            {t("Om det finns ett konto för", "If there is an account for")} <strong className="font-semibold">{email || t("adressen", "that address")}</strong>
            {t(
              " har vi skickat en länk där du kan välja ett nytt lösenord. Länken gäller i 2 timmar.",
              ", we have sent a link where you can choose a new password. The link is valid for 2 hours.",
            )}
          </Alert>
          <p className="text-sm text-neutral-600">
            {t("Inget mejl inom några minuter? Titta i skräpposten eller", "No email within a few minutes? Check your spam folder or")}{" "}
            <AuthLink href={email ? `/forgot?email=${encodeURIComponent(email)}` : "/forgot"}>{t("försök igen", "try again")}</AuthLink>.
          </p>
        </div>
      </AuthShell>
    );
  }

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  return (
    <AuthShell
      title={t("Glömt lösenord?", "Forgot your password?")}
      description={t("Ange din e-postadress så skickar vi en länk där du kan välja ett nytt lösenord.", "Enter your email address and we will send a link where you can choose a new password.")}
      footer={
        <p className="text-neutral-600">
          {t("Kom du på det?", "Remembered it?")} <AuthLink href="/login">{t("Logga in", "Log in")}</AuthLink>
        </p>
      }
    >
      <form action={forgotPasswordAction} className="space-y-4">
        <Field htmlFor="email" label={t("E-post", "Email")}>
          <Input
            className={authInputClassName}
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email ?? ""}
            placeholder={t("namn@exempel.se", "name@example.com")}
          />
        </Field>

        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}

        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Skickar…", "Sending…")}>
          {t("Skicka länk", "Send link")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
