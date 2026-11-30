"use client";

import { useState } from "react";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { Checkbox, Input } from "@/components/ui";

type UserBillingControlsProps = {
  email: string;
  /** Gratis åtkomst är på (status exempt, ej admin). */
  exempt: boolean;
  /** Kontot har en levande Stripe-prenumeration som fortsätter dras om det görs gratis. */
  liveSubscription: boolean;
  /** Provperioden får ändras (konto i provperiod eller låst för att den tagit slut). */
  trialChangeable: boolean;
  /** Föreslaget slutdatum (YYYY-MM-DD) och gränser för datumfältet. */
  trialDate: string;
  minDate: string;
  maxDate: string;
  grantAction: (formData: FormData) => void | Promise<void>;
  revokeAction: () => void | Promise<void>;
  changeTrialAction: (formData: FormData) => void | Promise<void>;
};

/**
 * Admin-kontroller för gratis åtkomst och provperiod i /admin/anvandare
 * (lib/actions/billing-admin.ts). Allt bekräftas med ConfirmButton; när ett
 * konto med levande prenumeration görs gratis varnar bekräftelsen för att
 * prenumerationen fortsätter dras och rutan "Avsluta prenumerationen i Stripe
 * också" styr om den avslutas.
 */
export function UserBillingControls({
  email,
  exempt,
  liveSubscription,
  trialChangeable,
  trialDate,
  minDate,
  maxDate,
  grantAction,
  revokeAction,
  changeTrialAction,
}: UserBillingControlsProps) {
  const [cancelInStripe, setCancelInStripe] = useState(false);

  const grantConfirm =
    `Ge ${email} gratis åtkomst? Kontot låses aldrig och får skapa sajter upp till provperiodens gräns.` +
    (liveSubscription
      ? cancelInStripe
        ? " Prenumerationen avslutas i Stripe direkt."
        : " OBS: kontot har ett levande abonnemang i Stripe som FORTSÄTTER dras tills det avslutas. Bocka i \"Avsluta prenumerationen i Stripe också\" för att avsluta det nu."
      : "");

  return (
    <div className="mt-2 space-y-2 whitespace-normal text-xs">
      {exempt ? (
        <form action={revokeAction}>
          <ConfirmButton
            variant="secondary"
            size="sm"
            confirmText={`Ta bort gratis åtkomst för ${email}? Kontot får en ny provperiod på 30 dagar, eller följer sitt abonnemang i Stripe om det har ett levande.`}
          >
            Ta bort gratis åtkomst
          </ConfirmButton>
        </form>
      ) : (
        <details className="group">
          <summary className="cursor-pointer text-brand-700 hover:underline">Ge gratis åtkomst</summary>
          <form action={grantAction} className="mt-2 w-64 space-y-2">
            <Input name="note" type="text" maxLength={200} placeholder="Anteckning (valfri)" aria-label={`Anteckning för ${email}`} />
            {liveSubscription ? (
              <div className="space-y-2">
                <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-amber-800">
                  Kontot har ett levande abonnemang i Stripe. Det fortsätter dras om du inte avslutar det.
                </p>
                <Checkbox
                  id={`cancel-${email}`}
                  name="cancelSubscription"
                  label="Avsluta prenumerationen i Stripe också"
                  checked={cancelInStripe}
                  onChange={(event) => setCancelInStripe(event.target.checked)}
                />
              </div>
            ) : null}
            <ConfirmButton variant="secondary" size="sm" confirmText={grantConfirm}>
              Ge gratis åtkomst
            </ConfirmButton>
          </form>
        </details>
      )}

      {trialChangeable ? (
        <details>
          <summary className="cursor-pointer text-brand-700 hover:underline">Ändra provperiod</summary>
          <form action={changeTrialAction} className="mt-2 w-64 space-y-2">
            <Input
              name="trialEnd"
              type="date"
              required
              defaultValue={trialDate}
              min={minDate}
              max={maxDate}
              aria-label={`Provperiodens slutdatum för ${email}`}
            />
            <p className="text-neutral-500">Gäller hela dagen, högst 365 dagar fram. Även sajter kontot betalar för får datumet.</p>
            <ConfirmButton variant="secondary" size="sm" confirmText={`Ändra provperioden för ${email} till det valda datumet?`}>
              Spara datum
            </ConfirmButton>
          </form>
        </details>
      ) : null}
    </div>
  );
}
