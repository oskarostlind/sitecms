"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  Activity,
  BriefcaseBusiness,
  Check,
  ChevronsUpDown,
  CreditCard,
  ChevronUp,
  ExternalLink,
  FileText,
  History,
  Inbox,
  Image as ImageIcon,
  Languages,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Newspaper,
  Plug,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { Avatar, LanguageSwitch, Logo, ToastProvider, buttonClassName, useT } from "@/components/ui";
import { cn } from "@/lib/cn";
import { displayDomain, siteUrl } from "@/lib/site-url";
import { hasMultipleLocales } from "@/lib/i18n/locales";
import type { PermissionKey } from "@/lib/permissions";
import { filterCollectionNav, type CustomRoleNavEntry } from "@/lib/permissions/rules";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import type { Site } from "./types";

// ---------------------------------------------------------------------------
// Navigation
// ---------------------------------------------------------------------------

type SiteNavItem = {
  label: string;
  segment: string;
  icon: LucideIcon;
  exact?: boolean;
  /** Visas bara för admin och sajtens ägare (inte för redaktörer). */
  ownerOnly?: boolean;
  /** Visas bara när sajten har fler än ett språk (docs/RELEASE-1.0.md Fas 3). */
  multiLocaleOnly?: boolean;
  /**
   * Fas 4: för medlemmar med egen roll visas raden bara om rollen har minst en
   * av behörigheterna. Utelämnad = alla medlemmar (Översikt, Aktivitet).
   * Menyn är bara bekvämlighet — varje sida och action kontrollerar själv.
   */
  permissions?: PermissionKey[];
};

/** Fasta menyrader, översätts i skalet. Samlingarnas namn är kundens egna och visas som de är. */
type Translatable<I> = Omit<I, "label"> & { label: UiText };

const SITE_NAV: Translatable<SiteNavItem>[] = [
  { label: tx("Översikt", "Overview"), segment: "", icon: LayoutDashboard, exact: true },
  { label: tx("Sidor", "Pages"), segment: "pages", icon: FileText, permissions: ["pages.edit"] },
  { label: tx("Inlägg", "Posts"), segment: "posts", icon: Newspaper, permissions: ["posts.edit"] },
  { label: tx("Tjänster & priser", "Services & prices"), segment: "services", icon: BriefcaseBusiness, permissions: ["services.edit"] },
  { label: tx("Förfrågningar", "Quote requests"), segment: "forfragningar", icon: Inbox, permissions: ["quotes.view"] },
  { label: tx("SEO & Trafik", "SEO & traffic"), segment: "seo", icon: Search, permissions: ["seo.edit", "traffic.view"] },
  {
    label: tx("Översättningar", "Translations"),
    segment: "oversattningar",
    icon: Languages,
    multiLocaleOnly: true,
    permissions: ["pages.edit", "posts.edit", "services.edit", "seo.edit", "collections.edit"],
  },
  { label: tx("Media", "Media"), segment: "media", icon: ImageIcon, permissions: ["media.manage"] },
  { label: tx("Aktivitet", "Activity"), segment: "aktivitet", icon: History },
  { label: tx("Medlemmar", "Members"), segment: "medlemmar", icon: Users, ownerOnly: true },
  { label: tx("Roller", "Roles"), segment: "roller", icon: ShieldCheck, ownerOnly: true },
  { label: tx("Integration", "Integration"), segment: "integration", icon: Plug, ownerOnly: true },
  { label: tx("Inställningar", "Settings"), segment: "installningar", icon: Settings, ownerOnly: true },
];

type AdminNavItem = { label: string; href: string; icon: LucideIcon };

const ADMIN_NAV: Translatable<AdminNavItem>[] = [
  { label: tx("Användare", "Users"), href: "/admin/anvandare", icon: Users },
  { label: tx("All aktivitet", "All activity"), href: "/admin/aktivitet", icon: Activity },
  { label: tx("Tillväxt", "Growth"), href: "/admin/tillvaxt", icon: TrendingUp },
];

/** Visas för alla inloggade — vem som helst kan skapa en sajt (självbetjäning). */
const GENERAL_NAV: Translatable<AdminNavItem>[] = [
  { label: tx("Alla sajter", "All sites"), href: "/admin?list=1", icon: LayoutDashboard },
  { label: tx("Ny sajt", "New site"), href: "/admin/sites/new", icon: Plus },
  { label: tx("Abonnemang", "Subscription"), href: "/admin/abonnemang", icon: CreditCard },
];

/** Segment under /admin/sites/ som inte är ett sajt-id. */
const RESERVED_SITE_SEGMENTS = new Set(["new"]);

export type AdminShellUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "customer";
};

/**
 * Betalstatus för bannrarna (docs/BILLING.md "Panel"). Null/utelämnad när
 * betalning inte är påslagen — då visas inga bannrar alls.
 */
export type AdminShellBilling = {
  /** Det inloggade kontots egen status, bara när kontot är betalansvarigt för minst en sajt. */
  own:
    | { kind: "trial"; daysLeft: number }
    | { kind: "past_due" }
    | { kind: "locked"; reason: "trial_ended" | "canceled" }
    | { kind: "over_limit"; siteCount: number; maxSites: number; planName: string }
    | null;
  /** Användarens sajter som är låsta (betalansvarig saknar abonnemang). */
  lockedSiteIds: string[];
  /** Av dem: sajter där den inloggade själv är betalansvarig. */
  ownLockedSiteIds: string[];
};

export type AdminShellProps = {
  user: AdminShellUser;
  sites: Site[];
  /** Sajter där användaren är ägare (alla sajter för admin). */
  ownedSiteIds: string[];
  /** Fas 2: samlingar per sajt-id (menyrader under Innehåll). Utelämnad = inga. */
  collectionNav?: Record<string, { key: string; label: string }[]>;
  /**
   * Fas 4: sajter där användaren har en egen roll → behörigheter som ger något.
   * Sajter som saknas här visar menyn som för ägare/redaktör.
   */
  customRoleNav?: Record<string, CustomRoleNavEntry>;
  billing?: AdminShellBilling | null;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
};

const focusRing =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50";

/** Fokusring på mörk yta (sidomeny, mobil-topbar): ljusare mint för tydlig kontrast mot space-900. */
const focusRingDark =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70";

function isPathActive(pathname: string, href: string, exact?: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function siteHref(siteId: string, segment: string) {
  return `/admin/sites/${siteId}${segment ? `/${segment}` : ""}`;
}

/**
 * Fas 2: en menyrad per samling direkt efter "Inlägg". Har sajten inga
 * samlingar ser ägaren raden "Samlingar" (tomläge med kodexempel).
 */
function withCollectionNav(
  nav: SiteNavItem[],
  items: { key: string; label: string }[],
  isOwner: boolean,
  t: T,
): SiteNavItem[] {
  const extra: SiteNavItem[] =
    items.length > 0
      ? items.map((item) => ({ label: item.label, segment: `samlingar/${encodeURIComponent(item.key)}`, icon: Library }))
      : isOwner
        ? [{ label: t("Samlingar", "Collections"), segment: "samlingar", icon: Library }]
        : [];
  if (extra.length === 0) return nav;
  const at = nav.findIndex((item) => item.segment === "posts");
  const index = at === -1 ? nav.length : at + 1;
  return [...nav.slice(0, index), ...extra, ...nav.slice(index)];
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

export default function AdminShell({
  user,
  sites,
  ownedSiteIds,
  collectionNav,
  customRoleNav,
  billing,
  logoutAction,
  children,
}: AdminShellProps) {
  const pathname = usePathname() ?? "/admin";
  const t = useT();
  const isAdmin = user.role === "admin";

  const siteMatch = pathname.match(/^\/admin\/sites\/([^/]+)/);
  const activeSiteId =
    siteMatch && !RESERVED_SITE_SEGMENTS.has(siteMatch[1]) ? decodeURIComponent(siteMatch[1]) : null;
  const activeSite = activeSiteId ? (sites.find((s) => s.id === activeSiteId) ?? null) : null;

  const isOwnerOfActive = isAdmin || (activeSiteId ? ownedSiteIds.includes(activeSiteId) : false);
  const activeMultiLocale = activeSite ? hasMultipleLocales(activeSite) : false;
  const granted = !isOwnerOfActive && activeSiteId ? customRoleNav?.[activeSiteId] : undefined;
  const siteNav = withCollectionNav(
    SITE_NAV.filter((item) => {
      if (item.ownerOnly) return isOwnerOfActive;
      if (item.multiLocaleOnly && !activeMultiLocale) return false;
      if (granted && item.permissions) return item.permissions.some((p) => granted.keys.includes(p));
      return true;
    }).map((item) => ({ ...item, label: t(item.label) })),
    // Fas 4: en egen roll ser bara samlingarna i sin mållista (collections.edit).
    activeSiteId
      ? granted
        ? filterCollectionNav(collectionNav?.[activeSiteId] ?? [], granted.collections)
        : (collectionNav?.[activeSiteId] ?? [])
      : [],
    isOwnerOfActive,
    t,
  );

  // Etikett för aktiv sektion (brödsmulan i topbaren).
  const sectionLabel = (() => {
    if (activeSiteId) {
      const item = siteNav.find((i) => isPathActive(pathname, siteHref(activeSiteId, i.segment), i.exact));
      return item?.label ?? null;
    }
    const adminItem = [...ADMIN_NAV, ...GENERAL_NAV].find((i) => isPathActive(pathname, i.href.replace(/\?.*$/, ""), i.href.startsWith("/admin?")));
    if (adminItem) return t(adminItem.label);
    if (isPathActive(pathname, "/admin/konto")) return t("Mitt konto", "My account");
    if (isPathActive(pathname, "/admin/abonnemang")) return t("Abonnemang", "Subscription");
    if (pathname === "/admin") return t("Dina sajter", "Your sites");
    return null;
  })();

  // Mobilmenyn: öppen för den sökväg där den öppnades → stängs automatiskt vid navigering.
  const [drawerPath, setDrawerPath] = useState<string | null>(null);
  const drawerOpen = drawerPath === pathname;
  const drawerRef = useRef<HTMLDivElement>(null);
  const hamburgerRef = useRef<HTMLButtonElement>(null);

  const closeDrawer = useCallback((restoreFocus = false) => {
    setDrawerPath(null);
    if (restoreFocus) hamburgerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;

    // Lås body-scroll.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Fokusera första länken i menyn.
    const drawer = drawerRef.current;
    const firstLink =
      drawer?.querySelector<HTMLElement>("[data-sidebar-nav] a[href]") ??
      drawer?.querySelector<HTMLElement>("a[href], button:not([disabled])");
    firstLink?.focus();

    function onKeyDown(event: KeyboardEvent) {
      // Popovers i menyn hanterar Escape själva och markerar det med preventDefault.
      if (event.key === "Escape" && !event.defaultPrevented) closeDrawer(true);
    }
    const desktop = window.matchMedia("(min-width: 768px)");
    function onBreakpoint(event: MediaQueryListEvent) {
      if (event.matches) closeDrawer();
    }

    document.addEventListener("keydown", onKeyDown);
    desktop.addEventListener("change", onBreakpoint);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      desktop.removeEventListener("change", onBreakpoint);
    };
  }, [drawerOpen, closeDrawer]);

  const viewUrl = siteUrl(activeSite?.domain);

  const sidebarProps: SidebarContentProps = {
    user,
    sites,
    isAdmin,
    pathname,
    activeSiteId,
    activeSite,
    siteNav,
    logoutAction,
  };

  return (
    <ToastProvider>
      <div className="flex min-h-screen overflow-x-clip bg-neutral-50">
        {/* Desktop-sidebar */}
        <aside
          aria-label={t("Huvudmeny", "Main menu")}
          className="sticky top-0 hidden h-dvh w-[260px] shrink-0 self-start border-r border-white/10 bg-space-900 bg-linear-to-b from-space-900 to-space-950 text-ink md:block"
        >
          <SidebarContent {...sidebarProps} />
        </aside>

        {/* Mobil-drawer */}
        <div
          aria-hidden
          onClick={() => closeDrawer()}
          className={cn(
            "fixed inset-0 z-30 bg-space-950/60 backdrop-blur-[2px] transition-opacity duration-200 md:hidden",
            drawerOpen ? "opacity-100" : "pointer-events-none opacity-0",
          )}
        />
        <div
          ref={drawerRef}
          id="admin-mobile-drawer"
          role="dialog"
          aria-modal={drawerOpen || undefined}
          aria-label={t("Meny", "Menu")}
          inert={!drawerOpen}
          className={cn(
            "fixed inset-y-0 left-0 z-40 w-[280px] max-w-[85vw] border-r border-white/10 bg-space-900 bg-linear-to-b from-space-900 to-space-950 text-ink transition-transform duration-200 ease-out md:hidden",
            // Skuggan bara när menyn är öppen — annars syns den som en grå kant till vänster på mobil.
            drawerOpen ? "translate-x-0 shadow-2xl shadow-black/50" : "-translate-x-full",
          )}
        >
          <SidebarContent {...sidebarProps} onClose={() => closeDrawer(true)} onNavigate={() => closeDrawer()} />
        </div>

        {/* Innehåll */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobil-topbar */}
          <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-white/10 bg-space-900/95 px-4 text-ink backdrop-blur md:hidden">
            <Link href="/admin" className={cn("rounded-md", focusRingDark)}>
              <Logo size={26} tone="dark" />
            </Link>
            <div className="flex items-center gap-1">
              {viewUrl ? (
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("Visa sajten (öppnas i ny flik)", "View site (opens in a new tab)")}
                  className={cn(
                    "flex size-10 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-white/5 hover:text-ink",
                    focusRingDark,
                  )}
                >
                  <ExternalLink aria-hidden className="size-5" />
                </a>
              ) : null}
              <button
                ref={hamburgerRef}
                type="button"
                onClick={() => (drawerOpen ? closeDrawer() : setDrawerPath(pathname))}
                aria-label={drawerOpen ? t("Stäng meny", "Close menu") : t("Öppna meny", "Open menu")}
                aria-expanded={drawerOpen}
                aria-controls="admin-mobile-drawer"
                className={cn(
                  "flex size-10 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-white/5 hover:text-ink",
                  focusRingDark,
                )}
              >
                {drawerOpen ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
              </button>
            </div>
          </header>

          {/* Desktop-topbar */}
          <div className="sticky top-0 z-20 hidden h-14 border-b border-neutral-200 bg-neutral-50/80 backdrop-blur md:block">
            <div className="mx-auto flex h-full w-full max-w-5xl items-center justify-between gap-4 px-8">
              <nav aria-label={t("Du är här", "You are here")} className="min-w-0">
                <ol className="flex min-w-0 items-center gap-2 text-sm">
                  {activeSiteId ? (
                    <li className="min-w-0">
                      <Link
                        href={siteHref(activeSiteId, "")}
                        className={cn(
                          "block truncate rounded-md font-medium text-neutral-900 transition-colors duration-150 hover:text-brand-700",
                          focusRing,
                        )}
                      >
                        {activeSite?.name ?? t("Sajt", "Site")}
                      </Link>
                    </li>
                  ) : null}
                  {activeSiteId && sectionLabel ? (
                    <li aria-hidden className="text-neutral-300">
                      /
                    </li>
                  ) : null}
                  {sectionLabel ? (
                    <li aria-current="page" className="shrink-0 text-neutral-500">
                      {sectionLabel}
                    </li>
                  ) : null}
                </ol>
              </nav>
              {viewUrl ? (
                <a
                  href={viewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClassName({ variant: "ghost", size: "sm" })}
                >
                  {t("Visa sajten", "View site")}
                  <ExternalLink aria-hidden className="size-4" />
                  <span className="sr-only">{t("(öppnas i ny flik)", "(opens in a new tab)")}</span>
                </a>
              ) : null}
            </div>
          </div>

          <main className="min-w-0 flex-1">
            <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 md:px-8 md:py-8">
              <BillingBanner billing={billing ?? null} activeSiteId={activeSiteId} isAdmin={isAdmin} pathname={pathname} />
              {children}
            </div>
          </main>
        </div>
      </div>
    </ToastProvider>
  );
}

// ---------------------------------------------------------------------------
// Betalbanner (provperiod snart slut, betalning misslyckad, låst)
// ---------------------------------------------------------------------------

const bannerLink = "font-medium underline underline-offset-2 hover:no-underline";

function BillingBanner({
  billing,
  activeSiteId,
  isAdmin,
  pathname,
}: {
  billing: AdminShellBilling | null;
  activeSiteId: string | null;
  isAdmin: boolean;
  pathname: string;
}) {
  const t = useT();
  if (!billing) return null;
  const onBillingPage = isPathActive(pathname, "/admin/abonnemang");
  const siteLocked = Boolean(activeSiteId && billing.lockedSiteIds.includes(activeSiteId));
  const siteLockedMine = Boolean(activeSiteId && billing.ownLockedSiteIds.includes(activeSiteId));
  const own = billing.own;

  let tone: "warning" | "danger" = "warning";
  let content: React.ReactNode = null;

  if (own?.kind === "over_limit") {
    tone = "danger";
    content = (
      <>
        {t(
          `Du har ${own.siteCount} sajter men planen ${own.planName} rymmer ${own.maxSites}. Uppgradera eller ta bort sajter. Hemsidorna fungerar som vanligt.`,
          `You have ${own.siteCount} sites but the ${own.planName} plan has room for ${own.maxSites}. Upgrade or delete sites. The websites work as usual.`,
        )}{" "}
        {onBillingPage ? null : (
          <Link href="/admin/abonnemang" className={bannerLink}>
            {t("Hantera abonnemang", "Manage subscription")}
          </Link>
        )}
      </>
    );
  } else if (siteLocked && siteLockedMine && own?.kind !== "locked") {
    // Kontot har provperiod kvar, men sajtens egen provperiod (från tidigare ägare) är slut.
    tone = "danger";
    content = (
      <>
        {t(
          "Provperioden för den här sajten är slut och den är låst. Hemsidan fungerar som vanligt.",
          "The trial for this site has ended and it is locked. The website works as usual.",
        )}{" "}
        {onBillingPage ? null : (
          <Link href="/admin/abonnemang" className={bannerLink}>
            {t("Välj plan", "Choose a plan")}
          </Link>
        )}
      </>
    );
  } else if (siteLocked && !siteLockedMine) {
    // Sajten ägs (betalas) av någon annan vars konto saknar abonnemang.
    tone = "danger";
    content = isAdmin ? (
      <>
        {t(
          "Sajten är låst – kontot som äger den har inget aktivt abonnemang. Hemsidan fungerar som vanligt.",
          "The site is locked – the account that owns it has no active subscription. The website works as usual.",
        )}
      </>
    ) : (
      <>
        {t(
          "Kontot som äger sajten har inget aktivt abonnemang – hör av dig till den som byggt sajten. Hemsidan fungerar som vanligt, men ingen kan redigera just nu.",
          "The account that owns the site has no active subscription – get in touch with whoever built the site. The website works as usual, but nobody can edit right now.",
        )}
      </>
    );
  } else if (own?.kind === "locked") {
    tone = "danger";
    content = (
      <>
        {own.reason === "canceled"
          ? t("Ditt abonnemang har avslutats", "Your subscription has ended")
          : t("Din provperiod är slut", "Your trial has ended")}{" "}
        {t(
          "och panelen är låst. Hemsidorna fungerar som vanligt. Välj en plan, eller fortsätt gratis med högst en sajt där du är ensam medlem.",
          "and the panel is locked. The websites work as usual. Choose a plan, or continue for free with at most one site where you are the only member.",
        )}{" "}
        {onBillingPage ? null : (
          <Link href="/admin/abonnemang" className={bannerLink}>
            {t("Välj plan", "Choose a plan")}
          </Link>
        )}
      </>
    );
  } else if (own?.kind === "past_due") {
    content = (
      <>
        {t("Betalningen för ditt abonnemang gick inte igenom.", "The payment for your subscription did not go through.")}{" "}
        {onBillingPage ? null : (
          <Link href="/admin/abonnemang" className={bannerLink}>
            {t("Uppdatera kortet", "Update card")}
          </Link>
        )}
      </>
    );
  } else if (own?.kind === "trial") {
    content = (
      <>
        {own.daysLeft <= 1
          ? t("Din provperiod tar slut i dag.", "Your trial ends today.")
          : t(`Din provperiod tar slut om ${own.daysLeft} dagar.`, `Your trial ends in ${own.daysLeft} days.`)}{" "}
        {onBillingPage ? null : (
          <Link href="/admin/abonnemang" className={bannerLink}>
            {t("Välj plan", "Choose a plan")}
          </Link>
        )}
      </>
    );
  }

  if (!content) return null;
  return (
    <div
      role={tone === "danger" ? "alert" : "status"}
      className={cn(
        "mb-6 rounded-lg border px-4 py-3 text-sm",
        tone === "danger" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800",
      )}
    >
      {content}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sidebar-innehåll (samma för desktop och mobil-drawer)
// ---------------------------------------------------------------------------

type SidebarContentProps = {
  user: AdminShellUser;
  sites: Site[];
  isAdmin: boolean;
  pathname: string;
  activeSiteId: string | null;
  activeSite: Site | null;
  siteNav: SiteNavItem[];
  logoutAction: () => Promise<void>;
  /** Endast i mobil-drawern: visar en stäng-knapp. */
  onClose?: () => void;
  /** Anropas när en länk i menyn klickas (stänger mobil-drawern). */
  onNavigate?: () => void;
};

function SidebarContent({
  user,
  sites,
  isAdmin,
  pathname,
  activeSiteId,
  activeSite,
  siteNav,
  logoutAction,
  onClose,
  onNavigate,
}: SidebarContentProps) {
  const adminHeadingId = useId();
  const t = useT();
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-2 px-5">
        <Link href="/admin" onClick={onNavigate} className={cn("rounded-md", focusRingDark)}>
          <Logo size={26} tone="dark" />
        </Link>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Stäng meny", "Close menu")}
            className={cn(
              "-mr-2 flex size-9 items-center justify-center rounded-md text-ink-muted transition-colors duration-150 hover:bg-white/5 hover:text-ink",
              focusRingDark,
            )}
          >
            <X aria-hidden className="size-5" />
          </button>
        ) : null}
      </div>

      {sites.length > 0 ? (
        <div className="shrink-0 px-3 pb-3">
          <SiteSwitcher
            sites={sites}
            isAdmin={isAdmin}
            activeSiteId={activeSiteId}
            activeSite={activeSite}
            onNavigate={onNavigate}
          />
          {!activeSiteId && sites.length > 1 ? (
            <p className="mt-2 px-1 text-xs text-ink-muted">{t("Välj en sajt för att börja", "Choose a site to get started")}</p>
          ) : null}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4" data-sidebar-nav="">
        {activeSiteId ? (
          <nav aria-label={t("Sajtmeny", "Site menu")}>
            <ul className="space-y-0.5">
              {siteNav.map((item) => {
                const href = siteHref(activeSiteId, item.segment);
                return (
                  <li key={item.segment || "overview"}>
                    <NavLink
                      href={href}
                      label={item.label}
                      icon={item.icon}
                      active={isPathActive(pathname, href, item.exact)}
                      onNavigate={onNavigate}
                    />
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        <nav aria-label={t("Konto", "Account")} className={cn(activeSiteId && "mt-6")}>
          <ul className="space-y-0.5">
            {GENERAL_NAV.map((item) => (
              <li key={item.href}>
                <NavLink
                  href={item.href}
                  label={t(item.label)}
                  icon={item.icon}
                  active={isPathActive(pathname, item.href.replace(/\?.*$/, ""), item.href.startsWith("/admin?"))}
                  onNavigate={onNavigate}
                />
              </li>
            ))}
          </ul>
        </nav>

        {isAdmin ? (
          <nav aria-labelledby={adminHeadingId} className="mt-6">
            <p
              id={adminHeadingId}
              className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted"
            >
              Admin
            </p>
            <ul className="space-y-0.5">
              {ADMIN_NAV.map((item) => (
                <li key={item.href}>
                  <NavLink
                    href={item.href}
                    label={t(item.label)}
                    icon={item.icon}
                    active={isPathActive(pathname, item.href)}
                    onNavigate={onNavigate}
                  />
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>

      <div className="shrink-0 border-t border-white/10 p-3">
        <UserMenu user={user} pathname={pathname} logoutAction={logoutAction} onNavigate={onNavigate} />
      </div>
    </div>
  );
}

function NavLink({
  href,
  label,
  icon: Icon,
  active,
  onNavigate,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active: boolean;
  onNavigate?: () => void;
}) {
  return (
    <Link
      href={href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors duration-150",
        focusRingDark,
        active
          ? "bg-brand-400/10 font-medium text-brand-300 before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-400"
          : "text-ink-muted hover:bg-white/5 hover:text-ink",
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "size-4 shrink-0 transition-colors duration-150",
          active ? "text-brand-400" : "text-ink-subtle group-hover:text-ink",
        )}
      />
      <span className="truncate">{label}</span>
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Popover-hjälp: stäng vid klick utanför
// ---------------------------------------------------------------------------

function useClickOutside(open: boolean, rootRef: React.RefObject<HTMLElement | null>, onOutside: () => void) {
  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) onOutside();
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open, rootRef, onOutside]);
}

/** Stäng när fokus flyttas (t.ex. med Tab) till ett element utanför popovern. */
function blurOutside(event: React.FocusEvent<HTMLElement>, close: () => void) {
  const next = event.relatedTarget as Node | null;
  if (next && !event.currentTarget.contains(next)) close();
}

// ---------------------------------------------------------------------------
// Sajtväljare
// ---------------------------------------------------------------------------

function SiteSwitcher({
  sites,
  isAdmin,
  activeSiteId,
  activeSite,
  onNavigate,
}: {
  sites: Site[];
  isAdmin: boolean;
  activeSiteId: string | null;
  activeSite: Site | null;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const t = useT();
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(open, rootRef, close);

  // Flytta fokus till aktiv (eller första) sajt när listan öppnas.
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    const target =
      list?.querySelector<HTMLElement>('[role="option"][aria-selected="true"]') ??
      list?.querySelector<HTMLElement>('[role="option"]');
    target?.focus();
  }, [open]);

  // Kund med exakt en sajt: statisk rad.
  if (!isAdmin && sites.length === 1) {
    const only = sites[0];
    return (
      <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2">
        <Avatar name={only.name} size={28} className="rounded-md" />
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-ink">{only.name}</p>
          {only.domain ? <p className="truncate text-xs text-ink-muted">{displayDomain(only.domain)}</p> : null}
        </div>
      </div>
    );
  }

  const current = activeSite ?? null;

  function onListKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const options = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    if (options.length === 0) return;
    const index = options.indexOf(document.activeElement as HTMLElement);
    let next: number | null = null;
    if (event.key === "ArrowDown") next = index < 0 ? 0 : Math.min(index + 1, options.length - 1);
    else if (event.key === "ArrowUp") next = index < 0 ? options.length - 1 : Math.max(index - 1, 0);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = options.length - 1;
    if (next !== null) {
      event.preventDefault();
      options[next]?.focus();
    }
  }

  function select() {
    setOpen(false);
    onNavigate?.();
  }

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
      onBlur={(event) => blurOutside(event, close)}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(event) => {
          if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-2 text-left transition-colors duration-150 hover:border-white/15 hover:bg-white/[0.07]",
          focusRingDark,
          open && "border-white/15 bg-white/[0.07]",
        )}
      >
        {current ? (
          <Avatar name={current.name} size={28} className="rounded-md" />
        ) : (
          <span
            aria-hidden
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md border border-dashed border-white/20 text-ink-subtle"
          >
            <LayoutDashboard className="size-3.5" />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="sr-only">{t("Byt sajt. Vald sajt:", "Switch site. Selected site:")} </span>
          <span className={cn("block truncate text-sm", current ? "font-medium text-ink" : "text-ink-muted")}>
            {current ? current.name : t("Välj sajt…", "Choose a site…")}
          </span>
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-ink-subtle" />
      </button>

      {open ? (
        <div className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-lg border border-white/10 bg-space-800 shadow-xl shadow-black/40 animate-slide-up-fade">
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={t("Sajter", "Sites")}
            onKeyDown={onListKeyDown}
            className="max-h-72 overflow-y-auto p-1"
          >
            {sites.map((site) => {
              const selected = site.id === activeSiteId;
              return (
                <Link
                  key={site.id}
                  href={siteHref(site.id, "")}
                  role="option"
                  aria-selected={selected}
                  tabIndex={-1}
                  onClick={select}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-left transition-colors duration-150 hover:bg-white/5 focus:bg-white/[0.08] focus-visible:outline-none",
                    selected && "bg-brand-400/10",
                  )}
                >
                  <Avatar name={site.name} size={24} className="rounded-md" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-ink">{site.name}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {site.domain ? displayDomain(site.domain) : t("Ingen domän", "No domain")}
                    </span>
                  </span>
                  {selected ? <Check aria-hidden className="size-4 shrink-0 text-brand-400" /> : null}
                </Link>
              );
            })}
          </div>
          {isAdmin ? (
            <div className="border-t border-white/10 p-1">
              <Link
                href="/admin"
                onClick={select}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2 py-2 text-sm text-ink-muted transition-colors duration-150 hover:bg-white/5 hover:text-ink",
                  focusRingDark,
                )}
              >
                <LayoutDashboard aria-hidden className="size-4 text-ink-subtle" />
                {t("Alla sajter", "All sites")}
              </Link>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Användarmeny
// ---------------------------------------------------------------------------

function UserMenu({
  user,
  pathname,
  logoutAction,
  onNavigate,
}: {
  user: AdminShellUser;
  pathname: string;
  logoutAction: () => Promise<void>;
  onNavigate?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const t = useT();
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(open, rootRef, close);

  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLElement>("a[href], button")?.focus();
  }, [open]);

  const displayName = user.name || user.email;
  const accountActive = isPathActive(pathname, "/admin/konto");
  const billingActive = isPathActive(pathname, "/admin/abonnemang");

  const itemClass = cn(
    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm text-ink-muted transition-colors duration-150 hover:bg-white/5 hover:text-ink",
    focusRingDark,
  );

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          setOpen(false);
          buttonRef.current?.focus();
        }
      }}
      onBlur={(event) => blurOutside(event, close)}
    >
      {open ? (
        <div
          ref={menuRef}
          id={menuId}
          className="absolute inset-x-0 bottom-full z-30 mb-1 rounded-lg border border-white/10 bg-space-800 p-1 shadow-xl shadow-black/40 animate-slide-up-fade"
        >
          <Link
            href="/admin/konto"
            aria-current={accountActive ? "page" : undefined}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className={cn(itemClass, accountActive && "bg-brand-400/10 text-brand-300")}
          >
            <UserRound aria-hidden className={cn("size-4", accountActive ? "text-brand-400" : "text-ink-subtle")} />
            {t("Mitt konto", "My account")}
          </Link>
          <Link
            href="/admin/abonnemang"
            aria-current={billingActive ? "page" : undefined}
            onClick={() => {
              setOpen(false);
              onNavigate?.();
            }}
            className={cn(itemClass, billingActive && "bg-brand-400/10 text-brand-300")}
          >
            <CreditCard aria-hidden className={cn("size-4", billingActive ? "text-brand-400" : "text-ink-subtle")} />
            {t("Abonnemang", "Subscription")}
          </Link>
          <LanguageSwitch className={itemClass} />
          <form action={logoutAction}>
            <button type="submit" className={itemClass}>
              <LogOut aria-hidden className="size-4 text-ink-subtle" />
              {t("Logga ut", "Log out")}
            </button>
          </form>
        </div>
      ) : null}

      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={t(`Kontomeny för ${displayName}`, `Account menu for ${displayName}`)}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-white/5",
          focusRingDark,
          open && "bg-white/5",
        )}
      >
        <Avatar name={displayName} size={32} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-ink">{user.name || t("Mitt konto", "My account")}</span>
          <span className="block truncate text-xs text-ink-muted">{user.email}</span>
        </span>
        <ChevronUp
          aria-hidden
          className={cn("size-4 shrink-0 text-ink-subtle transition-transform duration-150", open && "rotate-180")}
        />
      </button>
    </div>
  );
}
