import Link from "next/link";
import { eq } from "drizzle-orm";
import { Check } from "lucide-react";
import { db } from "@/lib/db";
import { memberships } from "@/lib/db/schema";
import { requireUser } from "@/lib/guard";
import { startCheckout, openBillingPortal } from "@/lib/actions/billing";
import { countPayerSites, getBillingRow, getBillingState, hasLiveSubscription, maxSitesFor, type BillingState } from "@/lib/billing/access";
import { billingEnforced } from "@/lib/billing/stripe";
import { INCLUDED_FEATURE_TEXTS, PLANS, TRIAL_DAYS, formatKr, getPlan, HOBBY, type BillingInterval } from "@/lib/billing/plans";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
  SubmitButton,
} from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { tx, type T, type UiText } from "@/lib/ui-lang";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Abonnemang", "Subscription") };
}

const ERROR_MESSAGES: Record<string, UiText> = {
  "not-enabled": tx("Betalning öppnar snart — du behöver inte göra något just nu.", "Payments are opening soon — you don't need to do anything right now."),
  "invalid-plan": tx("Välj en plan och betalningsintervall.", "Choose a plan and a billing interval."),
  "plan-too-small": tx("Planen har plats för färre sajter än du äger. Välj en större plan eller ta bort sajter först.", "The plan has room for fewer sites than you own. Choose a larger plan or delete sites first."),
  "already-subscribed": tx("Du har redan ett abonnemang. Byt plan under Hantera abonnemang.", "You already have a subscription. Change plan under Manage subscription."),
  "checkout-failed": tx("Kunde inte öppna kassan. Försök igen om en stund.", "Could not open the checkout. Try again in a moment."),
  "portal-failed": tx("Kunde inte öppna abonnemangshanteringen. Försök igen om en stund.", "Could not open subscription management. Try again in a moment."),
  "no-customer": tx("Det finns inget abonnemang att hantera ännu. Välj en plan först.", "There is no subscription to manage yet. Choose a plan first."),
  exempt: tx("Ditt konto behöver inget abonnemang.", "Your account does not need a subscription."),
};

const INTERVAL_LABEL: Record<BillingInterval, UiText> = { month: tx("Månadsvis", "Monthly"), year: tx("Årsvis", "Annual") };

function StatusBadge({ state, t }: { state: BillingState; t: T }) {
  switch (state.kind) {
    case "exempt":
      return <Badge tone="brand">{t("Undantaget", "Exempt")}</Badge>;
    case "trial":
      return (
        <Badge tone={state.daysLeft <= 7 ? "warning" : "success"} dot>
          {t("Provperiod", "Trial")}
        </Badge>
      );
    case "free":
      return (
        <Badge tone="success" dot>
          {HOBBY.name}
        </Badge>
      );
    case "active":
      return state.cancelAtPeriodEnd ? (
        <Badge tone="warning" dot>
          {t("Uppsagt", "Cancelled")}
        </Badge>
      ) : (
        <Badge tone="success" dot>
          {t("Aktivt", "Active")}
        </Badge>
      );
    case "past_due":
      return (
        <Badge tone="warning" dot>
          {t("Betalning misslyckad", "Payment failed")}
        </Badge>
      );
    case "locked":
      return (
        <Badge tone="danger" dot>
          {t("Låst", "Locked")}
        </Badge>
      );
  }
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-neutral-500">{label}</dt>
      <dd className="text-right text-neutral-900">{children}</dd>
    </div>
  );
}

export default async function SubscriptionPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; success?: string; canceled?: string; interval?: string }>;
}) {
  const t = await getT();
  const { error, success, canceled, interval: intervalParam } = await searchParams;
  const user = await requireUser();
  const enforced = billingEnforced();
  const interval: BillingInterval = intervalParam === "year" ? "year" : "month";

  const membershipRows =
    user.role === "admin"
      ? []
      : await db
          .select({ role: memberships.role })
          .from(memberships)
          .where(eq(memberships.userId, user.id));
  const ownsAny = membershipRows.some((m) => m.role === "owner");
  const editorOnly = user.role !== "admin" && membershipRows.length > 0 && !ownsAny;

  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  if (editorOnly) {
    // Redaktörer har också ett konto med provperiod (räknas från att kontot
    // skapades; konton som fanns vid lanseringen fick 30 dagar från den).
    const ownState = enforced ? await getBillingState(user.id) : null;
    const trialText =
      ownState?.kind === "trial"
        ? t(
            `Ditt kontos kostnadsfria provperiod har ${ownState.daysLeft === 1 ? "1 dag" : `${ownState.daysLeft} dagar`} kvar (till ${formatDate(ownState.endsAt)}) — den räknas från att kontot skapades, inte från att du skapar sajten.`,
            `Your account's free trial has ${ownState.daysLeft === 1 ? "1 day" : `${ownState.daysLeft} days`} left (until ${formatDate(ownState.endsAt, "en")}) — it counts from when the account was created, not from when you create the site.`,
          )
        : ownState?.kind === "locked"
          ? t(
              "Ditt kontos provperiod (som räknas från att kontot skapades) är slut, så en egen sajt kräver att du väljer en plan.",
              "Your account's trial (counted from when the account was created) has ended, so a site of your own requires you to choose a plan.",
            )
          : t(
              `Nya konton har ${TRIAL_DAYS} dagars kostnadsfri provperiod, räknat från att kontot skapades.`,
              `New accounts have a ${TRIAL_DAYS}-day free trial, counted from when the account was created.`,
            );
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title={t("Abonnemang", "Subscription")} description={t("Vem som betalar för sitecms.", "Who pays for sitecms.")} />
        <Card>
          <CardContent className="space-y-3 text-sm text-neutral-700">
            <p>
              {t(
                "Du är redaktör. Abonnemanget betalas av kontot som äger sajten — oftast den som byggt hemsidan åt dig — så du behöver inte göra något här.",
                "You are an editor. The subscription is paid by the account that owns the site — usually whoever built the website for you — so you don't need to do anything here.",
              )}
            </p>
            <p>
              {t("Vill du starta en egen sajt kan du skapa en under", "If you want to start a site of your own, you can create one under")}{" "}
              <Link href="/admin/sites/new" className="text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline">
                {t("Ny sajt", "New site")}
              </Link>
              . {trialText}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const [state, ownedCount, row] = await Promise.all([
    getBillingState(user.id),
    user.role === "admin" ? Promise.resolve(0) : countPayerSites(user.id),
    user.role === "admin" ? Promise.resolve(null) : getBillingRow(user.id),
  ]);
  const max = maxSitesFor(state);
  const live = hasLiveSubscription(state);
  const currentPlan =
    state.kind === "active" || state.kind === "past_due" || (state.kind === "locked" && state.reason === "over_limit")
      ? getPlan(state.plan)
      : null;
  const canManage = enforced && Boolean(row?.stripeCustomerId);

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        title={t("Abonnemang", "Subscription")}
        description={t(
          "Din plan, provperiod och betalning. Alla funktioner ingår i alla planer — bara antalet sajter skiljer.",
          "Your plan, trial and payment. Every feature is in every plan — only the number of sites differs.",
        )}
        actions={
          canManage ? (
            <form action={openBillingPortal}>
              <SubmitButton variant={live ? "primary" : "secondary"} pendingText={t("Öppnar…", "Opening…")}>
                {t("Hantera abonnemang", "Manage subscription")}
              </SubmitButton>
            </form>
          ) : null
        }
      />

      {errorMessage ? <Alert tone={error === "not-enabled" || error === "exempt" ? "info" : "danger"}>{errorMessage}</Alert> : null}
      {success === "1" ? (
        <Alert tone="success" title={t("Tack!", "Thank you!")}>
          {t(
            "Betalningen är klar. Det kan ta någon minut innan abonnemanget syns här — ladda om sidan om det inte gör det.",
            "The payment is complete. It can take a minute before the subscription shows here — reload the page if it does not.",
          )}
        </Alert>
      ) : null}
      {canceled === "1" ? <Alert tone="info">{t("Du avbröt kassan. Inget har dragits.", "You cancelled the checkout. Nothing has been charged.")}</Alert> : null}

      {state.kind === "past_due" ? (
        <Alert tone="warning" title={t("Betalningen gick inte igenom", "The payment did not go through")}>
          {t(
            "Uppdatera ditt kort under Hantera abonnemang. Stripe försöker igen automatiskt, och allt fungerar som vanligt under tiden.",
            "Update your card under Manage subscription. Stripe will retry automatically, and everything works as usual in the meantime.",
          )}
        </Alert>
      ) : null}
      {state.kind === "locked" && state.reason === "over_limit" && enforced ? (
        <Alert
          tone="danger"
          title={t("Panelen är låst", "The panel is locked")}
          actions={
            canManage ? (
              <form action={openBillingPortal}>
                <SubmitButton size="sm" pendingText={t("Öppnar…", "Opening…")}>
                  {t("Uppgradera", "Upgrade")}
                </SubmitButton>
              </form>
            ) : null
          }
        >
          {t(
            `Du har ${state.siteCount} sajter men planen ${getPlan(state.plan)?.name ?? state.plan} rymmer ${state.maxSites}. Uppgradera eller ta bort sajter (under sajtens Inställningar). Hemsidorna fungerar som vanligt under tiden.`,
            `You have ${state.siteCount} sites but the ${getPlan(state.plan)?.name ?? state.plan} plan has room for ${state.maxSites}. Upgrade or delete sites (under the site's Settings). The websites work as usual in the meantime.`,
          )}
        </Alert>
      ) : state.kind === "locked" && enforced ? (
        <Alert tone="danger" title={t("Panelen är låst", "The panel is locked")}>
          {state.reason === "canceled"
            ? t("Ditt abonnemang har avslutats.", "Your subscription has ended.")
            : t("Din provperiod är slut.", "Your trial has ended.")}{" "}
          {t(
            `Hemsidorna fungerar som vanligt och visar senast sparat innehåll, men ingen kan redigera förrän du väljer en plan. Vill du fortsätta gratis med ${HOBBY.name} behöver du ha högst en sajt och vara ensam på den: ta bort övriga sajter och medlemmar, så låses panelen upp.`,
            `The websites work as usual and show the content that was saved last, but nobody can edit until you choose a plan. To continue for free on ${HOBBY.name}, you need to have at most one site and be its only member: delete the other sites and members, and the panel is unlocked.`,
          )}
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>{t("Status", "Status")}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-neutral-100 text-sm">
            <Row label={t("Status", "Status")}>
              <StatusBadge state={state} t={t} />
            </Row>
            {state.kind === "exempt" ? (
              <Row label={t("Abonnemang", "Subscription")}>{t("Ditt konto behöver inget abonnemang.", "Your account does not need a subscription.")}</Row>
            ) : null}
            {state.kind === "trial" ? (
              <Row label={t("Provperiod", "Trial")}>
                {state.daysLeft === 1 ? t("1 dag kvar", "1 day left") : t(`${state.daysLeft} dagar kvar`, `${state.daysLeft} days left`)} ({t("till", "until")} {formatDate(state.endsAt, t.lang)})
              </Row>
            ) : null}
            {state.kind === "trial" ? (
              <Row label={t("Därefter", "After that")}>
                {HOBBY.name}{" "}
                {t("gratis om du har en sajt och är ensam på den, annars väljer du en plan", "for free if you have one site and are its only member, otherwise you choose a plan")}
              </Row>
            ) : null}
            {state.kind === "free" ? (
              <Row label={t("Plan", "Plan")}>{HOBBY.name} · {t("gratis för en sajt så länge ingen annan är medlem", "free for one site as long as no one else is a member")}</Row>
            ) : null}
            {currentPlan ? (
              <Row label={t("Plan", "Plan")}>
                {currentPlan.name} ·{" "}
                {row?.interval === "year"
                  ? `${formatKr(currentPlan.yearly, t.lang)}${t("/år", "/year")}`
                  : `${formatKr(currentPlan.monthly, t.lang)}${t("/mån", "/month")}`}
              </Row>
            ) : null}
            {state.kind !== "exempt" ? (
              <Row label={t("Sajter", "Sites")}>
                {max === null || (state.kind === "locked" && state.reason !== "over_limit") ? ownedCount : t(`${ownedCount} av ${max}`, `${ownedCount} of ${max}`)}
              </Row>
            ) : null}
            {state.kind === "active" && state.periodEnd ? (
              <Row label={state.cancelAtPeriodEnd ? t("Abonnemanget upphör", "Subscription ends") : t("Nästa dragning", "Next payment")}>{formatDate(state.periodEnd, t.lang)}</Row>
            ) : null}
          </dl>

        </CardContent>
      </Card>

      {state.kind !== "exempt" ? (
        <section aria-labelledby="plans-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="plans-heading" className="text-base font-semibold text-neutral-900">
                {live ? t("Planer", "Plans") : t("Välj plan", "Choose a plan")}
              </h2>
              <p className="text-sm text-neutral-500">
                {t(
                  "Priset är hela beloppet — ingen moms tillkommer. Årsbetalning = 10 månader, två månader gratis.",
                  "The price is the full amount — no VAT is added. Annual billing = 10 months, two months free.",
                )}
                {live ? t(" Byt plan under Hantera abonnemang.", " Change plan under Manage subscription.") : ""}
              </p>
            </div>
            <nav aria-label={t("Betalningsintervall", "Billing interval")} className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-sm">
              {(["month", "year"] as const).map((value) => (
                <Link
                  key={value}
                  href={value === "year" ? "/admin/abonnemang?interval=year" : "/admin/abonnemang"}
                  aria-current={interval === value ? "page" : undefined}
                  className={cn(
                    "rounded-md px-3 py-1.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50",
                    interval === value ? "bg-brand-50 font-medium text-brand-700" : "text-neutral-600 hover:bg-neutral-100",
                  )}
                >
                  {t(INTERVAL_LABEL[value])}
                </Link>
              ))}
            </nav>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {PLANS.map((plan) => {
              const tooSmall = plan.maxSites < ownedCount;
              const isCurrent = currentPlan?.id === plan.id;
              const price = interval === "year" ? plan.yearly : plan.monthly;
              return (
                <Card key={plan.id} className={cn("flex flex-col", plan.highlighted && "border-brand-300")}>
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <CardTitle>{plan.name}</CardTitle>
                      {isCurrent ? <Badge tone="success">{t("Din plan", "Your plan")}</Badge> : plan.highlighted ? <Badge tone="brand">{t("Populärast", "Most popular")}</Badge> : null}
                    </div>
                    <CardDescription>{t(plan.tagline, plan.taglineEn)}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-4">
                    <p>
                      <span className="text-2xl font-semibold tracking-tight text-neutral-900">{formatKr(price, t.lang)}</span>
                      <span className="text-sm text-neutral-500">{interval === "year" ? t("/år", "/year") : t("/mån", "/month")}</span>
                    </p>
                    <p className="text-sm text-neutral-700">
                      {plan.maxSites === 1 ? t("1 sajt", "1 site") : t(`Upp till ${plan.maxSites} sajter`, `Up to ${plan.maxSites} sites`)}
                    </p>
                    <div className="mt-auto space-y-2">
                      {!enforced ? (
                        <Button type="button" variant="secondary" disabled className="w-full">
                          {t("Betalning öppnar snart", "Payments opening soon")}
                        </Button>
                      ) : live ? null : tooSmall ? (
                        <>
                          <Button type="button" variant="secondary" disabled className="w-full">
                            {t(`Välj ${plan.name}`, `Choose ${plan.name}`)}
                          </Button>
                          <p className="text-xs text-neutral-500">
                            {t(
                              `Du äger ${ownedCount} sajter — planen rymmer ${plan.maxSites}.`,
                              `You own ${ownedCount} ${ownedCount === 1 ? "site" : "sites"} — the plan has room for ${plan.maxSites}.`,
                            )}
                          </p>
                        </>
                      ) : (
                        <form action={startCheckout}>
                          <input type="hidden" name="plan" value={plan.id} />
                          <input type="hidden" name="interval" value={interval} />
                          <SubmitButton
                            variant={plan.highlighted ? "primary" : "secondary"}
                            className="w-full"
                            pendingText={t("Öppnar kassan…", "Opening checkout…")}
                          >
                            {t(`Välj ${plan.name}`, `Choose ${plan.name}`)}
                          </SubmitButton>
                        </form>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("Ingår i alla planer", "Included in all plans")}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 text-sm text-neutral-700 sm:grid-cols-2">
                {INCLUDED_FEATURE_TEXTS.map((feature) => (
                  <li key={feature[0]} className="flex items-start gap-2">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    {t(feature)}
                  </li>
                ))}
              </ul>
              {!enforced ? (
                <p className="mt-4 text-xs text-neutral-500">
                  {t(
                    "Betalning öppnar snart. Tills dess fungerar allt som vanligt och ingenting låses.",
                    "Payments are opening soon. Until then everything works as usual and nothing is locked.",
                  )}
                </p>
              ) : (
                <p className="mt-4 text-xs text-neutral-500">
                  {t(
                    "Betalningen sköts av Stripe. Kvitton och fakturor mejlas av Stripe och finns under Hantera abonnemang.",
                    "Payments are handled by Stripe. Receipts and invoices are emailed by Stripe and can be found under Manage subscription.",
                  )}
                </p>
              )}
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
