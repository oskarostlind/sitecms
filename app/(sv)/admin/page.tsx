import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, Globe, Plus } from "lucide-react";
import { requireUser, getUserSites } from "@/lib/guard";
import { sitesWithPermission } from "@/lib/permissions/content-guard";
import { Alert, Avatar, Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { formatDateTime, formatNumber, relativeTime } from "@/lib/format";
import { displayDomain } from "@/lib/site-url";
import { getVisitorSeriesForSites, type DayPoint } from "@/lib/traffic";
import { getScoresForSitesOrLive } from "@/lib/seo-score";
import { Sparkline } from "@/components/admin/Sparkline";
import { scoreTone } from "@/components/admin/ScoreRing";
import { getT } from "@/lib/ui-lang-server";

/** Trafik och poäng får aldrig fälla listan (nya/tomma tabeller) → tom Map vid fel. */
async function safeMap<K, V>(label: string, promise: Promise<Map<K, V>>): Promise<Map<K, V>> {
  try {
    return await promise;
  } catch (err) {
    console.error(`admin: ${label} misslyckades`, err);
    return new Map();
  }
}

export default async function AdminHomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; list?: string }>;
}) {
  const t = await getT();
  const { error, list } = await searchParams;
  const user = await requireUser();
  const sites = await getUserSites(user);
  const isAdmin = user.role === "admin";

  // Ett enda ställe att vara på → hoppa dit direkt, utom när listan uttryckligen begärs.
  if (sites.length === 1 && !list) {
    redirect(`/admin/sites/${sites[0].id}`);
  }

  const sorted = [...sites].sort((a, b) => a.name.localeCompare(b.name, "sv"));
  const siteIds = sorted.map((site) => site.id);

  // En query för alla sajter per källa (docs/SEO-TRAFIK.md §8).
  // Fas 4: trafik bara för sajter med traffic.view, poäng bara med seo.edit.
  const [trafficSiteIds, seoSiteIds] = await Promise.all([
    sitesWithPermission(user, siteIds, "traffic.view"),
    sitesWithPermission(user, siteIds, "seo.edit"),
  ]);
  const [visitorSeries, scores] = await Promise.all([
    safeMap<string, DayPoint[]>("getVisitorSeriesForSites", getVisitorSeriesForSites(trafficSiteIds, 7)),
    // Sparad poäng, annars innehållspoängen direkt (en ny sajt får ett tal i stället för "–").
    safeMap<string, number>("getScoresForSitesOrLive", getScoresForSitesOrLive(seoSiteIds)),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Dina sajter", "Your sites")}
        description={
          isAdmin
            ? t("Alla sajter i systemet. Välj en sajt för att ändra dess innehåll.", "All sites in the system. Choose a site to change its content.")
            : t("Välj vilken sajt du vill hantera.", "Choose which site you want to manage.")
        }
        actions={
          <ButtonLink href="/admin/sites/new" icon={<Plus />}>
            {t("Ny sajt", "New site")}
          </ButtonLink>
        }
        className="mb-0"
      />

      {error === "forbidden" ? (
        <Alert tone="warning" title={t("Du har inte åtkomst till den sajten", "You don't have access to that site")}>
          {t("Välj en av dina sajter nedan i stället.", "Choose one of your sites below instead.")}
        </Alert>
      ) : null}

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Building2 />}
          title={t("Inga sajter kopplade till ditt konto ännu.", "No sites are linked to your account yet.")}
          description={t("Skapa en sajt för att komma igång, eller be sajtens ägare att bjuda in dig.", "Create a site to get started, or ask the site owner to invite you.")}
          action={
            isAdmin ? (
              <ButtonLink href="/admin/sites/new" icon={<Plus />}>
                {t("Skapa din första sajt", "Create your first site")}
              </ButtonLink>
            ) : null
          }
        />
      ) : (
        <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {sorted.map((site) => {
            const domain = displayDomain(site.domain);
            const series = visitorSeries.get(site.id) ?? [];
            const visitors = series.reduce((sum, point) => sum + point.visitors, 0);
            const score = scores.get(site.id);
            return (
              <li key={site.id} className="min-w-0">
                <Link
                  href={`/admin/sites/${site.id}`}
                  className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
                >
                  <Card interactive className="flex h-full flex-col p-5">
                    <div className="flex items-start gap-3">
                      <Avatar name={site.name} size={44} className="rounded-lg" />
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-base font-semibold text-neutral-900">{site.name}</h2>
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-neutral-500">
                          <Globe aria-hidden className="size-3.5 shrink-0 text-neutral-400" />
                          {domain ? (
                            <span className="truncate">{domain}</span>
                          ) : (
                            <span className="truncate italic text-neutral-400">{t("Ingen domän angiven", "No domain set")}</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {/* Trafik + poäng */}
                    <div className="mt-4 flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm text-neutral-700">
                          <span className="font-medium tabular-nums text-neutral-900">{formatNumber(visitors, t.lang)}</span>{" "}
                          {t("besökare · 7 dagar", "visitors · 7 days")}
                        </p>
                        <Sparkline
                          points={series.map((point) => point.visitors)}
                          ariaLabel={t(`${site.name}: besökare per dag, senaste 7 dagarna`, `${site.name}: visitors per day, last 7 days`)}
                          className="mt-1 h-6 w-full max-w-40"
                        />
                      </div>
                      {typeof score === "number" ? (
                        <Badge tone={scoreTone(score)} dot title={t(`SEO-poäng ${score} av 100`, `SEO score ${score} out of 100`)}>
                          SEO {score}
                        </Badge>
                      ) : (
                        <Badge tone="neutral" title={t("Ingen SEO-poäng beräknad ännu", "No SEO score calculated yet")}>
                          SEO –
                        </Badge>
                      )}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-neutral-100 pt-3 text-xs text-neutral-500">
                      <span title={formatDateTime(site.updatedAt, t.lang)}>{t("Uppdaterad", "Updated")} {relativeTime(site.updatedAt, undefined, t.lang)}</span>
                      <ArrowRight
                        aria-hidden
                        className="size-4 shrink-0 text-neutral-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-brand-600"
                      />
                    </div>
                  </Card>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
