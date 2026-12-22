import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { ArrowRight, BarChart3, CircleCheck, Plus, RefreshCw, Search } from "lucide-react";
import { db, seoMeta, sites } from "@/lib/db";
import { hasPermission, requireAnyPermission } from "@/lib/permissions/guard";
import { createSeoMeta, runSeoScoreNow } from "@/lib/actions/seo";
import { displayDomain } from "@/lib/site-url";
import { cn } from "@/lib/cn";
import { formatDateTime, formatNumber, formatPercentChange, relativeTime } from "@/lib/format";
import { getTrafficBreakdown, getTrafficSummary, type TrafficBreakdownRow, type TrafficSummary } from "@/lib/traffic";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";
import { localizeFinding } from "@/lib/seo-score/finding-text";
import { getLatestSeoScore, loadContentInput, scoreContent, type Finding, type SeoScore } from "@/lib/seo-score";
import { CodeBlock } from "@/components/admin/CodeBlock";
import { ScoreRing, scoreLabel } from "@/components/admin/ScoreRing";
import { TrafficChart } from "@/components/admin/TrafficChart";
import { countryFlag, countryName, deviceLabel, pathLabel, sourceLabel } from "@/components/admin/traffic-labels";
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SubmitButton,
} from "@/components/ui";
import { SiteFavicon } from "@/components/admin/SiteFavicon";
import { DraftBadge } from "@/components/admin/DraftBadge";
import { draftKey, getDraftBadges } from "@/lib/content/badges";

/** "Räkna om" kör PageSpeed och kan ta upp till 60 s (docs/SEO-TRAFIK.md §6). */
export const maxDuration = 90;

const TITLE_LIMIT = 60;
const DESCRIPTION_LIMIT = 160;
const MAX_FINDINGS = 5;
const TOP_N = 8;

type Period = 7 | 30;

const SCORE_FLASH: Record<string, { tone: "success" | "info" | "danger"; text: UiText }> = {
  ok: { tone: "success", text: tx("Poängen är uppdaterad.", "The score has been updated.") },
  recent: { tone: "info", text: tx("Nyss beräknad – vänta 10 minuter innan du räknar om igen.", "Calculated just now – wait 10 minutes before recalculating.") },
  failed: { tone: "danger", text: tx("Kunde inte räkna om – försök igen.", "Couldn't recalculate – try again.") },
};

const analyticsSnippet = (t: T) => `export { POST } from "sitecms-next/analytics";   // app/api/sitecms/events/route.ts
<SitecmsAnalytics />                                // ${t("sist i <body> i app/layout.tsx", "last in <body> in app/layout.tsx")}`;

function lengthTone(length: number, limit: number) {
  return length > 0 && length <= limit ? "success" : "warning";
}

/** Poängkortets data: sparad rad, eller innehållspoäng räknad direkt när ingen rad finns. */
type ScoreView =
  | { kind: "stored"; score: SeoScore }
  | { kind: "live"; score: number; findings: Finding[] }
  | { kind: "unavailable" };

async function loadScore(siteId: string): Promise<ScoreView> {
  try {
    const stored = await getLatestSeoScore(siteId);
    if (stored) return { kind: "stored", score: stored };
  } catch (err) {
    console.error(`seo/page: kunde inte läsa seo_scores för ${siteId}`, err);
  }
  try {
    const live = scoreContent(await loadContentInput(siteId));
    return { kind: "live", score: live.score, findings: live.findings };
  } catch (err) {
    console.error(`seo/page: kunde inte räkna innehållspoäng för ${siteId}`, err);
    return { kind: "unavailable" };
  }
}

type TrafficView = {
  summary: TrafficSummary;
  paths: TrafficBreakdownRow[];
  sources: TrafficBreakdownRow[];
  countries: TrafficBreakdownRow[];
  devices: TrafficBreakdownRow[];
} | null;

async function loadTraffic(siteId: string, period: Period): Promise<TrafficView> {
  try {
    const summary = await getTrafficSummary(siteId, period);
    if (!summary.hasData) return { summary, paths: [], sources: [], countries: [], devices: [] };
    const [paths, sources, countries, devices] = await Promise.all([
      getTrafficBreakdown(siteId, period, "path", TOP_N),
      getTrafficBreakdown(siteId, period, "source", TOP_N),
      getTrafficBreakdown(siteId, period, "country", TOP_N),
      getTrafficBreakdown(siteId, period, "device", TOP_N),
    ]);
    return { summary, paths, sources, countries, devices };
  } catch (err) {
    console.error(`seo/page: kunde inte läsa trafik för ${siteId}`, err);
    return null;
  }
}

export default async function SeoListPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ period?: string; score?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: sidan kräver seo.edit eller traffic.view; varje del visas bara med sin behörighet.
  const access = await requireAnyPermission(siteId, ["seo.edit", "traffic.view"]);
  const isOwner = access.isOwner;
  const canSeo = hasPermission(access, "seo.edit");
  const canTraffic = hasPermission(access, "traffic.view");
  const { period: periodParam, score: scoreParam } = await searchParams;
  const period: Period = periodParam === "30" ? 30 : 7;

  const t = await getT();
  const badges = await getDraftBadges(siteId);
  const [rows, [site], scoreView, traffic] = await Promise.all([
    canSeo ? db.select().from(seoMeta).where(eq(seoMeta.siteId, siteId)).orderBy(asc(seoMeta.pageSlug)) : Promise.resolve([]),
    db.select({ name: sites.name, domain: sites.domain }).from(sites).where(eq(sites.id, siteId)).limit(1),
    canSeo ? loadScore(siteId) : Promise.resolve<ScoreView>({ kind: "unavailable" }),
    canTraffic ? loadTraffic(siteId, period) : Promise.resolve<TrafficView>(null),
  ]);

  const base = `/admin/sites/${siteId}`;
  const host = displayDomain(site?.domain) || t("din-sajt.se", "your-site.com");
  const siteName = site?.name ?? "";
  const initial = (siteName.trim()[0] ?? host[0] ?? "?").toUpperCase();
  const flash = scoreParam ? SCORE_FLASH[scoreParam] : undefined;

  const findings: Finding[] =
    scoreView.kind === "stored" ? scoreView.score.findings : scoreView.kind === "live" ? scoreView.findings : [];
  const topFindings = [...findings]
    .sort((a, b) => b.points - a.points)
    .slice(0, MAX_FINDINGS)
    .map((finding) => localizeFinding(finding, t));

  return (
    <div className="space-y-6">
      <PageHeader
        className="mb-0"
        title={canSeo && canTraffic ? t("SEO & Trafik", "SEO & Traffic") : canSeo ? "SEO" : t("Trafik", "Traffic")}
        description={
          canSeo && canTraffic
            ? t("Hur sajten mår i Google, vilka som besöker den och vad du kan förbättra.", "How the site is doing in Google, who visits it and what you can improve.")
            : canSeo
              ? t("Hur sajten mår i Google och vad du kan förbättra.", "How the site is doing in Google and what you can improve.")
              : t("Vilka som besöker sajten.", "Who visits the site.")
        }
      />

      {flash ? <Alert tone={flash.tone}>{t(flash.text)}</Alert> : null}

      {canSeo ? (
        <>
        {/* 1. Poängkort */}
        <Card>
          <CardHeader
            actions={
              isOwner ? (
                <form action={runSeoScoreNow.bind(null, siteId)}>
                  <SubmitButton variant="secondary" size="sm" icon={<RefreshCw />} pendingText={t("Räknar…", "Calculating…")}>
                    {t("Räkna om", "Recalculate")}
                  </SubmitButton>
                </form>
              ) : null
            }
          >
            <CardTitle>{t("SEO-poäng", "SEO score")}</CardTitle>
            <CardDescription>{t("Innehållet i panelen väger 60 %, Googles mätning av sajten 40 %.", "The content in the panel counts for 60%, Google's measurement of the site for 40%.")}</CardDescription>
          </CardHeader>
          <CardContent>
            {scoreView.kind === "unavailable" ? (
              <p className="text-sm text-neutral-500">{t("Poängen kunde inte beräknas just nu. Försök igen om en stund.", "The score couldn't be calculated right now. Try again in a moment.")}</p>
            ) : (
              <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
                <ScoreRing t={t} score={scoreView.kind === "stored" ? scoreView.score.score : scoreView.score} />
                <div className="min-w-0 flex-1 space-y-3">
                  <p className="text-sm font-medium text-neutral-900">
                    {scoreLabel(scoreView.kind === "stored" ? scoreView.score.score : scoreView.score, t)}
                    <span className="font-normal text-neutral-500"> · {t("av 100 möjliga", "out of 100")}</span>
                  </p>
                  <dl className="grid grid-cols-2 gap-3 sm:max-w-sm">
                    <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
                      <dt className="text-xs text-neutral-500">{t("Innehåll", "Content")}</dt>
                      <dd className="text-lg font-semibold tabular-nums text-neutral-900">
                        {scoreView.kind === "stored" ? scoreView.score.contentScore : scoreView.score}
                      </dd>
                    </div>
                    <div className="rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2">
                      <dt className="text-xs text-neutral-500">{"Google (Lighthouse)"}</dt>
                      <dd className="text-lg font-semibold tabular-nums text-neutral-900">
                        {scoreView.kind === "stored" && scoreView.score.lighthouseScore !== null ? (
                          scoreView.score.lighthouseScore
                        ) : (
                          <span className="text-neutral-400">–</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs text-neutral-500">
                    {scoreView.kind === "stored" ? (
                      <>
                        {t("Beräknad", "Calculated")}{" "}
                        <time
                          dateTime={scoreView.score.createdAt.toISOString()}
                          title={formatDateTime(scoreView.score.createdAt, t.lang)}
                        >
                          {relativeTime(scoreView.score.createdAt, new Date(), t.lang)}
                        </time>
                        {scoreView.score.lighthouseScore === null ? t(" · Google-mätning saknas för den här körningen", " · no Google measurement for this run") : null}
                      </>
                    ) : (
                      t("Google-mätning körs varje natt", "Google measurement runs every night")
                    )}
                  </p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 2. Att fixa */}
        <Card>
          <CardHeader>
            <CardTitle>{t("Att fixa", "To fix")}</CardTitle>
            <CardDescription>{t("Det som drar ned poängen mest, i ordning.", "What lowers the score the most, in order.")}</CardDescription>
          </CardHeader>
          <CardContent>
            {topFindings.length === 0 ? (
              <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
                <CircleCheck aria-hidden className="size-4 shrink-0 text-emerald-600" />
                {t("Allt ser bra ut – inget att åtgärda just nu.", "Everything looks good – nothing to fix right now.")}
              </p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {topFindings.map((finding) => (
                  <li key={finding.id} className="flex flex-wrap items-start gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <span
                      aria-hidden
                      className={cn(
                        "mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg text-xs font-semibold tabular-nums",
                        finding.severity === "high"
                          ? "bg-red-50 text-red-700"
                          : finding.severity === "medium"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-neutral-100 text-neutral-600",
                      )}
                    >
                      −{finding.points}
                    </span>
                    <span className="min-w-0 flex-1 basis-48">
                      <span className="block text-sm text-neutral-900">{finding.title}</span>
                      {finding.detail ? <span className="mt-0.5 block text-xs text-neutral-500">{finding.detail}</span> : null}
                    </span>
                    {finding.href ? (
                      <ButtonLink href={`${base}${finding.href}`} variant="secondary" size="sm">
                        {t("Åtgärda", "Fix")}
                      </ButtonLink>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        </>
      ) : null}

      {/* 3. Trafik */}
      {canTraffic ? (
        <section aria-labelledby="trafik-rubrik" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="trafik-rubrik" className="text-base font-semibold text-neutral-900">
                {t("Trafik", "Traffic")}
              </h2>
              <p className="text-sm text-neutral-500">{t("Egen mätning utan cookies – inga besökare spåras.", "Our own cookie-free measurement – no visitors are tracked.")}</p>
            </div>
            {traffic?.summary.hasData ? (
              <nav aria-label={t("Period", "Period")} className="flex gap-1 rounded-lg border border-neutral-200 bg-white p-0.5">
                {([7, 30] as Period[]).map((days) => (
                  <Link
                    key={days}
                    href={`${base}/seo${days === 7 ? "" : "?period=30"}`}
                    scroll={false}
                    aria-current={period === days ? "page" : undefined}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50",
                      period === days ? "bg-neutral-900 text-white" : "text-neutral-600 hover:bg-neutral-100",
                    )}
                  >
                    {days} {t("dagar", "days")}
                  </Link>
                ))}
              </nav>
            ) : null}
          </div>

          {traffic === null ? (
            <Alert tone="warning">{t("Trafiken kunde inte läsas just nu. Ladda om sidan om en stund.", "Traffic couldn't be loaded right now. Reload the page in a moment.")}</Alert>
          ) : !traffic.summary.hasData ? (
            <EmptyState
              icon={<BarChart3 />}
              title={t("Ingen trafik ännu", "No traffic yet")}
              description={t("Lägg till två rader i sajtens kod så börjar besöken räknas – cookiefritt och utan samtyckesruta.", "Add two lines to the site's code and visits start being counted – without cookies or a consent banner.")}
              className="px-4 sm:px-6"
              action={
                <div className="w-full max-w-xl space-y-3 text-left">
                  <CodeBlock code={analyticsSnippet(t)} language="tsx" maxHeight={null} />
                  <p className="text-center text-sm">
                    <Link
                      href="/docs#trafik"
                      className="inline-flex items-center gap-1 rounded-md font-medium text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
                    >
                      {t("Så fungerar trafikmätningen", "How traffic measurement works")}
                      <ArrowRight aria-hidden className="size-4" />
                    </Link>
                  </p>
                </div>
              }
            />
          ) : (
            <TrafficSection traffic={traffic} period={period} t={t} />
          )}
        </section>
      ) : null}

      {/* 4. Befintlig SEO-lista */}
      {canSeo ? (
        <section aria-labelledby="seo-lista-rubrik" className="space-y-4">
          <div>
            <h2 id="seo-lista-rubrik" className="text-base font-semibold text-neutral-900">
              {t("Så visas sidorna i Google", "How your pages appear in Google")}
            </h2>
            <p className="text-sm text-neutral-500">{t("Titel och beskrivning per sida.", "Title and description for each page.")}</p>
          </div>

          {rows.length === 0 ? (
            <EmptyState
              icon={<Search />}
              title={t("Ingen SEO-information ännu", "No SEO information yet")}
              description={t("Lägg till en sida nedan för att styra hur den visas i Google.", "Add a page below to control how it appears in Google.")}
            />
          ) : (
            <ul className="space-y-3">
              {rows.map((entry) => {
                const title = entry.title?.trim() ?? "";
                const description = entry.description?.trim() ?? "";
                const path = entry.pageSlug.replace(/^\/+/, "");

                return (
                  <li key={entry.id}>
                    <Link
                      href={`${base}/seo/${entry.id}`}
                      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
                    >
                      <Card interactive className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-3">
                            <SiteFavicon host={host} fallback={initial} />
                            <p className="min-w-0 truncate text-xs text-neutral-500">
                              {"https://"}
                              {host}
                              {path ? ` › ${path}` : ""}
                            </p>
                          </div>
                          <p
                            className={cn(
                              "mt-2 truncate text-base",
                              title ? "text-brand-700" : "italic text-neutral-400",
                            )}
                          >
                            {title || t("Ingen titel angiven ännu", "No title set yet")}
                          </p>
                          <p
                            className={cn(
                              "mt-0.5 line-clamp-2 text-sm",
                              description ? "text-neutral-600" : "italic text-neutral-400",
                            )}
                          >
                            {description || t("Ingen beskrivning angiven ännu", "No description set yet")}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
                          <DraftBadge status={badges.get(draftKey("seo", entry.pageSlug))} />
                          <Badge tone={lengthTone(title.length, TITLE_LIMIT)}>
                            {t("Titel", "Title")} {title.length}/{TITLE_LIMIT}
                          </Badge>
                          <Badge tone={lengthTone(description.length, DESCRIPTION_LIMIT)}>
                            {t("Beskrivning", "Description")} {description.length}/{DESCRIPTION_LIMIT}
                          </Badge>
                        </div>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          <Card>
            <CardHeader>
              <CardTitle>{t("Lägg till SEO för fler sidor", "Add SEO for more pages")}</CardTitle>
              <CardDescription>
                {t('Ange sidans adress utan snedstreck och domän, t.ex. "om-oss" eller "kontakt".', 'Enter the page address without slashes or domain, e.g. "about-us" or "contact".')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form action={createSeoMeta.bind(null, siteId)} className="flex flex-wrap items-end gap-3">
                <Field htmlFor="pageSlug" label={t("Sidans adress", "Page address")} className="min-w-0 flex-1 basis-60">
                  <Input
                    id="pageSlug"
                    name="pageSlug"
                    type="text"
                    required
                    placeholder={t("om-oss", "about-us")}
                  />
                </Field>
                <SubmitButton icon={<Plus />} pendingText={t("Lägger till…", "Adding…")}>
                  {t("Lägg till", "Add")}
                </SubmitButton>
              </form>
            </CardContent>
          </Card>
        </section>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Trafik-sektionen (bara när det finns data)
// ---------------------------------------------------------------------------

function TrafficSection({ traffic, period, t }: { traffic: NonNullable<TrafficView>; period: Period; t: T }) {
  const { summary } = traffic;
  const kpis: { label: string; value: number; change: string | null; hint: string }[] = [
    {
      label: t("Besökare", "Visitors"),
      value: summary.visitors,
      change: formatPercentChange(summary.visitors, summary.prevVisitors, t.lang),
      hint: t(`${formatNumber(summary.prevVisitors)} föregående ${period} dagar`, `${formatNumber(summary.prevVisitors, t.lang)} in the previous ${period} days`),
    },
    {
      label: t("Sidvisningar", "Page views"),
      value: summary.views,
      change: formatPercentChange(summary.views, summary.prevViews, t.lang),
      hint: t(`${formatNumber(summary.prevViews)} föregående ${period} dagar`, `${formatNumber(summary.prevViews, t.lang)} in the previous ${period} days`),
    },
  ];

  const columns: { title: string; rows: TrafficBreakdownRow[]; render: (value: string) => React.ReactNode }[] = [
    { title: t("Sidor", "Pages"), rows: traffic.paths, render: (v) => <span className="font-mono text-xs">{pathLabel(v, t)}</span> },
    { title: t("Källor", "Sources"), rows: traffic.sources, render: (v) => sourceLabel(v, t) },
    {
      title: t("Länder", "Countries"),
      rows: traffic.countries,
      render: (v) => (
        <>
          <span aria-hidden className="mr-1.5">
            {countryFlag(v)}
          </span>
          {countryName(v, t.lang)}
        </>
      ),
    },
    { title: t("Enheter", "Devices"), rows: traffic.devices, render: (v) => deviceLabel(v, t) },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4 sm:p-5">
            <p className="text-sm text-neutral-500">{kpi.label}</p>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <p className="text-2xl font-semibold tabular-nums text-neutral-900">{formatNumber(kpi.value, t.lang)}</p>
              {kpi.change === null ? (
                <span className="text-sm text-neutral-400" title={t("Ingen trafik föregående period att jämföra med", "No traffic in the previous period to compare with")}>
                  –
                </span>
              ) : (
                <Badge tone={kpi.change.startsWith("+") ? "success" : kpi.change.startsWith("−") ? "danger" : "neutral"}>
                  {kpi.change}
                </Badge>
              )}
            </div>
            <p className="mt-1 text-xs text-neutral-500">{kpi.hint}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("Per dag", "Per day")}</CardTitle>
          <CardDescription>{t(`Senaste ${period} dagarna, UTC-dygn.`, `Last ${period} days, UTC days.`)}</CardDescription>
        </CardHeader>
        <CardContent>
          <TrafficChart series={summary.series} t={t} />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {columns.map((column) => (
          <Card key={column.title} className="min-w-0">
            <CardHeader>
              <CardTitle>{column.title}</CardTitle>
            </CardHeader>
            <CardContent>
              {column.rows.length === 0 ? (
                <p className="text-sm text-neutral-500">{t("Inget under perioden.", "Nothing in this period.")}</p>
              ) : (
                <ol className="space-y-3">
                  {column.rows.map((row) => (
                    <li key={row.value} className="min-w-0">
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate text-neutral-800" title={row.value}>
                          {column.render(row.value)}
                        </span>
                        <span className="shrink-0 tabular-nums text-neutral-600">
                          {formatNumber(row.views, t.lang)}
                          <span className="ml-1.5 text-xs text-neutral-400">{Math.round(row.share * 100)}{t(" %", "%")}</span>
                        </span>
                      </div>
                      <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-neutral-100">
                        <div
                          className="h-full rounded-full bg-brand-600"
                          style={{ width: `${Math.max(2, Math.min(100, Math.round(row.share * 100)))}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
