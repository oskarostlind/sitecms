import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { MailCheck } from "lucide-react";
import { auth, googleAuthEnabled } from "@/lib/auth";
import { signupAction, resendVerificationAction } from "@/lib/actions/auth";
import { safeCallbackPath } from "@/lib/account-flows";
import { AuthLink, AuthShell, GoogleSignInButton, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: t("Prova sitecms: 30 dagar gratis, inget kort", "Try sitecms: 30 days free, no card"),
    description: t(
      "Skapa ett sitecms-konto, koppla din sajt och bjud in kunden som redaktör. 30 dagar gratis, inget kort.",
      "Create a sitecms account, connect your site and invite your client as an editor. 30 days free, no card.",
    ),
    alternates: { canonical: "/signup" },
  };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  missing: tx("Fyll i namn, e-post och lösenord.", "Enter your name, email and password."),
  "name-long": tx("Namnet får vara högst 120 tecken.", "The name can be at most 120 characters."),
  "invalid-email": tx("Ange en giltig e-postadress.", "Enter a valid email address."),
  short: tx("Lösenordet måste vara minst 10 tecken.", "The password must be at least 10 characters."),
};

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    sent?: string;
    resent?: string;
    name?: string;
    email?: string;
    callbackUrl?: string;
  }>;
}) {
  const t = await getT();
  const { error, sent, resent, name, email, callbackUrl: rawCallback } = await searchParams;
  const callbackUrl = safeCallbackPath(rawCallback);

  // Redan inloggad → inget konto att skapa.
  const session = await auth();
  if (session?.user?.id && sent !== "1") {
    redirect(callbackUrl);
  }

  if (sent === "1") {
    return (
      <AuthShell
        title={t("Kolla din mejl", "Check your email")}
        description={t("Ett steg kvar innan du kan logga in.", "One step left before you can log in.")}
        footer={
          <p>
            <AuthLink href="/login">{t("Till inloggningen", "Go to login")}</AuthLink>
          </p>
        }
      >
        <div className="space-y-4">
          <Alert tone="success" icon={<MailCheck />} title={resent ? t("Ny länk skickad", "New link sent") : t("Bekräftelselänk skickad", "Confirmation link sent")}>
            {t("Vi har skickat en länk till", "We have sent a link to")} <strong className="font-semibold">{email || t("din e-postadress", "your email address")}</strong>.{" "}
            {t("Klicka på den för att bekräfta adressen. Länken gäller i 7 dagar.", "Click it to confirm the address. The link is valid for 7 days.")}
          </Alert>
          <p className="text-sm text-neutral-600">
            {t("Hittar du inget mejl? Titta i skräpposten, eller skicka en ny länk.", "Can't find the email? Check your spam folder, or send a new link.")}
          </p>
          <form action={resendVerificationAction}>
            <input type="hidden" name="email" value={email ?? ""} />
            <input type="hidden" name="returnTo" value="signup" />
            <SubmitButton variant="secondary" className="w-full rounded-full!" pendingText={t("Skickar…", "Sending…")}>
              {t("Skicka ny bekräftelse", "Send new confirmation")}
            </SubmitButton>
          </form>
        </div>
      </AuthShell>
    );
  }

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;
  const loginHref = callbackUrl !== "/admin" ? `/login?callbackUrl=${encodeURIComponent(callbackUrl)}` : "/login";

  return (
    <AuthShell
      title={t("Skapa konto", "Create account")}
      description={t("30 dagar gratis, inget kort. Koppla din första sajt direkt efter att du bekräftat e-posten.", "30 days free, no card. Connect your first site as soon as you have confirmed your email.")}
      brandHeading={t("Koppla en sajt på tio minuter.", "Connect a site in ten minutes.")}
      footer={
        <>
          <p className="text-neutral-600">
            {t("Har du redan ett konto?", "Already have an account?")} <AuthLink href={loginHref}>{t("Logga in", "Log in")}</AuthLink>
          </p>
          <p>
            <AuthLink href="/">{t("Tillbaka till startsidan", "Back to the home page")}</AuthLink>
          </p>
        </>
      }
    >
      <form action={signupAction} className="space-y-4">
        <Field htmlFor="name" label={t("Namn", "Name")}>
          <Input
            className={authInputClassName}
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            defaultValue={name ?? ""}
            placeholder={t("Förnamn Efternamn", "First name Last name")}
          />
        </Field>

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

        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Skapar konto…", "Creating account…")}>
          {t("Skapa konto", "Create account")}
        </SubmitButton>
      </form>

      {googleAuthEnabled ? (
        <GoogleSignInButton
          label={t("Fortsätt med Google", "Continue with Google")}
          callbackUrl={callbackUrl !== "/admin" ? callbackUrl : undefined}
        />
      ) : null}
    </AuthShell>
  );
}
