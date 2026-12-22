import { asc, eq } from "drizzle-orm";
import { KeyRound, Trash2, Users as UsersIcon } from "lucide-react";
import { db } from "@/lib/db";
import { billingAccounts, memberships, sites, users } from "@/lib/db/schema";
import { allSitePayers, countByPayer, hobbyOrLocked, otherMembersByPayer, resolveBillingState, toBillingRow, type BillingState } from "@/lib/billing/access";
import { canChangeTrial, hasLiveSubscriptionRow, MAX_TRIAL_DAYS_AHEAD } from "@/lib/billing/rules";
import { getPlan, HOBBY } from "@/lib/billing/plans";
import { requireAdmin } from "@/lib/admin-guard";
import { deleteUserAction, inviteUserAction, resetPasswordAction } from "@/lib/actions/users";
import { changeTrialAction, grantExemptAction, revokeExemptAction } from "@/lib/actions/billing-admin";
import { MEMBERSHIP_ROLE_LABELS } from "@/lib/emails";
import type { MembershipRole } from "@/lib/db/schema";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { AdminUserForm } from "@/components/admin/AdminUserForm";
import { UserBillingControls } from "@/components/admin/UserBillingControls";
import {
  Alert,
  Avatar,
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Table,
  Tbody,
  Td,
  Th,
  Thead,
  Tr,
} from "@/components/ui";

const ROLE_LABELS: Record<"admin" | "customer", string> = {
  admin: "Administratör",
  customer: "Kund",
};

const ERROR_MESSAGES: Record<string, string> = {
  missing: "Fyll i en e-postadress.",
  "invalid-email": "Ange en giltig e-postadress.",
  "invalid-role": "Välj en roll.",
  "no-site": "Välj minst en sajt att bjuda in till.",
  "already-member": "Adressen är redan medlem på alla valda sajter — ingen inbjudan skickades.",
  "invite-failed": "Ingen inbjudan kunde skapas. Försök igen.",
  "mail-failed": "Mejlet kunde inte skickas. Kontrollera e-postinställningarna (RESEND_API_KEY/MAIL_FROM) och försök igen.",
  "self-delete": "Du kan inte ta bort ditt eget konto.",
  "last-admin": "Det måste finnas minst en administratör kvar — kan inte ta bort den sista.",
  "not-found": "Hittade ingen sådan användare.",
  "billing-cancel": "Användarens abonnemang i Stripe kunde inte avslutas, så kontot togs inte bort. Försök igen om en stund.",
  "billing-cancel-grant": "Abonnemanget i Stripe kunde inte avslutas, så ingenting ändrades. Försök igen om en stund.",
  "billing-admin": "Administratörer är alltid undantagna — här finns inget att ändra.",
  "not-exempt": "Kontot har inte gratis åtkomst.",
  "billing-stripe": "Kunde inte läsa kontots prenumerationer i Stripe, så ingenting ändrades. Försök igen om en stund.",
  "billing-sync": "Gratis åtkomst togs bort, men prenumerationen kunde inte synkas från Stripe just nu. Kontot har en provperiod på 30 dagar tills nästa uppdatering från Stripe.",
  "trial-date-invalid": "Ange ett giltigt datum.",
  "trial-date-past": "Provperioden måste sluta i framtiden.",
  "trial-date-too-far": `Provperioden kan högst sättas ${MAX_TRIAL_DAYS_AHEAD} dagar framåt.`,
  "trial-not-changeable": "Provperioden kan bara ändras för konton i provperiod eller som låsts för att den tagit slut.",
};

const SUCCESS_MESSAGES: Record<string, (who: string) => string> = {
  "exempt-granted": (who) => `${who} har nu gratis åtkomst.`,
  "exempt-revoked": (who) => `Gratis åtkomst togs bort för ${who}.`,
  "trial-changed": (who) => `Provperioden för ${who} ändrades.`,
};

const STOCKHOLM = "Europe/Stockholm";
/** "YYYY-MM-DD" i svensk tid, `days` dagar från `from`. */
function stockholmDay(from: Date, days: number): string {
  return new Date(from.getTime() + days * 24 * 60 * 60 * 1000).toLocaleDateString("sv-SE", { timeZone: STOCKHOLM });
}

type BillingInfo = {
  exempt: boolean;
  exemptNote: string | null;
  liveSubscription: boolean;
  trialChangeable: boolean;
  trialDate: string;
};

/** Plan/status-badge i kolumnen "Abonnemang" (docs/BILLING.md). */
function billingBadge(state: BillingState | null, info?: BillingInfo): React.ReactNode {
  if (!state) return <span className="text-neutral-400">—</span>;
  switch (state.kind) {
    case "exempt":
      // Admin är alltid undantagen; gratis åtkomst från admin visas med anteckningen.
      if (info?.exempt) {
        return (
          <Badge tone="brand" title={info.exemptNote ?? "Gratis åtkomst"}>
            Gratis{info.exemptNote ? ` · ${info.exemptNote.length > 40 ? `${info.exemptNote.slice(0, 40)}…` : info.exemptNote}` : ""}
          </Badge>
        );
      }
      return <Badge tone="brand">Undantagen</Badge>;
    case "trial":
      return (
        <Badge tone={state.daysLeft <= 7 ? "warning" : "neutral"} dot title={`Provperiod till ${state.endsAt.toLocaleDateString("sv-SE")}`}>
          Prov · {state.daysLeft} d
        </Badge>
      );
    case "free":
      return <Badge tone="neutral" title="Gratis: en sajt, ensam på den">{HOBBY.name}</Badge>;
    case "active":
      return (
        <Badge tone={state.cancelAtPeriodEnd ? "warning" : "success"} dot title={state.cancelAtPeriodEnd ? "Uppsagt" : "Aktivt"}>
          {getPlan(state.plan)?.name ?? state.plan}
          {state.cancelAtPeriodEnd ? " · uppsagt" : ""}
        </Badge>
      );
    case "past_due":
      return (
        <Badge tone="warning" dot title="Betalningen misslyckades">
          {getPlan(state.plan)?.name ?? state.plan} · obetald
        </Badge>
      );
    case "locked":
      return (
        <Badge tone="danger" dot title={state.reason === "over_limit" ? `${state.siteCount} sajter, planen rymmer ${state.maxSites}` : undefined}>
          {state.reason === "over_limit" ? `${getPlan(state.plan)?.name ?? state.plan} · för många sajter` : "Låst"}
        </Badge>
      );
  }
}

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "admin" | "customer";
  emailVerified: boolean;
  hasPassword: boolean;
  sites: { id: string; name: string; role: MembershipRole }[];
  createdAt: Date;
};

export default async function UsersPage({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    invited?: string;
    invitedCount?: string;
    skipped?: string;
    mailFailed?: string;
    resetSent?: string;
    deleted?: string;
    success?: string;
    who?: string;
  }>;
}) {
  const admin = await requireAdmin();
  const { error, invited, invitedCount, skipped, mailFailed, resetSent, deleted, success, who } = await searchParams;

  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      emailVerifiedAt: users.emailVerifiedAt,
      passwordHash: users.passwordHash,
      createdAt: users.createdAt,
      siteId: sites.id,
      siteName: sites.name,
      membershipRole: memberships.role,
    })
    .from(users)
    .leftJoin(memberships, eq(memberships.userId, users.id))
    .leftJoin(sites, eq(memberships.siteId, sites.id))
    .orderBy(asc(users.email));

  const userMap = new Map<string, UserRow>();
  for (const row of rows) {
    let entry = userMap.get(row.userId);
    if (!entry) {
      entry = {
        id: row.userId,
        name: row.name,
        email: row.email,
        role: row.role,
        emailVerified: Boolean(row.emailVerifiedAt),
        hasPassword: Boolean(row.passwordHash),
        sites: [],
        createdAt: row.createdAt,
      };
      userMap.set(row.userId, entry);
    }
    if (row.siteId && row.siteName && row.membershipRole) {
      entry.sites.push({ id: row.siteId, name: row.siteName, role: row.membershipRole });
    }
  }
  const userRows = Array.from(userMap.values());
  const adminCount = userRows.filter((u) => u.role === "admin").length;

  const allSites = await db.select().from(sites).orderBy(asc(sites.name));

  // Plan/status-badge: bara för admin och betalansvariga (andra betalar inget); kontrollerna visas för alla icke-admin.
  // Tål att betaltabellerna saknas (migrationen ej körd) — då visas "—".
  const billingByUser = new Map<string, BillingState>();
  const billingInfo = new Map<string, BillingInfo>();
  try {
    const [accounts, payers] = await Promise.all([db.select().from(billingAccounts), allSitePayers()]);
    const accountByUser = new Map(accounts.map((a) => [a.userId, a]));
    const payerIds = new Set([...payers.values()].filter(Boolean));
    const counts = countByPayer(payers);
    const others = await otherMembersByPayer(payers);
    const now = new Date();
    for (const u of userRows) {
      if (u.role === "admin") {
        billingByUser.set(u.id, { kind: "exempt" });
        continue;
      }
      const account = accountByUser.get(u.id);
      const count = counts.get(u.id) ?? 0;
      const state = hobbyOrLocked(resolveBillingState(account ? toBillingRow(account) : null, u.createdAt, now, count), count, others.get(u.id) ?? 0);
      // Utan rad och utan sajter att betala för visas ingen badge, men admin kan ändå ge gratis åtkomst (raden skapas då).
      if (account || payerIds.has(u.id)) billingByUser.set(u.id, state);
      const row = account ? toBillingRow(account) : null;
      billingInfo.set(u.id, {
        exempt: account?.status === "exempt",
        exemptNote: account?.exemptNote ?? null,
        liveSubscription: row ? hasLiveSubscriptionRow(row) : false,
        trialChangeable: canChangeTrial(row, state),
        trialDate: stockholmDay(account?.trialEndsAt && account.trialEndsAt > now ? account.trialEndsAt : new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000), 0),
      });
    }
  } catch (err) {
    console.error("anvandare: kunde inte läsa betalstatus", err instanceof Error ? err.message : err);
  }

  const successMessage = success && SUCCESS_MESSAGES[success] ? SUCCESS_MESSAGES[success](who ?? "kontot") : null;
  const errorMessage = error ? (ERROR_MESSAGES[error] ?? "Något gick fel. Försök igen.") : null;
  const invitedSites = Number(invitedCount ?? "0");
  const skippedSites = Number(skipped ?? "0");

  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader title="Användare" description="Alla användare i CMS:et, vilka sajter de har åtkomst till och med vilken roll." />

      {errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : null}

      {successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

      {deleted === "1" ? <Alert tone="success">Användaren togs bort.</Alert> : null}

      {invited ? (
        <Alert tone={mailFailed ? "warning" : "success"} title={mailFailed ? "Inbjudan skapad, men mejl misslyckades" : "Inbjudan skickad"}>
          {invitedSites === 1 ? "En inbjudan" : `${invitedSites} inbjudningar`} till {invited}.
          {skippedSites > 0
            ? ` ${skippedSites === 1 ? "En sajt" : `${skippedSites} sajter`} hoppades över eftersom adressen redan är medlem där.`
            : ""}
          {mailFailed
            ? ` ${mailFailed} mejl kunde inte skickas — skicka om från sajtens medlemssida.`
            : " Den gäller i 7 dagar och syns under Medlemmar på respektive sajt."}
        </Alert>
      ) : null}

      {resetSent ? (
        <Alert tone="success">
          En länk för att välja nytt lösenord har skickats till {resetSent}. Den gäller i 2 timmar.
        </Alert>
      ) : null}

      {userRows.length === 0 ? (
        <EmptyState icon={<UsersIcon />} title="Inga användare hittades ännu" description="Bjud in en användare nedan." />
      ) : (
        <Table>
          <Thead>
            <Tr hover={false}>
              <Th>Namn</Th>
              <Th>E-post</Th>
              <Th>Roll</Th>
              <Th>Sajter och roller</Th>
              <Th>Abonnemang</Th>
              <Th>Åtgärder</Th>
            </Tr>
          </Thead>
          <Tbody>
            {userRows.map((row) => {
              const isSelf = row.id === admin.id;
              const isLastAdmin = row.role === "admin" && adminCount <= 1;
              const canDelete = !isSelf && !isLastAdmin;

              return (
                <Tr key={row.id}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <Avatar name={row.name || row.email} size={28} />
                      <span className="whitespace-nowrap text-neutral-900">
                        {row.name}
                        {isSelf ? <span className="ml-1.5 text-xs text-neutral-400">(du)</span> : null}
                      </span>
                    </div>
                  </Td>
                  <Td className="whitespace-nowrap text-neutral-700">
                    <div>{row.email}</div>
                    <div className="mt-0.5 text-xs">
                      {row.emailVerified ? (
                        <span className="text-emerald-700">Bekräftad</span>
                      ) : row.hasPassword ? (
                        <span className="text-amber-700">Ej bekräftad</span>
                      ) : (
                        <span className="text-neutral-500">Inbjuden, ej aktiverad</span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <Badge tone={row.role === "admin" ? "brand" : "neutral"}>{ROLE_LABELS[row.role]}</Badge>
                  </Td>
                  <Td>
                    {row.sites.length === 0 ? (
                      <span className="text-neutral-400">—</span>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {row.sites.map((s) => (
                          <Badge key={s.id} tone={s.role === "owner" ? "brand" : "neutral"} title={MEMBERSHIP_ROLE_LABELS[s.role][0]}>
                            {s.name}
                            <span className="font-normal opacity-70">· {MEMBERSHIP_ROLE_LABELS[s.role][0]}</span>
                          </Badge>
                        ))}
                      </div>
                    )}
                  </Td>
                  <Td>
                    <div className="whitespace-nowrap">{billingBadge(billingByUser.get(row.id) ?? null, billingInfo.get(row.id))}</div>
                    {row.role !== "admin" && billingInfo.has(row.id) ? (
                      <UserBillingControls
                        email={row.email}
                        exempt={billingInfo.get(row.id)!.exempt}
                        liveSubscription={billingInfo.get(row.id)!.liveSubscription}
                        trialChangeable={billingInfo.get(row.id)!.trialChangeable}
                        trialDate={billingInfo.get(row.id)!.trialDate}
                        minDate={stockholmDay(new Date(), 1)}
                        maxDate={stockholmDay(new Date(), MAX_TRIAL_DAYS_AHEAD)}
                        grantAction={grantExemptAction.bind(null, row.id)}
                        revokeAction={revokeExemptAction.bind(null, row.id)}
                        changeTrialAction={changeTrialAction.bind(null, row.id)}
                      />
                    ) : null}
                  </Td>
                  <Td>
                    <div className="flex flex-nowrap justify-end gap-1.5 whitespace-nowrap">
                      <form action={resetPasswordAction.bind(null, row.id)}>
                        <ConfirmButton
                          variant="secondary"
                          size="sm"
                          className="px-2.5"
                          icon={<KeyRound />}
                          aria-label={`Skicka länk för nytt lösenord till ${row.name}`}
                          title="Skicka länk för nytt lösenord"
                          confirmText={`Skicka ett mejl till ${row.email} med en länk för att välja nytt lösenord? Det nuvarande lösenordet fungerar tills länken används.`}
                        >
                          <span className="sr-only">Skicka länk för nytt lösenord</span>
                        </ConfirmButton>
                      </form>
                      {canDelete ? (
                        <form action={deleteUserAction.bind(null, row.id)}>
                          <ConfirmButton
                            variant="danger"
                            size="sm"
                            className="px-2.5"
                            icon={<Trash2 />}
                            aria-label={`Ta bort ${row.name}`}
                            title="Ta bort"
                            confirmText={`Ta bort användaren ${row.name}? Detta går inte att ångra.`}
                          >
                            <span className="sr-only">Ta bort</span>
                          </ConfirmButton>
                        </form>
                      ) : (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          className="px-2.5"
                          icon={<Trash2 />}
                          disabled
                          aria-label="Ta bort"
                          title={isSelf ? "Du kan inte ta bort dig själv" : "Sista administratören kan inte tas bort"}
                        >
                          <span className="sr-only">Ta bort</span>
                        </Button>
                      )}
                    </div>
                  </Td>
                </Tr>
              );
            })}
          </Tbody>
        </Table>
      )}

      <AdminUserForm action={inviteUserAction} sites={allSites} />
    </div>
  );
}
