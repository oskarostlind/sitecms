import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { History, RotateCcw } from "lucide-react";
import { db, blocks, seoMeta, services } from "@/lib/db";
import { isDefaultLocale, toStoredLocale } from "@/lib/i18n/locale-key";
import { localeLabel } from "@/lib/i18n/locales";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { requireHistoryView, resolveContentEntity } from "@/lib/permissions/content-guard";
import { canEntityAction } from "@/lib/permissions/rules";
import { restoreContentRevision } from "@/lib/actions/content";
import { getDraft, getDraftMode, getRevision, listRevisions, loadLive, publishDueLazily } from "@/lib/content/store";
import {
  ENTITY_TYPE_LABELS,
  REVISION_KIND_LABELS,
  diffContentData,
  isEntityType,
  mergePageDraft,
  type EntityType,
  type FieldChange,
  type PageData,
} from "@/lib/content/model";
import { editorHref, historyHref } from "@/lib/content/links";
import { fieldLabel } from "@/components/admin/labels";
import { ChangeList } from "@/components/admin/DraftBar";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { formatDateTime, relativeTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { getT } from "@/lib/ui-lang-server";
import { tx, type UiText } from "@/lib/ui-lang";
import { Alert, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, PageHeader } from "@/components/ui";

const ERRORS: Record<string, UiText> = {
  "not-found": tx("Versionen eller innehållet finns inte längre.", "The version or the content no longer exists."),
  invalid: tx("Versionen går inte att läsa.", "The version can't be read."),
  conflict: tx("Någon annan sparade samtidigt. Försök igen.", "Someone else saved at the same time. Try again."),
};

/**
 * Versionshistorik för en enhet (docs/RELEASE-1.0.md fas 1):
 * /admin/sites/[siteId]/historik?typ=page|post|services|seo|entry&id=…[&version=…][&locale=en]
 * `locale` = översättningsspråket (riktig kod); utan = standardspråket.
 * Lista (vem, när, typ), fältvis jämförelse mellan vald version och det som
 * är publicerat nu, och "Återställ den här versionen".
 */
export default async function HistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ typ?: string; id?: string; version?: string; restored?: string; error?: string; locale?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: behörigheten för enheten (sidans slug via pages.id + site_id, inlägg, tjänster, SEO, post)
  // — samma för alla språk (`?locale=` ger ingen egen behörighet).
  const viewer = await requireHistoryView(siteId, await searchParams);
  const { typ, id, version, restored, error, locale: rawLocale } = await searchParams;
  if (!isEntityType(typ) || !id) notFound();
  const type: EntityType = typ;
  const t = await getT();

  // Språket: '' = standardspråket (lib/i18n/locale-key.ts), annars översättningens historik.
  const settings = rawLocale ? await getSiteLocaleSettings(siteId) : null;
  const storedLocale = rawLocale ? (settings ? toStoredLocale(settings, rawLocale) : null) : "";
  if (storedLocale === null) notFound();
  const translation = !isDefaultLocale(storedLocale);
  const localeCode = translation ? storedLocale : null;

  await publishDueLazily(siteId);
  const ref = { siteId, type, entityId: id, locale: storedLocale };
  const live = await loadLive(ref, t);
  if (!live) notFound();

  const [revisions, draftMode, draft] = await Promise.all([listRevisions(ref), getDraftMode(siteId), getDraft(ref)]);
  const selectedId = version && revisions.some((r) => r.id === version) ? version : revisions[0]?.id;
  const selected = selectedId ? await getRevision(siteId, selectedId) : null;

  // Etiketter: sidblock och postfält visar fältets namn i stället för nyckeln.
  let labelFor = (change: FieldChange) => change.label;
  if (type === "entry" && live.collection) {
    const labels = new Map(live.collection.fields.map((f) => [f.key, f.label?.trim() || f.key]));
    labelFor = (change) => {
      if (labels.has(change.field)) return labels.get(change.field)!;
      if (change.field.endsWith(".alt") && labels.has(change.field.slice(0, -4))) return t(`${labels.get(change.field.slice(0, -4))} (alt-text)`, `${labels.get(change.field.slice(0, -4))} (alt text)`);
      return change.label;
    };
  }
  if (type === "services" && translation) {
    const rows = await db.select({ id: services.id, title: services.title }).from(services).where(eq(services.siteId, siteId));
    const titles = new Map(rows.map((r) => [r.id, r.title]));
    labelFor = (change) => {
      const match = /^services\.([^.]+)\./.exec(change.field);
      const title = match ? titles.get(match[1]) : undefined;
      return title ? change.label.replace(new RegExp(`^${t("Tjänst", "Service")}`), title) : change.label;
    };
  }
  if (type === "page") {
    const rows = await db
      .select({ key: blocks.key, label: blocks.label })
      .from(blocks)
      .where(and(eq(blocks.pageId, id), eq(blocks.siteId, siteId)));
    const labels = new Map(rows.map((r) => [r.key, r.label ?? fieldLabel(t, r.key)]));
    labelFor = (change) => {
      const isAlt = change.field.endsWith(".alt") && !labels.has(change.field);
      const key = isAlt ? change.field.slice(0, -4) : change.field;
      const base = labels.get(key) ?? key;
      return isAlt ? t(`${base} (alt-text)`, `${base} (alt text)`) : base;
    };
  }

  // Det en återställning skulle ändra: publicerat nu → vald version.
  const restoredData =
    selected?.data && type === "page" && !translation
      ? mergePageDraft(live.data as PageData, selected.data as PageData)
      : selected?.data ?? null;
  const changes = restoredData
    ? diffContentData(type, storedLocale, live.data, restoredData, t).map((change) => ({ ...change, label: labelFor(change) }))
    : [];

  let seoId: string | null = null;
  if (type === "seo") {
    const [row] = await db
      .select({ id: seoMeta.id })
      .from(seoMeta)
      .where(and(eq(seoMeta.siteId, siteId), eq(seoMeta.pageSlug, id)))
      .limit(1);
    seoId = row?.id ?? null;
  }
  const back = editorHref(siteId, type, id, { seoId, collectionKey: live.collection?.key ?? null, locale: localeCode });
  const isLatest = selected?.id === revisions[0]?.id;
  // Fas 4: knappen visas bara för den som får återställa (actionen kontrollerar ändå själv).
  const restoreEntity = await resolveContentEntity(siteId, type, id);
  const mayRestore = restoreEntity
    ? canEntityAction({ isOwner: viewer.isOwner, permissions: viewer.permissions }, restoreEntity, "restore", { draftMode })
    : viewer.isOwner;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={t(`Historik: ${live.title}`, `History: ${live.title}`)}
        description={t(
          `${t(ENTITY_TYPE_LABELS[type])}${localeCode ? ` · ${localeLabel(localeCode, t.lang).toLowerCase()}` : ""} · varje publicering sparas som en version. De 50 senaste och allt från de senaste 90 dagarna finns kvar.`,
          `${t(ENTITY_TYPE_LABELS[type])}${localeCode ? ` · ${localeLabel(localeCode, t.lang)}` : ""} · every publication is saved as a version. The latest 50 and everything from the last 90 days are kept.`,
        )}
        breadcrumbs={[...(back ? [{ label: live.title, href: back }] : []), { label: t("Historik", "History") }]}
      />

      <div className="mb-6 space-y-3">
        {restored === "draft" ? (
          <Alert tone="success" title={t("Versionen är återställd som utkast", "Version restored as a draft")}>
            {t("Den syns inte på sajten förrän du publicerar utkastet.", "It won't appear on the site until you publish the draft.")}{" "}
            {back ? (
              <Link href={back} className="font-medium underline underline-offset-2">
                {t("Gå till utkastet", "Go to the draft")}
              </Link>
            ) : null}
          </Alert>
        ) : restored === "direct" ? (
          <Alert tone="success" title={t("Versionen är återställd", "Version restored")}>
            {t("Den syns på sajten inom några sekunder.", "It will appear on the site within a few seconds.")}
          </Alert>
        ) : null}
        {error ? <Alert tone="danger">{t(ERRORS[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again."))}</Alert> : null}
        {draft ? (
          <Alert tone="warning">
            {t("Det finns ett opublicerat utkast.", "There is an unpublished draft.")}{" "}
            {draftMode
              ? t("Återställer du en version ersätts utkastet (och en schemaläggning tas bort).", "Restoring a version replaces the draft (and removes any schedule).")
              : t("Återställer du en version publiceras den direkt; utkastet ligger kvar.", "Restoring a version publishes it straight away; the draft is kept.")}
          </Alert>
        ) : null}
      </div>

      {revisions.length === 0 ? (
        <EmptyState
          icon={<History />}
          title={t("Ingen historik ännu", "No history yet")}
          description={t("Historiken börjar när innehållet sparas eller publiceras första gången.", "History starts when the content is saved or published for the first time.")}
        />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
          <Card className="overflow-hidden">
            <ol data-testid="history-list" className="max-h-[70vh] divide-y divide-neutral-100 overflow-y-auto">
              {revisions.map((rev, index) => {
                const active = rev.id === selectedId;
                return (
                  <li key={rev.id}>
                    <Link
                      href={historyHref(siteId, type, id, rev.id, localeCode)}
                      data-testid="history-item"
                      data-kind={rev.kind}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "block px-4 py-3 text-sm transition-colors duration-150 hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50",
                        active && "bg-brand-50 hover:bg-brand-50",
                      )}
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className={cn("font-medium", active ? "text-brand-700" : "text-neutral-900")}>
                          {t(REVISION_KIND_LABELS[rev.kind])}
                        </span>
                        {index === 0 ? <Badge tone="success">{t("Nu", "Now")}</Badge> : null}
                      </span>
                      <span className="mt-0.5 block text-xs text-neutral-500" title={formatDateTime(rev.createdAt, t.lang)}>
                        {relativeTime(rev.createdAt, undefined, t.lang)} · {rev.createdByEmail ?? t("systemet", "system")}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </Card>

          {selected ? (
            <Card>
              <CardHeader
                actions={
                  isLatest || !mayRestore ? null : (
                    <form action={restoreContentRevision.bind(null, siteId, selected.id)}>
                      <ConfirmButton
                        variant="secondary"
                        icon={<RotateCcw />}
                        data-testid="history-restore"
                        confirmText={
                          draftMode
                            ? t("Återställa den här versionen? Den blir ett utkast som du publicerar när du är klar.", "Restore this version? It becomes a draft that you publish when you're ready.")
                            : t("Återställa den här versionen? Den publiceras på sajten direkt.", "Restore this version? It will be published to the site straight away.")
                        }
                      >
                        {t("Återställ den här versionen", "Restore this version")}
                      </ConfirmButton>
                    </form>
                  )
                }
              >
                <CardTitle>
                  {t(REVISION_KIND_LABELS[selected.kind])} {formatDateTime(selected.createdAt, t.lang)}
                </CardTitle>
                <CardDescription>
                  {isLatest
                    ? t("Det här är versionen som är publicerad nu.", "This is the version that is published now.")
                    : draftMode
                      ? t("Jämfört med det som är publicerat nu. Återställer du blir versionen ett utkast.", "Compared with what is published now. If you restore it, the version becomes a draft.")
                      : t("Jämfört med det som är publicerat nu. Återställer du publiceras versionen direkt.", "Compared with what is published now. If you restore it, the version is published straight away.")}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selected.data ? (
                  <ChangeList
                    changes={changes}
                    beforeLabel={t("Publicerat nu", "Published now")}
                    afterLabel={t("Den här versionen", "This version")}
                    emptyText={isLatest ? t("Inga skillnader – det här är det som syns på sajten.", "No differences – this is what appears on the site.") : t("Den här versionen är likadan som det som är publicerat nu.", "This version is the same as what is published now.")}
                  />
                ) : (
                  <p className="text-sm text-neutral-500">{t("Versionen går inte att läsa.", "The version can't be read.")}</p>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
