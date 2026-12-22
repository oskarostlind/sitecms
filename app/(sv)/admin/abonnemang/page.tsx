import Link from "next/link";
import { eq } from "drizzle-orm";
import { Check } from "lucide-react";
import { db } from "@/lib/db";
import { memberships } from "@/lib/db/schema";
import { requireUser } from "@/lib/guard";
import { startCheckout, openBillingPortal } from "@/lib/actions/billing";
import { countPayerSites, getBillingRow, getBillingState, hasLiveSubscription, maxSitesFor, type BillingState } from "@/lib/billing/access";
import { billingEnforced } from "@/lib/billing/stripe";
import { INCLUDED_FEATURES, PLANS, TRIAL_DAYS, formatKr, getPlan, HOBBY, type BillingInterval } from "@/lib/billing/plans";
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

export const metadata = { title: "Abonnemang" };

const ERROR_MESSAGES: Record<string, string> = {
  "not-enabled": "Betalning öppnar snart — du behöver inte göra något just nu.",
  "invalid-plan": "Välj en plan och betalningsintervall.",
  "plan-too-small": "Planen har plats för färre sajter än du äger. Välj en större plan eller ta bort sajter först.",
  "already-subscribed": "Du har redan ett abonnemang. Byt plan under Hantera abonnemang.",
  "checkout-failed": "Kunde inte öppna kassan. Försök igen om en stund.",
  "portal-failed": "Kunde inte öppna abonnemangshanteringen. Försök igen om en stund.",
  "no-customer": "Det finns inget abonnemang att hantera ännu. Välj en plan först.",
  exempt: "Ditt konto behöver inget abonnemang.",
};

const INTERVAL_LABEL: Record<BillingInterval, string> = { month: "Månadsvis", year: "Årsvis" };

function StatusBadge({ state }: { state: BillingState }) {
  switch (state.kind) {
    case "exempt":
      return <Badge tone="brand">Undantaget</Badge>;
    case "trial":
      return (
        <Badge tone={state.daysLeft <= 7 ? "warning" : "success"} dot>
          Provperiod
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
          Uppsagt
        </Badge>
      ) : (
        <Badge tone="success" dot>
          Aktivt
        </Badge>
      );
    case "past_due":
      return (
        <Badge tone="warning" dot>
          Betalning misslyckad
        </Badge>
      );
    case "locked":
      return (
        <Badge tone="danger" dot>
          Låst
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

  const errorMessage = error ? (ERROR_MESSAGES[error] ?? "Något gick fel. Försök igen.") : null;

  if (editorOnly) {
    // Redaktörer har också ett konto med provperiod (räknas från att kontot
    // skapades; konton som fanns vid lanseringen fick 30 dagar från den).
    const ownState = enforced ? await getBillingState(user.id) : null;
    const trialText =
      ownState?.kind === "trial"
        ? `Ditt kontos kostnadsfria provperiod har ${ownState.daysLeft === 1 ? "1 dag" : `${ownState.daysLeft} dagar`} kvar (till ${formatDate(ownState.endsAt)}) — den räknas från att kontot skapades, inte från att du skapar sajten.`
        : ownState?.kind === "locked"
          ? "Ditt kontos provperiod (som räknas från att kontot skapades) är slut, så en egen sajt kräver att du väljer en plan."
          : `Nya konton har ${TRIAL_DAYS} dagars kostnadsfri provperiod, räknat från att kontot skapades.`;
    return (
      <div className="max-w-3xl space-y-6">
        <PageHeader title="Abonnemang" description="Vem som betalar för sitecms." />
        <Card>
          <CardContent className="space-y-3 text-sm text-neutral-700">
            <p>
              Du är redaktör. Abonnemanget betalas av kontot som äger sajten — oftast den som byggt hemsidan åt
              dig — så du behöver inte göra något här.
            </p>
            <p>
              Vill du starta en egen sajt kan du skapa en under{" "}
              <Link href="/admin/sites/new" className="text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline">
                Ny sajt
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
        title="Abonnemang"
        description="Din plan, provperiod och betalning. Alla funktioner ingår i alla planer — bara antalet sajter skiljer."
        actions={
          canManage ? (
            <form action={openBillingPortal}>
              <SubmitButton variant={live ? "primary" : "secondary"} pendingText="Öppnar…">
                Hantera abonnemang
              </SubmitButton>
            </form>
          ) : null
        }
      />

      {errorMessage ? <Alert tone={error === "not-enabled" || error === "exempt" ? "info" : "danger"}>{errorMessage}</Alert> : null}
      {success === "1" ? (
        <Alert tone="success" title="Tack!">
          Betalningen är klar. Det kan ta någon minut innan abonnemanget syns här — ladda om sidan om det inte gör det.
        </Alert>
      ) : null}
      {canceled === "1" ? <Alert tone="info">Du avbröt kassan. Inget har dragits.</Alert> : null}

      {state.kind === "past_due" ? (
        <Alert tone="warning" title="Betalningen gick inte igenom">
          Uppdatera ditt kort under Hantera abonnemang. Stripe försöker igen automatiskt, och allt fungerar som vanligt
          under tiden.
        </Alert>
      ) : null}
      {state.kind === "locked" && state.reason === "over_limit" && enforced ? (
        <Alert
          tone="danger"
          title="Panelen är låst"
          actions={
            canManage ? (
              <form action={openBillingPortal}>
                <SubmitButton size="sm" pendingText="Öppnar…">
                  Uppgradera
                </SubmitButton>
              </form>
            ) : null
          }
        >
          Du har {state.siteCount} sajter men planen {getPlan(state.plan)?.name ?? state.plan} rymmer {state.maxSites}.
          Uppgradera eller ta bort sajter (under sajtens Inställningar). Hemsidorna fungerar som vanligt under tiden.
        </Alert>
      ) : state.kind === "locked" && enforced ? (
        <Alert tone="danger" title="Panelen är låst">
          {state.reason === "canceled" ? "Ditt abonnemang har avslutats." : "Din provperiod är slut."} Hemsidorna
          fungerar som vanligt och visar senast sparat innehåll, men ingen kan redigera förrän du väljer en plan.
          Vill du fortsätta gratis med {HOBBY.name} behöver du ha högst en sajt och vara ensam på den: ta bort övriga
          sajter och medlemmar, så låses panelen upp.
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Status</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="divide-y divide-neutral-100 text-sm">
            <Row label="Status">
              <StatusBadge state={state} />
            </Row>
            {state.kind === "exempt" ? (
              <Row label="Abonnemang">Ditt konto behöver inget abonnemang.</Row>
            ) : null}
            {state.kind === "trial" ? (
              <Row label="Provperiod">
                {state.daysLeft === 1 ? "1 dag kvar" : `${state.daysLeft} dagar kvar`} (till {formatDate(state.endsAt)})
              </Row>
            ) : null}
            {state.kind === "trial" ? (
              <Row label="Därefter">
                {HOBBY.name} gratis om du har en sajt och är ensam på den, annars väljer du en plan
              </Row>
            ) : null}
            {state.kind === "free" ? (
              <Row label="Plan">{HOBBY.name} · gratis för en sajt så länge ingen annan är medlem</Row>
            ) : null}
            {currentPlan ? (
              <Row label="Plan">
                {currentPlan.name} · {row?.interval === "year" ? `${formatKr(currentPlan.yearly)}/år` : `${formatKr(currentPlan.monthly)}/mån`}
              </Row>
            ) : null}
            {state.kind !== "exempt" ? (
              <Row label="Sajter">
                {max === null || (state.kind === "locked" && state.reason !== "over_limit") ? ownedCount : `${ownedCount} av ${max}`}
              </Row>
            ) : null}
            {state.kind === "active" && state.periodEnd ? (
              <Row label={state.cancelAtPeriodEnd ? "Abonnemanget upphör" : "Nästa dragning"}>{formatDate(state.periodEnd)}</Row>
            ) : null}
          </dl>

        </CardContent>
      </Card>

      {state.kind !== "exempt" ? (
        <section aria-labelledby="plans-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="plans-heading" className="text-base font-semibold text-neutral-900">
                {live ? "Planer" : "Välj plan"}
              </h2>
              <p className="text-sm text-neutral-500">
                Priset är hela beloppet — ingen moms tillkommer. Årsbetalning = 10 månader, två månader gratis.
                {live ? " Byt plan under Hantera abonnemang." : ""}
              </p>
            </div>
            <nav aria-label="Betalningsintervall" className="inline-flex rounded-lg border border-neutral-200 bg-white p-0.5 text-sm">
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
                  {INTERVAL_LABEL[value]}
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
                      {isCurrent ? <Badge tone="success">Din plan</Badge> : plan.highlighted ? <Badge tone="brand">Populärast</Badge> : null}
                    </div>
                    <CardDescription>{plan.tagline}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-1 flex-col gap-4">
                    <p>
                      <span className="text-2xl font-semibold tracking-tight text-neutral-900">{formatKr(price)}</span>
                      <span className="text-sm text-neutral-500">{interval === "year" ? "/år" : "/mån"}</span>
                    </p>
                    <p className="text-sm text-neutral-700">
                      {plan.maxSites === 1 ? "1 sajt" : `Upp till ${plan.maxSites} sajter`}
                    </p>
                    <div className="mt-auto space-y-2">
                      {!enforced ? (
                        <Button type="button" variant="secondary" disabled className="w-full">
                          Betalning öppnar snart
                        </Button>
                      ) : live ? null : tooSmall ? (
                        <>
                          <Button type="button" variant="secondary" disabled className="w-full">
                            Välj {plan.name}
                          </Button>
                          <p className="text-xs text-neutral-500">
                            Du äger {ownedCount} sajter — planen rymmer {plan.maxSites}.
                          </p>
                        </>
                      ) : (
                        <form action={startCheckout}>
                          <input type="hidden" name="plan" value={plan.id} />
                          <input type="hidden" name="interval" value={interval} />
                          <SubmitButton
                            variant={plan.highlighted ? "primary" : "secondary"}
                            className="w-full"
                            pendingText="Öppnar kassan…"
                          >
                            Välj {plan.name}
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
              <CardTitle>Ingår i alla planer</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="grid gap-2 text-sm text-neutral-700 sm:grid-cols-2">
                {INCLUDED_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-2">
                    <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                    {feature}
                  </li>
                ))}
              </ul>
              {!enforced ? (
                <p className="mt-4 text-xs text-neutral-500">
                  Betalning öppnar snart. Tills dess fungerar allt som vanligt och ingenting låses.
                </p>
              ) : (
                <p className="mt-4 text-xs text-neutral-500">
                  Betalningen sköts av Stripe. Kvitton och fakturor mejlas av Stripe och finns under Hantera abonnemang.
                </p>
              )}
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}
