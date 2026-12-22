import { Suspense } from "react";
import Link from "next/link";
import { asc, count, eq, max } from "drizzle-orm";
import { ChevronRight, FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { db } from "@/lib/db";
import { pages, blocks } from "@/lib/db/schema";
import { hasPermission, requirePermission } from "@/lib/permissions/guard";
import { createPage, deletePage, renamePage } from "@/lib/actions/structure";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { FlashToast } from "@/components/admin/FlashToast";
import {
  Alert,
  Badge,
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
  fieldIds,
} from "@/components/ui";
import { formatDateTime, relativeTime } from "@/lib/format";
import { getT } from "@/lib/ui-lang-server";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { DraftBadge } from "@/components/admin/DraftBadge";
import { draftKey, getDraftBadges } from "@/lib/content/badges";

const ERROR_MESSAGES: Record<string, UiText> = {
  "missing-title": tx("Fyll i en titel för sidan.", "Enter a title for the page."),
  "invalid-slug": tx("Adressen kan bara innehålla a–z, 0–9 och bindestreck.", "The address can only contain a–z, 0–9 and hyphens."),
  "slug-taken": tx("Det finns redan en sida med den adressen. Välj en annan.", "There is already a page with that address. Choose another one."),
  "not-found": tx("Sidan finns inte längre.", "The page no longer exists."),
};

const FLASH_MESSAGES = {
  saved: { title: tx("Sidan har sparats", "Page saved") },
  deleted: { title: tx("Sidan togs bort", "Page deleted") },
};

export default async function PagesListPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: pages.edit för minst en sida; listan visar bara sidorna rollen får redigera.
  const permission = await requirePermission(siteId, "pages.edit");
  const { isOwner } = permission;
  const { error } = await searchParams;
  const t = await getT();

  const badges = await getDraftBadges(siteId);
  const sitePages = (
    await db
      .select()
      .from(pages)
      .where(eq(pages.siteId, siteId))
      .orderBy(asc(pages.sortOrder), asc(pages.createdAt))
  ).filter((page) => hasPermission(permission, "pages.edit", page.slug));

  const blockStats = await db
    .select({
      pageId: blocks.pageId,
      count: count(),
      lastUpdated: max(blocks.updatedAt),
    })
    .from(blocks)
    .where(eq(blocks.siteId, siteId))
    .groupBy(blocks.pageId);

  const statsByPage = new Map(blockStats.map((row) => [row.pageId, row]));
  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  return (
    <div>
      <Suspense fallback={null}>
        <FlashToast
          messages={{
            saved: { title: t(FLASH_MESSAGES.saved.title) },
            deleted: { title: t(FLASH_MESSAGES.deleted.title) },
          }}
        />
      </Suspense>

      <PageHeader
        title={t("Sidor", "Pages")}
        description={
          isOwner
            ? t("Välj en sida för att redigera dess texter och bilder, eller lägg till och ändra sidor.", "Choose a page to edit its text and images, or add and change pages.")
            : t("Välj en sida för att redigera dess texter och bilder.", "Choose a page to edit its text and images.")
        }
      />

      {errorMessage ? (
        <Alert tone="danger" className="mb-6">
          {errorMessage}
        </Alert>
      ) : null}

      {sitePages.length === 0 ? (
        <EmptyState
          icon={<FileText />}
          title={t("Inga sidor ännu", "No pages yet")}
          description={
            isOwner
              ? t("Skapa en sida nedan, eller låt kundsajten deklarera sina sidor med schema-sync.", "Create a page below, or let the customer site declare its pages with schema-sync.")
              : t("Sidor läggs upp av din leverantör när sajten kopplas.", "Your provider adds pages when the site is connected.")
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-neutral-200">
            {sitePages.map((page) => {
              const stats = statsByPage.get(page.id);
              const fieldCount = stats?.count ?? 0;
              const lastUpdated = stats?.lastUpdated ?? null;
              return (
                <li key={page.id}>
                  <div className="flex items-stretch">
                    <Link
                      href={`/admin/sites/${siteId}/pages/${page.id}`}
                      className="group flex min-w-0 flex-1 items-center gap-4 px-5 py-4 transition-colors duration-150 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50 sm:px-6"
                    >
                      <span
                        aria-hidden
                        className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-neutral-100 text-neutral-500"
                      >
                        <FileText className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-neutral-900">{page.title}</span>
                        {page.description ? (
                          <span className="mt-0.5 block truncate text-sm text-neutral-600">{page.description}</span>
                        ) : null}
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-neutral-500">
                          <span className="truncate">/{page.slug}</span>
                          {lastUpdated ? (
                            <>
                              <span aria-hidden className="text-neutral-300">
                                ·
                              </span>
                              <span title={formatDateTime(lastUpdated, t.lang)}>{t("Uppdaterad", "Updated")} {relativeTime(lastUpdated, undefined, t.lang)}</span>
                            </>
                          ) : null}
                        </span>
                      </span>
                      <DraftBadge status={badges.get(draftKey("page", page.id))} />
                      <Badge tone="neutral">{t(`${fieldCount} fält`, fieldCount === 1 ? "1 field" : `${fieldCount} fields`)}</Badge>
                      <ChevronRight
                        aria-hidden
                        className="size-4 shrink-0 text-neutral-400 transition-colors duration-150 group-hover:text-neutral-600"
                      />
                    </Link>
                  </div>

                  {isOwner ? <PageManageRow siteId={siteId} page={page} fieldCount={fieldCount} t={t} /> : null}
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      {isOwner ? <NewPageCard siteId={siteId} t={t} /> : null}
    </div>
  );
}

/**
 * "Ändra"-rad under varje sida (bara owners): en hopfällbar inline-form för
 * namn/adress/beskrivning och en ta bort-knapp. `<details>` fungerar utan
 * JavaScript och håller listan kompakt.
 */
function PageManageRow({
  siteId,
  page,
  fieldCount,
  t,
}: {
  siteId: string;
  page: typeof pages.$inferSelect;
  fieldCount: number;
  t: T;
}) {
  const id = (field: string) => `page-${page.id}-${field}`;
  const deleteText =
    fieldCount > 0
      ? t(
          `Ta bort sidan "${page.title}" och dess ${fieldCount} fält? Innehållet försvinner från sajten och går inte att få tillbaka.`,
          `Delete the page "${page.title}" and its ${fieldCount === 1 ? "1 field" : `${fieldCount} fields`}? The content disappears from the site and can't be recovered.`,
        )
      : t(`Ta bort sidan "${page.title}"? Detta går inte att ångra.`, `Delete the page "${page.title}"? This can't be undone.`);

  return (
    <details className="group/manage border-t border-dashed border-neutral-200 bg-neutral-50/40">
      <summary className="flex cursor-pointer list-none items-center gap-1.5 px-5 py-2 text-xs font-medium text-neutral-600 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50 sm:px-6 [&::-webkit-details-marker]:hidden">
        <Pencil aria-hidden className="size-3.5" />
        <span className="group-open/manage:hidden">{t("Ändra namn eller ta bort", "Rename or delete")}</span>
        <span className="hidden group-open/manage:inline">{t("Stäng", "Close")}</span>
        <span className="sr-only"> – {page.title}</span>
      </summary>

      <div className="space-y-4 px-5 pb-5 pt-1 sm:px-6">
        <form
          action={renamePage.bind(null, siteId, page.id)}
          aria-label={t(`Ändra sidan ${page.title}`, `Change the page ${page.title}`)}
          className="grid gap-3 sm:grid-cols-2"
        >
          <Field htmlFor={id("title")} label={t("Titel", "Title")} required>
            <Input id={id("title")} name="title" type="text" required defaultValue={page.title} maxLength={200} />
          </Field>
          <Field htmlFor={id("slug")} label={t("Adress (slug)", "Address (slug)")} hint={t("Ändrar du adressen måste kundsajten använda den nya.", "If you change the address, the customer site must use the new one.")}>
            <Input
              id={id("slug")}
              name="slug"
              type="text"
              defaultValue={page.slug}
              className="font-mono"
              aria-describedby={fieldIds(id("slug")).hintId}
              maxLength={100}
            />
          </Field>
          <Field htmlFor={id("description")} label={t("Beskrivning", "Description")} hint={t("Visas under sidans titel i redigeraren.", "Shown under the page title in the editor.")} className="sm:col-span-2">
            <Input
              id={id("description")}
              name="description"
              type="text"
              defaultValue={page.description ?? ""}
              placeholder={t("T.ex. Det besökaren ser först.", "E.g. What visitors see first.")}
              aria-describedby={fieldIds(id("description")).hintId}
              maxLength={1000}
            />
          </Field>
          <div className="sm:col-span-2">
            <SubmitButton size="sm" pendingText={t("Sparar…", "Saving…")}>
              {t("Spara", "Save")}
            </SubmitButton>
          </div>
        </form>

        <form action={deletePage.bind(null, siteId, page.id)} className="border-t border-neutral-200 pt-4">
          <ConfirmButton size="sm" icon={<Trash2 />} confirmText={deleteText}>
            {t("Ta bort sidan", "Delete page")}
          </ConfirmButton>
        </form>
      </div>
    </details>
  );
}

function NewPageCard({ siteId, t }: { siteId: string; t: T }) {
  return (
    <Card className="mt-6">
      <CardHeader>
        <CardTitle>{t("Ny sida", "New page")}</CardTitle>
        <CardDescription>
          {t(
            "Skapa en tom sida och lägg sedan till fält i redigeraren. Sidor som kundsajten deklarerar via schema-sync skapas automatiskt.",
            "Create an empty page, then add fields in the editor. Pages that the customer site declares via schema-sync are created automatically.",
          )}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={createPage.bind(null, siteId)} aria-label={t("Ny sida", "New page")} className="grid gap-3 sm:grid-cols-2">
          <Field htmlFor="new-page-title" label={t("Titel", "Title")} required>
            <Input id="new-page-title" name="title" type="text" required placeholder={t("T.ex. Om oss", "E.g. About us")} maxLength={200} />
          </Field>
          <Field htmlFor="new-page-slug" label={t("Adress (slug)", "Address (slug)")} hint={t("Valfri – skapas från titeln om du lämnar den tom.", "Optional – created from the title if you leave it empty.")}>
            <Input
              id="new-page-slug"
              name="slug"
              type="text"
              placeholder={t("t.ex. om-oss", "e.g. about-us")}
              className="font-mono"
              aria-describedby={fieldIds("new-page-slug").hintId}
              maxLength={100}
            />
          </Field>
          <Field htmlFor="new-page-description" label={t("Beskrivning", "Description")} hint={t("Valfri. Visas under sidans titel i redigeraren.", "Optional. Shown under the page title in the editor.")} className="sm:col-span-2">
            <Input
              id="new-page-description"
              name="description"
              type="text"
              aria-describedby={fieldIds("new-page-description").hintId}
              maxLength={1000}
            />
          </Field>
          <div className="sm:col-span-2">
            <SubmitButton icon={<Plus />} pendingText={t("Skapar…", "Creating…")}>
              {t("Skapa sida", "Create page")}
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
