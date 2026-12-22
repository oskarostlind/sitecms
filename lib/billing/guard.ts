import { redirect } from "next/navigation";
import { requireSiteAccess, requireSiteAccessWithRole, requireSiteOwner, type AuthUser, type SiteAccess } from "@/lib/guard";
import { getSiteBilling } from "./access";
import { billingEnforced } from "./stripe";
import { tx } from "@/lib/ui-lang";

/**
 * Skriv-guards för låsningen (docs/BILLING.md "Låsning").
 *
 * Läs-sidor behåller requireSiteAccess/requireSiteOwner. Allt som ÄNDRAR en
 * sajts innehåll, struktur, media, medlemmar, integration eller inställningar
 * går via requireSiteWrite/requireSiteOwnerWrite (eller isSiteLocked för
 * actions som returnerar ett resultat i stället för att redirecta).
 *
 * Utan Stripe-nycklar (billingEnforced() = false) låses ingenting. Kan
 * betalstatus inte läsas (t.ex. migrationen har inte körts) släpps
 * skrivningen igenom och felet loggas — en trasig betalningsdel får aldrig
 * stoppa kunderna.
 */

export const SITE_LOCKED_MESSAGE = tx(
  "Sajten är låst eftersom kontot som äger den saknar ett aktivt abonnemang. Innehållet på hemsidan ligger kvar.",
  "The site is locked because the account that owns it has no active subscription. The content on the website is still there.",
);

/** Är sajten låst just nu? Fail-open vid fel. */
export async function isSiteLocked(siteId: string): Promise<boolean> {
  if (!billingEnforced()) return false;
  try {
    return (await getSiteBilling(siteId)).locked;
  } catch (err) {
    console.error(`billing guard: kunde inte läsa betalstatus för sajt ${siteId}`, err instanceof Error ? err.message : err);
    return false;
  }
}

/** Redirectar till sajtens översikt med `?error=locked` om sajten är låst. */
export async function assertSiteWritable(siteId: string): Promise<void> {
  if (await isSiteLocked(siteId)) {
    redirect(`/admin/sites/${siteId}?error=locked`);
  }
}

/** requireSiteAccess + sajten får inte vara låst. */
export async function requireSiteWrite(siteId: string): Promise<AuthUser> {
  const user = await requireSiteAccess(siteId);
  await assertSiteWritable(siteId);
  return user;
}

/** requireSiteAccessWithRole + sajten får inte vara låst. */
export async function requireSiteWriteWithRole(siteId: string): Promise<SiteAccess> {
  const access = await requireSiteAccessWithRole(siteId);
  await assertSiteWritable(siteId);
  return access;
}

/** requireSiteOwner + sajten får inte vara låst. */
export async function requireSiteOwnerWrite(siteId: string): Promise<AuthUser> {
  const user = await requireSiteOwner(siteId);
  await assertSiteWritable(siteId);
  return user;
}
