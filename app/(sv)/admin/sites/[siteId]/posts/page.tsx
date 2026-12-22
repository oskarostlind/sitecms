import Link from "next/link";
import { desc, eq } from "drizzle-orm";
import { ChevronRight, Image as ImageIcon, Newspaper, Plus } from "lucide-react";
import { db, posts } from "@/lib/db";
import { requirePermission } from "@/lib/permissions/guard";
import { formatDate, formatDateTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { Badge, ButtonLink, Card, EmptyState, PageHeader } from "@/components/ui";
import { DraftBadge } from "@/components/admin/DraftBadge";
import { draftKey, getDraftBadges } from "@/lib/content/badges";
import { getT } from "@/lib/ui-lang-server";

type StatusFilter = "all" | "published" | "draft";

function parseStatus(value: string | string[] | undefined): StatusFilter {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw === "published" || raw === "draft" ? raw : "all";
}

export default async function PostsPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  const { siteId } = await params;
  const { status: statusParam } = await searchParams;
  await requirePermission(siteId, "posts.edit");

  const t = await getT();
  const status = parseStatus(statusParam);
  const basePath = `/admin/sites/${siteId}/posts`;

  const badges = await getDraftBadges(siteId);
  const rows = await db
    .select()
    .from(posts)
    .where(eq(posts.siteId, siteId))
    .orderBy(desc(posts.createdAt));

  const publishedCount = rows.filter((post) => post.published).length;
  const draftCount = rows.length - publishedCount;
  const visible =
    status === "published"
      ? rows.filter((post) => post.published)
      : status === "draft"
        ? rows.filter((post) => !post.published)
        : rows;

  const filters: { value: StatusFilter; label: string; count: number; href: string }[] = [
    { value: "all", label: t("Alla", "All"), count: rows.length, href: basePath },
    { value: "published", label: t("Publicerade", "Published"), count: publishedCount, href: `${basePath}?status=published` },
    { value: "draft", label: t("Utkast", "Drafts"), count: draftCount, href: `${basePath}?status=draft` },
  ];

  return (
    <div>
      <PageHeader
        title={t("Inlägg", "Posts")}
        description={t("Nyheter och blogginlägg som visas på din sajt.", "News and blog posts shown on your site.")}
        actions={
          <ButtonLink href={`${basePath}/new`} icon={<Plus />}>
            {t("Nytt inlägg", "New post")}
          </ButtonLink>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon={<Newspaper />}
          title={t("Inga inlägg ännu", "No posts yet")}
          description={t("Skriv nyheter och uppdateringar som visas på din sajt.", "Write news and updates to show on your site.")}
          action={
            <ButtonLink href={`${basePath}/new`} icon={<Plus />}>
              {t("Skriv ditt första inlägg", "Write your first post")}
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4">
          <nav aria-label={t("Filtrera inlägg", "Filter posts")} className="flex flex-wrap gap-2">
            {filters.map((filter) => {
              const active = filter.value === status;
              return (
                <Link
                  key={filter.value}
                  href={filter.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors duration-150",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 focus-visible:ring-offset-2",
                    active
                      ? "border-brand-200 bg-brand-50 text-brand-700"
                      : "border-neutral-200 bg-white text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900",
                  )}
                >
                  {filter.label}
                  <span className={cn("tabular-nums", active ? "text-brand-700" : "text-neutral-500")}>
                    ({filter.count})
                  </span>
                </Link>
              );
            })}
          </nav>

          {visible.length === 0 ? (
            <EmptyState
              icon={<Newspaper />}
              title={status === "published" ? t("Inga publicerade inlägg", "No published posts") : t("Inga utkast", "No drafts")}
              description={
                status === "published"
                  ? t("Öppna ett utkast och publicera det för att visa det på sajten.", "Open a draft and publish it to show it on the site.")
                  : t("Alla dina inlägg är publicerade.", "All your posts are published.")
              }
            />
          ) : (
            <Card className="overflow-hidden">
              <ul className="divide-y divide-neutral-200">
                {visible.map((post) => (
                  <li key={post.id}>
                    <Link
                      href={`${basePath}/${post.id}`}
                      className="flex items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50 sm:px-5"
                    >
                      {post.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={post.coverImage}
                          alt=""
                          loading="lazy"
                          className="size-12 shrink-0 rounded-md bg-neutral-100 object-cover"
                        />
                      ) : (
                        <span
                          aria-hidden
                          className="flex size-12 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-400"
                        >
                          <ImageIcon className="size-5" />
                        </span>
                      )}

                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "truncate font-medium",
                            post.title ? "text-neutral-900" : "italic text-neutral-500",
                          )}
                        >
                          {post.title || t("(Utan titel)", "(Untitled)")}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-neutral-500">
                          {post.published ? (
                            post.publishedAt ? (
                              <span title={formatDateTime(post.publishedAt, t.lang)}>
                                {t("Publicerad", "Published")} {formatDate(post.publishedAt, t.lang)}
                              </span>
                            ) : (
                              t("Publicerad", "Published")
                            )
                          ) : (
                            <span title={formatDateTime(post.updatedAt, t.lang)}>
                              {t("Utkast · uppdaterad", "Draft · updated")} {relativeTime(post.updatedAt, new Date(), t.lang)}
                            </span>
                          )}
                        </p>
                      </div>

                      {(() => {
                        // Ett opublicerat inlägg har redan märket "Utkast" — visa bara schemaläggningen.
                        const draft = badges.get(draftKey("post", post.id));
                        return draft && (post.published || draft.kind !== "draft") ? (
                          <span className="shrink-0">
                            <DraftBadge status={draft} />
                          </span>
                        ) : null;
                      })()}
                      <Badge tone={post.published ? "success" : "neutral"} className="shrink-0">
                        {post.published ? t("Publicerad", "Published") : t("Utkast", "Draft")}
                      </Badge>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-neutral-400" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
