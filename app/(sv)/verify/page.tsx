import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { peekToken } from "@/lib/tokens";
import { verifyEmailAction, resendVerificationAction } from "@/lib/actions/auth";
import { AuthLink, AuthShell, authInputClassName } from "@/components/auth/AuthShell";
import { Alert, Field, Input, SubmitButton } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return { title: t("Bekräfta e-post", "Confirm email"), robots: NOINDEX };
}

/**
 * /verify?token=… — länken i bekräftelsemejlet.
 *
 * Token förbrukas inte vid GET: e-postklienters länkskannrar öppnar ofta
 * länkar i förväg, och då skulle länken vara "använd" när personen själv
 * klickar. Sidan visar i stället en knapp som postar till verifyEmailAction.
 */
export default async function VerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string; resent?: string }>;
}) {
  const t = await getT();
  const { token, error, resent } = await searchParams;
  const row = token && !error ? await peekToken(token, "verify") : null;

  if (resent === "1") {
    return (
      <AuthShell title={t("Kolla din mejl", "Check your email")} footer={<AuthLink href="/login">{t("Till inloggningen", "Go to login")}</AuthLink>}>
        <Alert tone="success">
          {t("Om adressen har ett konto som väntar på bekräftelse har vi skickat en ny länk. Den gäller i 7 dagar.", "If the address has an account awaiting confirmation, we have sent a new link. It is valid for 7 days.")}
        </Alert>
      </AuthShell>
    );
  }

  if (!row) {
    return (
      <AuthShell
        title={t("Länken fungerar inte", "The link does not work")}
        description={t("Bekräftelselänken är ogiltig, har redan använts eller har gått ut.", "The confirmation link is invalid, has already been used or has expired.")}
        footer={
          <p className="text-neutral-600">
            {t("Redan bekräftad?", "Already confirmed?")} <AuthLink href="/login">{t("Logga in", "Log in")}</AuthLink>
          </p>
        }
      >
        <div className="space-y-4">
          <Alert tone="warning">
            {t(
              "Har du redan klickat på länken en gång kan du logga in direkt. Annars kan du få en ny länk nedan.",
              "If you have already clicked the link once, you can log in straight away. Otherwise you can get a new link below.",
            )}
          </Alert>
          <form action={resendVerificationAction} className="space-y-4">
            <input type="hidden" name="returnTo" value="verify" />
            <Field htmlFor="email" label={t("E-post", "Email")}>
              <Input
                className={authInputClassName}
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                placeholder={t("namn@exempel.se", "name@example.com")}
              />
            </Field>
            <SubmitButton className="w-full rounded-full!" pendingText={t("Skickar…", "Sending…")}>
              {t("Skicka ny bekräftelse", "Send new confirmation")}
            </SubmitButton>
          </form>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("Bekräfta din e-postadress", "Confirm your email address")}
      description={
        <>
          {t("Bekräfta att", "Confirm that")} <strong className="font-medium text-neutral-700">{row.email}</strong>{" "}
          {t("är din adress, sedan kan du logga in.", "is your address, then you can log in.")}
        </>
      }
    >
      <form action={verifyEmailAction}>
        <input type="hidden" name="token" value={token} />
        <SubmitButton size="lg" className="w-full rounded-full!" pendingText={t("Bekräftar…", "Confirming…")}>
          {t("Bekräfta e-postadressen", "Confirm email address")}
        </SubmitButton>
      </form>
    </AuthShell>
  );
}
