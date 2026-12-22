import { draftKey, getDraftBadges } from "@/lib/content/badges";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Library, Plus, Search } from "lucide-react";
import { requireCollectionView } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import { getCollectionByKey, listEntriesForPanel } from "@/lib/collections/queries";
import { entryTitle, visibleFields } from "@/lib/collections/validate";
import type { EntryImageValue } from "@/lib/collections/types";
import { formatDate, formatDateTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { FlashToast } from "@/components/admin/FlashToast";
import { EntryList, type EntryListRow } from "@/components/collections/EntryList";
import { getT } from "@/lib/ui-lang-server";
import { Alert, Button, ButtonLink, EmptyState, Input, PageHeader, buttonClassName } from "@/components/ui";

const PAGE_SIZE = 50;

type StatusFilter = "all" | "published" | "draft";

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CollectionEntriesPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; key: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { siteId, key: rawKey } = await params;
  const query = await searchParams;
  const t = await getT();
  const access = await requireCollectionView(siteId, rawKey);

  const key = decodeURIComponent(rawKey);
  const collection = await getCollectionByKey(siteId, key);
  if (!collection) notFound();

  const statusRaw = first(query.status);
  const status: StatusFilter = statusRaw === "published" || statusRaw === "draft" ? statusRaw : "all";
  const q = (first(query.q) ?? "").trim().slice(0, 200);
  const pageNumber = Math.max(1, Number.parseInt(first(query.page) ?? "1", 10) || 1);
  const basePath = `/admin/sites/${siteId}/samlingar/${encodeURIComponent(collection.key)}`;

  const { rows, matching, counts } = await listEntriesForPanel(siteId, collection, {
    q,
    status,
    limit: PAGE_SIZE,
    offset: (pageNumber - 1) * PAGE_SIZE,
  });

  const badges = await getDraftBadges(siteId);
  const imageField = visibleFields(collection.fields).find((field) => field.type === "image");
  const listRows: EntryListRow[] = rows.map((row) => {
    const image = imageField ? (row.data?.[imageField.key] as EntryImageValue | null | undefined) : null;
    return {
      id: row.id,
      title: entryTitle(collection.titleField, row.data),
      slug: collection.hasSlug ? row.slug : null,
      published: row.published,
      statusLine: row.published
        ? row.publishedAt
          ? t(`Publicerad ${formatDate(row.publishedAt, t.lang)}`, `Published ${formatDate(row.publishedAt, t.lang)}`)
          : t("Publicerad", "Published")
        : t(`Utkast · uppdaterad ${relativeTime(row.updatedAt, new Date(), t.lang)}`, `Draft · updated ${relativeTime(row.updatedAt, new Date(), t.lang)}`),
      statusTitle: formatDateTime(row.published && row.publishedAt ? row.publishedAt : row.updatedAt, t.lang),
      thumbnail: image && typeof image === "object" && typeof image.value === "string" && image.value ? image.value : null,
      draftStatus: badges.get(draftKey("entry", row.id)) ?? null,
    };
  });

  const href = (next: { status?: StatusFilter; q?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = next.status ?? status;
    const term = next.q ?? q;
    if (s !== "all") params.set("status", s);
    if (term) params.set("q", term);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const qs = params.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const filters: { value: StatusFilter; label: string; count: number }[] = [
    { value: "all", label: t("Alla", "All"), count: counts.all },
    { value: "published", label: t("Publicerade", "Published"), count: counts.published },
    { value: "draft", label: t("Utkast", "Drafts"), count: counts.draft },
  ];
  const totalPages = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  // Ordningen skrivs direkt till sajten (moveEntryAction/reorderVisibleEntriesAction kräver content.publish):
  // utan publiceringsrätt visas inga grepp eller pilar som ändå bara skulle ge ett fel.
  const mayReorder = collection.sortable && hasPublishRight(access);
  const canReorder = mayReorder && status === "all" && !q;
  const singular = collection.singular.toLowerCase();
  const errorParam = first(query.error);

  return (
    <div>
      <Suspense fallback={null}>
        <FlashToast messages={{ deleted: { title: t("Posten togs bort", "Entry deleted") } }} />
      </Suspense>
      <PageHeader
        title={collection.label}
        description={
          collection.description ??
          (collection.sortable
            ? t("Ordningen här är ordningen på sajten. Bara publicerade poster syns där.", "The order here is the order on the site. Only published entries appear there.")
            : t("Bara publicerade poster syns på sajten.", "Only published entries appear on the site."))
        }
        actions={
          <ButtonLink href={`${basePath}/ny`} icon={<Plus />} data-testid="entry-new">
            {t(`Ny ${singular}`, `New ${singular}`)}
          </ButtonLink>
        }
      />

      {errorParam === "not-found" ? (
        <Alert tone="warning" className="mb-4">
          {t("Posten hittades inte – den kan redan ha tagits bort.", "The entry couldn’t be found – it may already have been deleted.")}
        </Alert>
      ) : null}

      {counts.all === 0 ? (
        <EmptyState
          icon={<Library />}
          title={t(`Inga poster i ${collection.label} ännu`, `No entries in ${collection.label} yet`)}
          description={t("Skapa den första. Den syns på sajten när du publicerar den.", "Create the first one. It appears on the site when you publish it.")}
          action={
            <ButtonLink href={`${basePath}/ny`} icon={<Plus />}>
              {t(`Ny ${singular}`, `New ${singular}`)}
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <nav aria-label={t(`Filtrera ${collection.label}`, `Filter ${collection.label}`)} className="flex flex-wrap gap-2">
              {filters.map((filter) => {
                const active = filter.value === status;
                return (
                  <Link
                    key={filter.value}
                    href={href({ status: filter.value, page: 1 })}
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
                    <span className={cn("tabular-nums", active ? "text-brand-700" : "text-neutral-500")}>({filter.count})</span>
                  </Link>
                );
              })}
            </nav>

            <form role="search" action={basePath} className="flex w-full max-w-xs items-center gap-2 sm:w-auto">
              {status !== "all" ? <input type="hidden" name="status" value={status} /> : null}
              <label htmlFor="entry-search" className="sr-only">
                {t("Sök i", "Search")} {collection.label}
              </label>
              <Input
                id="entry-search"
                name="q"
                type="search"
                defaultValue={q}
                placeholder={t("Sök på titel", "Search by title")}
                className="h-9"
                data-testid="entry-search"
              />
              <Button type="submit" variant="secondary" size="sm" icon={<Search />} aria-label={t("Sök", "Search")}>
                {t("Sök", "Search")}
              </Button>
            </form>
          </div>

          {collection.sortable && !mayReorder ? (
            <p className="text-xs text-neutral-500">{t("Ordningen kan bara ändras av den som får publicera.", "Only someone who can publish can change the order.")}</p>
          ) : null}
          {mayReorder && !canReorder ? (
            <p className="text-xs text-neutral-500">
              {t("Rensa sökning och filter för att ändra ordningen.", "Clear the search and filters to change the order.")}{" "}
              <Link href={basePath} className="text-brand-700 underline-offset-2 hover:underline">
                {t("Visa alla", "Show all")}
              </Link>
            </p>
          ) : null}

          {listRows.length === 0 ? (
            <EmptyState
              icon={<Search />}
              title={t("Inga träffar", "No matches")}
              description={q ? t(`Ingen post matchar "${q}".`, `No entry matches "${q}".`) : t("Inga poster med den statusen.", "No entries with that status.")}
              action={
                <Link href={basePath} className={buttonClassName({ variant: "secondary" })}>
                  {t("Visa alla", "Show all")}
                </Link>
              }
            />
          ) : (
            <EntryList
              siteId={siteId}
              collectionKey={collection.key}
              rows={listRows}
              basePath={basePath}
              canReorder={canReorder}
              hasPrevious={pageNumber > 1}
              hasNext={pageNumber < totalPages}
              showThumbnails={Boolean(imageField)}
            />
          )}

          {totalPages > 1 ? (
            <nav aria-label={t("Sidor", "Pages")} className="flex items-center justify-between gap-3 text-sm text-neutral-600">
              {pageNumber > 1 ? (
                <Link href={href({ page: pageNumber - 1 })} className={buttonClassName({ variant: "secondary", size: "sm" })}>
                  {t("Föregående", "Previous")}
                </Link>
              ) : (
                <span />
              )}
              <span className="tabular-nums">
                {t(`Sida ${pageNumber} av ${totalPages}`, `Page ${pageNumber} of ${totalPages}`)}
              </span>
              {pageNumber < totalPages ? (
                <Link href={href({ page: pageNumber + 1 })} className={buttonClassName({ variant: "secondary", size: "sm" })}>
                  {t("Nästa", "Next")}
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}
