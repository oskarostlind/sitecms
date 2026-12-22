import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { billingAccounts, users } from "@/lib/db/schema";
import { sendMail } from "@/lib/mail";
import { trialEndedEmail, trialEndingEmail } from "@/lib/emails";
import { allSitePayers, ensureBillingAccount, getBillingState } from "./access";
import { billingEnforced } from "./stripe";
import { daysLeft, trialMailDue } from "./rules";
import { isUiLang } from "@/lib/ui-lang";

export type TrialMailSummary = { reminders: number; ended: number; failed: number };

/**
 * Provperiodsmejl från den dagliga cronen (docs/BILLING.md "Mejl"):
 * påminnelse 5 dagar före slutet och ett mejl dagen den tar slut. Bara till
 * betalansvariga med minst en sajt, och bara när betalning är påslagen.
 * Varje mejl "tas" atomiskt i billing_accounts före utskicket (två samtidiga
 * körningar kan aldrig båda skicka) och lämnas tillbaka om utskicket misslyckas.
 */
export async function sendTrialMails(baseUrl: string, now: Date = new Date()): Promise<TrialMailSummary> {
  const summary: TrialMailSummary = { reminders: 0, ended: 0, failed: 0 };
  if (!billingEnforced()) return summary;

  const payers = await allSitePayers();
  const payerIds = [...new Set([...payers.values()].filter((p): p is string => Boolean(p)))];
  if (payerIds.length === 0) return summary;

  // Raden skapas lat — se till att alla betalansvariga har en.
  const existing = await db
    .select({ userId: billingAccounts.userId })
    .from(billingAccounts)
    .where(inArray(billingAccounts.userId, payerIds));
  const have = new Set(existing.map((r) => r.userId));
  for (const id of payerIds) {
    if (!have.has(id)) await ensureBillingAccount(id);
  }

  const rows = await db
    .select({ account: billingAccounts, email: users.email, name: users.name, uiLang: users.uiLang })
    .from(billingAccounts)
    .innerJoin(users, eq(users.id, billingAccounts.userId))
    .where(inArray(billingAccounts.userId, payerIds));

  const url = `${baseUrl}/admin/abonnemang`;

  for (const { account, email, name, uiLang } of rows) {
    const due = trialMailDue(account, now);
    if (!due) continue;

    const column = due === "reminder" ? billingAccounts.trialReminderSentAt : billingAccounts.trialEndedMailSentAt;
    const claimed = await db
      .update(billingAccounts)
      .set(due === "reminder" ? { trialReminderSentAt: now } : { trialEndedMailSentAt: now })
      .where(and(eq(billingAccounts.userId, account.userId), isNull(column)))
      .returning({ userId: billingAccounts.userId });
    if (claimed.length === 0) continue;

    const lang = isUiLang(uiLang) ? uiLang : "sv";
    const mail =
      due === "reminder"
        ? trialEndingEmail({ name, endsAt: account.trialEndsAt, daysLeft: daysLeft(account.trialEndsAt, now), url, lang })
        : trialEndedEmail({ name, url, lang, hobby: (await getBillingState(account.userId, now)).kind === "free" });
    const result = await sendMail({ to: email, ...mail });
    if (result.ok) {
      if (due === "reminder") summary.reminders += 1;
      else summary.ended += 1;
    } else {
      summary.failed += 1;
      console.error(`billing mails: ${due} kunde inte skickas: ${result.error}`);
      await db
        .update(billingAccounts)
        .set(due === "reminder" ? { trialReminderSentAt: null } : { trialEndedMailSentAt: null })
        .where(eq(billingAccounts.userId, account.userId));
    }
  }

  return summary;
}
