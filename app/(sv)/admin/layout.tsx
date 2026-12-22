import type { Metadata } from "next";
import { NOINDEX } from "@/lib/seo";
import { requireUser, getUserSites, getOwnedSiteIds, type AuthUser } from "@/lib/guard";
import { logoutAction } from "@/lib/auth-actions";
import { getCustomRoleNav } from "@/lib/permissions/guard";
import AdminShell, { type AdminShellBilling } from "@/components/admin/AdminShell";
import { countPayerSites, getBillingState, lockedSites, TRIAL_BANNER_DAYS } from "@/lib/billing/access";
import { getPlan } from "@/lib/billing/plans";
import { billingEnforced } from "@/lib/billing/stripe";
import { listCollectionNav } from "@/lib/collections/queries";
import { getUiLang } from "@/lib/ui-lang-server";
import { UiLangProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: "Panel",
  robots: NOINDEX,
};

/**
 * Betalbannrarnas data (docs/BILLING.md "Panel"). Null när betalning inte är
 * påslagen. Fel här får aldrig fälla panelen — då visas bara inga bannrar.
 */
async function loadBilling(user: AuthUser, siteIds: string[]): Promise<AdminShellBilling | null> {
  if (!billingEnforced()) return null;
  try {
    const [locked, own] = await Promise.all([
      lockedSites(siteIds),
      (async (): Promise<AdminShellBilling["own"]> => {
        if (user.role === "admin") return null;
        const count = await countPayerSites(user.id);
        if (count === 0) return null;
        const state = await getBillingState(user.id, new Date(), count);
        if (state.kind === "trial") return state.daysLeft <= TRIAL_BANNER_DAYS ? { kind: "trial", daysLeft: state.daysLeft } : null;
        if (state.kind === "past_due") return { kind: "past_due" };
        if (state.kind === "locked" && state.reason === "over_limit") {
          return {
            kind: "over_limit",
            siteCount: state.siteCount,
            maxSites: state.maxSites,
            planName: getPlan(state.plan)?.name ?? state.plan,
          };
        }
        if (state.kind === "locked") return { kind: "locked", reason: state.reason };
        return null;
      })(),
    ]);
    return {
      own,
      lockedSiteIds: locked.map((l) => l.siteId),
      ownLockedSiteIds: locked.filter((l) => l.payerId === user.id).map((l) => l.siteId),
    };
  } catch (err) {
    console.error("admin layout: kunde inte läsa betalstatus", err instanceof Error ? err.message : err);
    return null;
  }
}

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const [sites, ownedSiteIds, customRoleNav] = await Promise.all([
    getUserSites(user),
    getOwnedSiteIds(user),
    getCustomRoleNav(user),
  ]);
  const siteIds = sites.map((s) => s.id);
  const [billing, collectionNav, lang] = await Promise.all([
    loadBilling(user, siteIds),
    listCollectionNav(siteIds),
    getUiLang(),
  ]);

  return (
    <UiLangProvider lang={lang}>
    <AdminShell
      user={user}
      sites={sites}
      ownedSiteIds={ownedSiteIds}
      collectionNav={collectionNav}
      customRoleNav={customRoleNav}
      billing={billing}
      logoutAction={logoutAction}
    >
      {children}
    </AdminShell>
    </UiLangProvider>
  );
}
