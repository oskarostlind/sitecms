import Link from "next/link";
import { webhookText } from "@/lib/webhook-text";
import { notFound } from "next/navigation";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import {
  ChevronRight,
  CircleCheck,
  ExternalLink,
  FilePenLine,
  FileText,
  Gauge,
  Image as ImageIcon,
  Info,
  ImageOff,
  Newspaper,
  PenLine,
  Plus,
  Search,
  BriefcaseBusiness,
  TrendingUp,
  type LucideIcon,
} from "lucide-react";
import { db } from "@/lib/db";
import { auditLogs, blocks, media, pages, posts, seoMeta, services, sites, users } from "@/lib/db/schema";
import { FORBIDDEN_PERMISSION_ERROR, FORBIDDEN_PERMISSION_MESSAGE, hasPermission, requireSiteAccessDetails } from "@/lib/permissions/guard";
import type { Capability } from "@/lib/permissions";
import { describeActivity } from "@/lib/audit-labels";
import { formatDateTime, formatNumber, relativeTime } from "@/lib/format";
import { displayDomain, siteUrl } from "@/lib/site-url";
import { getT } from "@/lib/ui-lang-server";
import { getTrafficSummary, type TrafficSummary } from "@/lib/traffic";
import { getLatestSeoScore, getSeoScoreOrLive, type ScoreOrLive } from "@/lib/seo-score";
import { localizeFinding } from "@/lib/seo-score/finding-text";
import { Sparkline } from "@/components/admin/Sparkline";
import { scoreTextClass } from "@/components/admin/ScoreRing";
import { DraftBadge } from "@/components/admin/DraftBadge";
import { getDraftOverview } from "@/lib/content/badges";
import { filterActivityRows, filterEntityItems, firstEditablePage, listPendingPublishRequests } from "@/lib/permissions/content-guard";
import {
  Alert,
  Avatar,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/components/ui";

const RECENT_ACTIVITY = 5;

const countSql = sql<number>`count(*)::int`;

/** Finding måste dra minst så många poäng för att hamna i "Förslag". */
const MIN_FINDING_POINTS = 4;

/** Trafik och poäng får aldrig fälla översikten (nya/tomma tabeller) → null vid fel. */
async function safe<T>(label: string, promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (err) {
    console.error(`sites/[siteId]: ${label} misslyckades`, err);
    return null;
  }
}

/** Fas 4: vilken behörighet en länk i översikten kräver (efter första segmentet). */
const SEGMENT_PERMISSIONS: Record<string, Capability[]> = {
  pages: ["pages.edit"],
  posts: ["posts.edit"],
  services: ["services.edit"],
  media: ["media.manage"],
  seo: ["seo.edit", "traffic.view"],
  forfragningar: ["quotes.view"],
};

export default async function SiteOverviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { siteId } = await params;
  const { error } = await searchParams;
  const access = await requireSiteAccessDetails(siteId);
  const { isOwner } = access;
  const t = await getT();
  const canTraffic = hasPermission(access, "traffic.view");
  const canSeo = hasPermission(access, "seo.edit");
  // Publicerar förfallna schemalagda utkast först (lat publicering, fas 1).
  // Fas 4: bara utkast för enheter rollen får redigera, och begäranden den får publicera.
  const unpublished = await filterEntityItems(siteId, access, await getDraftOverview(siteId));
  const pendingRequests = await listPendingPublishRequests(siteId, access, t);

  const [
    [site],
    [pagesCountRow],
    pageList,
    [postsCountRow],
    [servicesCountRow],
    [mediaCountRow],
    missingAltRowsAll,
    [seoMissingRow],
    [lastBlockUpdateRow],
    recentActivityAll,
    traffic,
    seoScore,
  ] = await Promise.all([
    db.select().from(sites).where(eq(sites.id, siteId)).limit(1),
    db.select({ count: countSql }).from(pages).where(eq(pages.siteId, siteId)),
    db
      .select({ id: pages.id, title: pages.title, slug: pages.slug })
      .from(pages)
      .where(eq(pages.siteId, siteId))
      .orderBy(asc(pages.sortOrder), asc(pages.createdAt)),
    db
      .select({
        published: sql<number>`count(*) filter (where ${posts.published})::int`,
        drafts: sql<number>`count(*) filter (where not ${posts.published})::int`,
      })
      .from(posts)
      .where(eq(posts.siteId, siteId)),
    db.select({ count: countSql }).from(services).where(eq(services.siteId, siteId)),
    db.select({ count: countSql }).from(media).where(eq(media.siteId, siteId)),
    // Bildblock som har en bild men saknar alt-text, per sida.
    db
      .select({ pageId: blocks.pageId, count: countSql })
      .from(blocks)
      .where(
        and(
          eq(blocks.siteId, siteId),
          eq(blocks.type, "image"),
          sql`coalesce(${blocks.value}, '') <> ''`,
          sql`coalesce(trim(${blocks.alt}), '') = ''`,
        ),
      )
      .groupBy(blocks.pageId),
    db
      .select({ count: countSql })
      .from(seoMeta)
      .where(and(eq(seoMeta.siteId, siteId), sql`coalesce(trim(${seoMeta.description}), '') = ''`)),
    db
      .select({ max: sql<Date | string | null>`max(${blocks.updatedAt})` })
      .from(blocks)
      .where(eq(blocks.siteId, siteId)),
    db
      .select({
        id: auditLogs.id,
        action: auditLogs.action,
        detail: auditLogs.detail,
        userEmail: auditLogs.userEmail,
        userName: users.name,
        createdAt: auditLogs.createdAt,
      })
      .from(auditLogs)
      .leftJoin(users, eq(auditLogs.userId, users.id))
      .where(eq(auditLogs.siteId, siteId))
      .orderBy(desc(auditLogs.createdAt))
      // Egna roller filtreras efteråt (fas 4) — hämta fler så att det blir fem kvar.
      .limit(access.isOwner ? RECENT_ACTIVITY : 50),
    canTraffic ? safe<TrafficSummary>("getTrafficSummary", getTrafficSummary(siteId, 7)) : Promise.resolve(null),
    // Med seo.edit: sparad rad, annars innehållspoängen direkt. Utan seo.edit som förut bara
    // sparad rad (poängen och fynden visas inte för rollen, se visibleStats/visibleTodos).
    canSeo
      ? safe<ScoreOrLive>("getSeoScoreOrLive", getSeoScoreOrLive(siteId))
      : safe<ScoreOrLive | null>(
          "getLatestSeoScore",
          getLatestSeoScore(siteId).then((s) => (s ? { score: s.score, findings: s.findings, stored: true } : null)),
        ),
  ]);

  if (!site) notFound();
  // Fas 4: första sidan rollen får redigera, alt-text-förslag bara för de sidorna, filtrerad logg.
  const firstPage = firstEditablePage(access, pageList);
  const editablePageIds = new Set(pageList.filter((p) => hasPermission(access, "pages.edit", p.slug)).map((p) => p.id));
  const missingAltRows = missingAltRowsAll.filter((row) => editablePageIds.has(row.pageId));
  const recentActivity = filterActivityRows(access, recentActivityAll).slice(0, RECENT_ACTIVITY);

  const lastUpdated =
    lastBlockUpdateRow?.max && new Date(lastBlockUpdateRow.max) > new Date(site.updatedAt)
      ? lastBlockUpdateRow.max
      : site.updatedAt;

  const base = `/admin/sites/${siteId}`;
  const url = siteUrl(site.domain);

  const pagesCount = pagesCountRow?.count ?? 0;
  const publishedCount = postsCountRow?.published ?? 0;
  const draftCount = postsCountRow?.drafts ?? 0;
  const servicesCount = servicesCountRow?.count ?? 0;
  const mediaCount = mediaCountRow?.count ?? 0;
  const missingAltCount = missingAltRows.reduce((sum, row) => sum + row.count, 0);
  const seoMissingCount = seoMissingRow?.count ?? 0;

  // Når ändringarna sajten direkt? Ägaren får en mjuk påminnelse när ingen
  // revalidate-URL är satt (sajten kan ha tidsbaserad ISR och fungera ändå)
  // och en varning när senaste webhooken misslyckades. Redaktörer ser bara en
  // neutral rad, och bara när webhooken faktiskt misslyckats.
  const hasRevalidateUrl = Boolean(site.revalidateUrl?.trim());
  const webhookError = (site.lastWebhookError?.trim() ? webhookText(site.lastWebhookError.trim(), t) : "") || t("okänt fel.", "unknown error.");
  const webhookFailed = hasRevalidateUrl && site.lastWebhookStatus === "failed";
  const ownerDeliveryNotice: { tone: "info" | "warning"; text: string } | null = !isOwner
    ? null
    : !hasRevalidateUrl
      ? {
          tone: "info",
          text: t(
            "Ingen revalidate-URL är inställd — ändringar visas på sajten först när den hämtar nytt innehåll eller byggs om.",
            "No revalidate URL is set — changes won't appear on the site until it fetches new content or is rebuilt.",
          ),
        }
      : webhookFailed
        ? {
            tone: "warning",
            text: t(
              `Senaste uppdateringen nådde inte sajten: ${webhookError}`,
              `The latest update didn't reach the site: ${webhookError}`,
            ),
          }
        : null;
  const showEditorDelayNote = !isOwner && webhookFailed;

  const editStartHref = firstPage ? `${base}/pages/${firstPage.id}` : `${base}/pages`;

  const visitorSeries = traffic?.series.map((p) => p.visitors) ?? [];
  const visitors7 = traffic?.visitors ?? 0;
  const score = seoScore?.score ?? null;

  const visitorsLabel = t("Besökare 7 dagar", "Visitors, 7 days");
  const seoScoreLabel = t("SEO-poäng", "SEO score");
  const stats: {
    label: string;
    value: React.ReactNode;
    hint?: React.ReactNode;
    href: string;
    icon: LucideIcon;
    extra?: React.ReactNode;
  }[] = [
    { label: t("Sidor", "Pages"), value: pagesCount, href: `${base}/pages`, icon: FileText },
    {
      label: t("Inlägg", "Posts"),
      value: publishedCount + draftCount,
      hint: t(
        `${publishedCount} publicerade · ${draftCount} utkast`,
        `${publishedCount} published · ${draftCount} ${draftCount === 1 ? "draft" : "drafts"}`,
      ),
      href: `${base}/posts`,
      icon: Newspaper,
    },
    { label: t("Tjänster", "Services"), value: servicesCount, href: `${base}/services`, icon: BriefcaseBusiness },
    { label: "Media", value: mediaCount, href: `${base}/media`, icon: ImageIcon },
    {
      label: visitorsLabel,
      value: traffic?.hasData ? formatNumber(visitors7, t.lang) : <span className="text-neutral-400">–</span>,
      hint: traffic?.hasData ? undefined : t("Mätning inte igång", "Tracking not started"),
      href: `${base}/seo`,
      icon: TrendingUp,
      extra: traffic?.hasData ? (
        <Sparkline points={visitorSeries} ariaLabel={t("Besökare per dag, senaste 7 dagarna", "Visitors per day, last 7 days")} className="mt-2 h-8 w-full" />
      ) : null,
    },
    {
      label: seoScoreLabel,
      value:
        score === null ? (
          <span className="text-neutral-400">–</span>
        ) : (
          <span className={scoreTextClass(score)}>
            {score}
            <span className="text-base font-normal text-neutral-400"> / 100</span>
          </span>
        ),
      hint:
        score === null
          ? t("Kunde inte räknas just nu", "Couldn't be calculated right now")
          : seoScore && !seoScore.stored
            ? t("Bara innehåll · Google mäts i natt", "Content only · Google is measured tonight")
            : undefined,
      href: `${base}/seo`,
      icon: Gauge,
    },
  ];

  const todos: { key: string; icon: LucideIcon; text: string; href: string }[] = [];
  // Högsta SEO-fyndet först, om det väger tillräckligt.
  const topFinding = seoScore?.findings
    .filter((f) => f.points >= MIN_FINDING_POINTS)
    .sort((a, b) => b.points - a.points)[0];
  if (topFinding) {
    todos.push({
      key: `finding:${topFinding.id}`,
      icon: Gauge,
      text: localizeFinding(topFinding, t).title,
      href: topFinding.href ? `${base}${topFinding.href}` : `${base}/seo`,
    });
  }
  if (missingAltCount > 0 && !topFinding?.id.startsWith("images.alt")) {
    todos.push({
      key: "alt",
      icon: ImageOff,
      text:
        missingAltCount === 1
          ? t("1 bild saknar beskrivning (alt-text)", "1 image has no description (alt text)")
          : t(
              `${missingAltCount} bilder saknar beskrivning (alt-text)`,
              `${missingAltCount} images have no description (alt text)`,
            ),
      // Ligger alla på samma sida – gå direkt dit.
      href: missingAltRows.length === 1 ? `${base}/pages/${missingAltRows[0].pageId}` : `${base}/pages`,
    });
  }
  if (seoMissingCount > 0 && topFinding?.id !== "seo.description.missing") {
    todos.push({
      key: "seo",
      icon: Search,
      text:
        seoMissingCount === 1
          ? t("1 sida saknar SEO-beskrivning", "1 page has no SEO description")
          : t(`${seoMissingCount} sidor saknar SEO-beskrivning`, `${seoMissingCount} pages have no SEO description`),
      href: `${base}/seo`,
    });
  }
  if (draftCount > 0) {
    todos.push({
      key: "drafts",
      icon: FilePenLine,
      text:
        draftCount === 1
          ? t("1 inlägg är ett opublicerat utkast", "1 post is an unpublished draft")
          : t(`${draftCount} inlägg är opublicerade utkast`, `${draftCount} posts are unpublished drafts`),
      href: `${base}/posts`,
    });
  }

  // Fas 4: visa bara det rollen får öppna.
  const hrefAllowed = (href: string) => {
    const segment = href.slice(base.length + 1).split(/[/?#]/)[0];
    const required = SEGMENT_PERMISSIONS[segment];
    return !required || required.some((c) => hasPermission(access, c));
  };
  const visibleStats = stats.filter((stat) =>
    stat.label === visitorsLabel ? canTraffic : stat.label === seoScoreLabel ? canSeo : hrefAllowed(stat.href),
  );
  const visibleTodos = todos.filter((todo) => hrefAllowed(todo.href) && (!todo.key.startsWith("finding:") || canSeo));

  const quickLinks: { label: string; description: string; href: string; icon: LucideIcon }[] = [
    { label: t("Redigera sidor", "Edit pages"), description: t("Ändra texter och bilder på hemsidan.", "Change text and images on the website."), href: `${base}/pages`, icon: FileText },
    { label: t("Skriv ett inlägg", "Write a post"), description: t("Berätta om ett nytt projekt eller en nyhet.", "Share a new project or some news."), href: `${base}/posts/new`, icon: PenLine },
    { label: t("Tjänster & priser", "Services & prices"), description: t("Uppdatera vad du erbjuder och vad det kostar.", "Update what you offer and what it costs."), href: `${base}/services`, icon: BriefcaseBusiness },
    { label: t("SEO & Trafik", "SEO & Traffic"), description: t("Poäng, besökare och hur sidorna visas i Google.", "Score, visitors and how the pages appear in Google."), href: `${base}/seo`, icon: Search },
    { label: t("Mediabibliotek", "Media library"), description: t("Ladda upp och hantera bilder och filer.", "Upload and manage images and files."), href: `${base}/media`, icon: ImageIcon },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        className="mb-0"
        title={site.name}
        description={
          url ? (
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-center gap-1 rounded-md text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
            >
              <span className="truncate">{displayDomain(site.domain)}</span>
              <ExternalLink aria-hidden className="size-3.5 shrink-0" />
              <span className="sr-only">{t("(öppnas i ny flik)", "(opens in a new tab)")}</span>
            </a>
          ) : (
            <span className="italic text-neutral-400">{t("Ingen domän angiven", "No domain set")}</span>
          )
        }
        actions={
          <>
            {hasPermission(access, "pages.edit") ? (
              <ButtonLink href={editStartHref} icon={<FileText />}>
                {t("Redigera startsidan", "Edit the home page")}
              </ButtonLink>
            ) : null}
            {hasPermission(access, "posts.edit") ? (
              <ButtonLink href={`${base}/posts/new`} variant="secondary" icon={<Plus />}>
                {t("Nytt inlägg", "New post")}
              </ButtonLink>
            ) : null}
          </>
        }
      />

      {error === FORBIDDEN_PERMISSION_ERROR ? <Alert tone="danger">{t(FORBIDDEN_PERMISSION_MESSAGE)}</Alert> : null}

      {ownerDeliveryNotice ? (
        <Alert
          tone={ownerDeliveryNotice.tone}
          actions={
            <ButtonLink href={`${base}/integration#revalidate`} variant="secondary" size="sm">
              {t("Gå till integration", "Go to Integration")}
            </ButtonLink>
          }
        >
          <span className="[overflow-wrap:anywhere]">{ownerDeliveryNotice.text}</span>
        </Alert>
      ) : showEditorDelayNote ? (
        <p className="flex items-center gap-2 text-sm text-neutral-500">
          <Info aria-hidden className="size-4 shrink-0 text-neutral-400" />
          {t("Det kan dröja innan ändringar syns på sajten.", "It may take a while before changes appear on the site.")}
        </p>
      ) : null}

      {pendingRequests.length > 0 ? (
        <Card data-testid="publish-requests">
          <CardHeader>
            <CardTitle>{t("Väntar på publicering", "Waiting to be published")}</CardTitle>
            <CardDescription>
              {t(
                "Utkast som någon utan publiceringsrätt har bett dig granska och publicera.",
                "Drafts that someone without publishing rights has asked you to review and publish.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-neutral-100">
              {pendingRequests.map((item) => (
                <li
                  key={`${item.entityType}:${item.entityId}:${item.locale}`}
                  data-testid="publish-request-row"
                  className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-neutral-800">{item.title}</span>
                    <span className="block text-xs text-neutral-500">
                      {t("Begärd av", "Requested by")} {item.requestedBy} ·{" "}
                      <time dateTime={item.requestedAt.toISOString()} title={formatDateTime(item.requestedAt, t.lang)}>
                        {relativeTime(item.requestedAt, undefined, t.lang)}
                      </time>
                    </span>
                  </span>
                  <ButtonLink href={item.href} variant="secondary" size="sm">
                    {t("Granska", "Review")}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {unpublished.length > 0 ? (
        <Card data-testid="unpublished-changes">
          <CardHeader>
            <CardTitle>{t("Opublicerade ändringar", "Unpublished changes")}</CardTitle>
            <CardDescription>
              {t(
                "Sparade utkast som inte syns på sajten än. Öppna dem för att publicera, schemalägga eller förkasta.",
                "Saved drafts that aren't visible on the site yet. Open them to publish, schedule or discard.",
              )}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-neutral-100">
              {unpublished.map((item) => (
                <li key={`${item.type}:${item.entityId}:${item.locale}`} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-neutral-800">{item.title}</span>
                  <DraftBadge status={item.status} />
                  <span className="text-xs text-neutral-500" title={formatDateTime(item.updatedAt, t.lang)}>
                    {relativeTime(item.updatedAt, undefined, t.lang)}
                  </span>
                  <ButtonLink href={item.href} variant="secondary" size="sm">
                    {t("Öppna", "Open")}
                  </ButtonLink>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      {/* Statistik */}
      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {visibleStats.map((stat) => {
          const Icon = stat.icon;
          return (
            <li key={stat.label} className="min-w-0">
              <Link
                href={stat.href}
                className="group block h-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
              >
                <Card interactive className="flex h-full flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      aria-hidden
                      className="flex size-9 items-center justify-center rounded-lg bg-brand-50 text-brand-600"
                    >
                      <Icon className="size-5" />
                    </span>
                    <ChevronRight
                      aria-hidden
                      className="size-4 text-neutral-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-neutral-500"
                    />
                  </div>
                  <p className="mt-3 text-2xl font-semibold text-neutral-900 tabular-nums">{stat.value}</p>
                  <p className="text-sm text-neutral-500">{stat.label}</p>
                  {stat.hint ? <p className="mt-1 text-xs text-neutral-500">{stat.hint}</p> : null}
                  {stat.extra ? <div className="mt-auto">{stat.extra}</div> : null}
                </Card>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Förslag / att göra */}
      <Card>
        <CardHeader>
          <CardTitle>{t("Förslag", "Suggestions")}</CardTitle>
          <CardDescription>{t("Små saker som gör hemsidan bättre.", "Small things that make the website better.")}</CardDescription>
        </CardHeader>
        <CardContent>
          {visibleTodos.length === 0 ? (
            <p className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              <CircleCheck aria-hidden className="size-4 shrink-0 text-emerald-600" />
              {t("Allt ser bra ut – inget att åtgärda just nu.", "Everything looks good – nothing to fix right now.")}
            </p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {visibleTodos.map((todo) => {
                const Icon = todo.icon;
                return (
                  <li key={todo.key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                    <span
                      aria-hidden
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600"
                    >
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1 text-sm text-neutral-800">{todo.text}</span>
                    <ButtonLink href={todo.href} variant="secondary" size="sm">
                      {t("Åtgärda", "Fix")}
                    </ButtonLink>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Senaste aktivitet */}
        <Card className="flex flex-col">
          <CardHeader>
            <CardTitle>{t("Senaste aktivitet", "Recent activity")}</CardTitle>
          </CardHeader>
          <CardContent className="flex-1">
            {recentActivity.length === 0 ? (
              <p className="text-sm text-neutral-500">{t("Ingen aktivitet ännu.", "No activity yet.")}</p>
            ) : (
              <ul className="space-y-4">
                {recentActivity.map((row) => {
                  const who = row.userName || row.userEmail;
                  return (
                    <li key={row.id} className="flex items-start gap-3">
                      <Avatar name={who} size={28} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-neutral-900 [overflow-wrap:anywhere]">{describeActivity(row, t)}</p>
                        <p className="mt-0.5 flex min-w-0 flex-wrap gap-x-1.5 text-xs text-neutral-500">
                          <span className="truncate">{who}</span>
                          <span aria-hidden>·</span>
                          <time dateTime={new Date(row.createdAt).toISOString()} title={formatDateTime(row.createdAt, t.lang)}>
                            {relativeTime(row.createdAt, undefined, t.lang)}
                          </time>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
          <CardFooter className="justify-start">
            <Link
              href={`${base}/aktivitet`}
              className="inline-flex items-center gap-1 rounded-md text-sm font-medium text-brand-700 underline-offset-2 hover:text-brand-800 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2"
            >
              {t("Visa all aktivitet", "View all activity")}
              <ChevronRight aria-hidden className="size-4" />
            </Link>
          </CardFooter>
        </Card>

        {/* Snabbval */}
        <Card>
          <CardHeader>
            <CardTitle>{t("Snabbval", "Quick links")}</CardTitle>
          </CardHeader>
          <CardContent className="px-2 pb-2 sm:px-3 sm:pb-3">
            <ul>
              {quickLinks.filter((link) => hrefAllowed(link.href)).map((link) => {
                const Icon = link.icon;
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors duration-150 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
                    >
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 transition-colors duration-150 group-hover:bg-brand-50 group-hover:text-brand-600"
                      >
                        <Icon className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-medium text-neutral-900">{link.label}</span>
                        <span className="block truncate text-xs text-neutral-500">{link.description}</span>
                      </span>
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-neutral-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-neutral-500"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>

      <p className="text-xs text-neutral-500">{t("Senast uppdaterad", "Last updated")} {formatDateTime(lastUpdated, t.lang)}</p>
    </div>
  );
}
