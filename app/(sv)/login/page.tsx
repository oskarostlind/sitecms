import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { loginAction } from "@/lib/auth-actions";
import { resendVerificationAction } from "@/lib/actions/auth";
import { googleAuthEnabled } from "@/lib/auth";
import { safeCallbackPath } from "@/lib/account-flows";
import { AuthLink, AuthShell, GoogleSignInButton, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Logga in", "Log in"),
    description: t("Logga in i sitecms och redigera din hemsida.", "Log in to sitecms and edit your website."),
    robots: { index: false, follow: true },
  };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  invalid: tx("Fel e-post eller lösenord.", "Wrong email or password."),
  missing: tx("Fyll i e-post och lösenord.", "Enter your email and password."),
  AccessDenied: tx("Inloggningen nekades. Försök igen eller logga in med e-post och lösenord.", "The login was refused. Try again or log in with email and password."),
  OAuthAccountNotLinked: tx("Kontot kunde inte kopplas. Logga in med e-post och lösenord.", "The account could not be linked. Log in with email and password."),
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    callbackUrl?: string;
    email?: string;
    verified?: string;
    reset?: string;
    resent?: string;
    closed?: string;
    resendError?: string;
  }>;
}) {
  const t = await getT();
  const { error, callbackUrl: rawCallback, email, verified, reset, resent, resendError, closed } = await searchParams;
  const callbackUrl = safeCallbackPath(rawCallback);
  const hasCustomCallback = callbackUrl !== "/admin";
  const isInviteCallback = callbackUrl.startsWith("/invite");

  const isUnverified = error === "unverified";
  const errorMessage =
    error && !isUnverified ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel vid inloggningen. Försök igen.", "Something went wrong while logging in. Try again.")) : null;

  const signupHref = hasCustomCallback ? `/signup?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/signup";

  return (
    <AuthShell
      title={t("Logga in", "Log in")}
      description={
        isInviteCallback
          ? t("Logga in med kontot inbjudan skickades till för att acceptera den.", "Log in with the account the invitation was sent to in order to accept it.")
          : t("Välkommen tillbaka. Logga in för att redigera din sajt.", "Welcome back. Log in to edit your site.")
      }
      footer={
        <>
          <p className="text-neutral-600">
            {t("Har du inget konto?", "No account yet?")} <AuthLink href={signupHref}>{t("Skapa konto", "Create account")}</AuthLink>
          </p>
          <p>
            <AuthLink href="/">{t("Tillbaka till startsidan", "Back to the home page")}</AuthLink>
          </p>
        </>
      }
    >
      <div className="space-y-4">
        {verified === "1" ? (
          <Alert tone="success" title={t("E-posten är bekräftad", "Your email is confirmed")}>
            {t("Logga in för att komma igång.", "Log in to get started.")}
          </Alert>
        ) : null}
        {reset === "1" ? <Alert tone="success">{t("Ditt nya lösenord är sparat. Logga in med det.", "Your new password is saved. Log in with it.")}</Alert> : null}
        {closed === "1" ? <Alert tone="success">{t("Ditt konto är avslutat. Tack för att du använde sitecms.", "Your account has been closed. Thank you for using sitecms.")}</Alert> : null}
        {resent === "1" ? (
          <Alert tone="success" title={t("Kolla din mejl", "Check your email")}>
            {t("Om kontot väntar på bekräftelse har vi skickat en ny länk", "If the account is awaiting confirmation, we have sent a new link")}
            {email ? t(` till ${email}`, ` to ${email}`) : ""}.
          </Alert>
        ) : null}

        {isUnverified ? (
          <Alert
            tone="warning"
            title={t("Bekräfta din e-postadress först", "Confirm your email address first")}
            actions={
              <form action={resendVerificationAction}>
                <input type="hidden" name="email" value={email ?? ""} />
                <input type="hidden" name="returnTo" value="login" />
                <SubmitButton size="sm" variant="secondary" className="rounded-full!" pendingText={t("Skickar…", "Sending…")}>
                  {t("Skicka ny bekräftelse", "Send new confirmation")}
                </SubmitButton>
              </form>
            }
          >
            {t("Vi skickade en länk när du skapade kontot. Klicka på den och logga sedan in igen.", "We sent a link when you created the account. Click it and then log in again.")}
            {resendError ? t(" Ange din e-postadress i formuläret och försök igen.", " Enter your email address in the form and try again.") : null}
          </Alert>
        ) : null}
      </div>

      <form action={loginAction} className="mt-4 space-y-4">
        {hasCustomCallback ? <input type="hidden" name="callbackUrl" value={callbackUrl} /> : null}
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

        <Field htmlFor="password" label={t("Lösenord", "Password")}>
          <Input
            className={authInputClassName}
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
          />
        </Field>

        <div className="-mt-1 text-right text-sm">
          <AuthLink href="/forgot">{t("Glömt lösenord?", "Forgot your password?")}</AuthLink>
        </div>

        {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}

        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Loggar in…", "Logging in…")}>
          {t("Logga in", "Log in")}
        </SubmitButton>
      </form>

      {googleAuthEnabled ? (
        <GoogleSignInButton callbackUrl={hasCustomCallback ? callbackUrl : undefined} />
      ) : null}
    </AuthShell>
  );
}
