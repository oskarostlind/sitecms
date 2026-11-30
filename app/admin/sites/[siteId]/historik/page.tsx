import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { History, RotateCcw } from "lucide-react";
import { db, blocks, seoMeta } from "@/lib/db";
import { requireHistoryView, resolveContentEntity } from "@/lib/permissions/content-guard";
import { canEntityAction } from "@/lib/permissions/rules";
import { restoreContentRevision } from "@/lib/actions/content";
import { getDraft, getDraftMode, getRevision, listRevisions, loadLive, publishDueLazily } from "@/lib/content/store";
import {
  ENTITY_TYPE_LABELS,
  REVISION_KIND_LABELS,
  diffEntityData,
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
import { Alert, Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, PageHeader } from "@/components/ui";

const ERRORS: Record<string, string> = {
  "not-found": "Versionen eller innehållet finns inte längre.",
  invalid: "Versionen går inte att läsa.",
  conflict: "Någon annan sparade samtidigt. Försök igen.",
};

/**
 * Versionshistorik för en enhet (docs/RELEASE-1.0.md fas 1):
 * /admin/sites/[siteId]/historik?typ=page|post|services|seo&id=…[&version=…]
 * Lista (vem, när, typ), fältvis jämförelse mellan vald version och det som
 * är publicerat nu, och "Återställ den här versionen".
 */
export default async function HistoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ typ?: string; id?: string; version?: string; restored?: string; error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: behörigheten för enheten (sidans slug via pages.id + site_id, inlägg, tjänster, SEO, post).
  const viewer = await requireHistoryView(siteId, await searchParams);
  const { typ, id, version, restored, error } = await searchParams;
  if (!isEntityType(typ) || !id) notFound();
  const type: EntityType = typ;

  await publishDueLazily(siteId);
  const ref = { siteId, type, entityId: id };
  const live = await loadLive(ref);
  if (!live) notFound();

  const [revisions, draftMode, draft] = await Promise.all([listRevisions(ref), getDraftMode(siteId), getDraft(ref)]);
  const selectedId = version && revisions.some((r) => r.id === version) ? version : revisions[0]?.id;
  const selected = selectedId ? await getRevision(siteId, selectedId) : null;

  // Etiketter: sidblock visar fältets namn i stället för nyckeln.
  let labelFor = (change: FieldChange) => change.label;
  if (type === "page") {
    const rows = await db
      .select({ key: blocks.key, label: blocks.label })
      .from(blocks)
      .where(and(eq(blocks.pageId, id), eq(blocks.siteId, siteId)));
    const labels = new Map(rows.map((r) => [r.key, r.label ?? fieldLabel(r.key)]));
    labelFor = (change) => {
      const isAlt = change.field.endsWith(".alt") && !labels.has(change.field);
      const key = isAlt ? change.field.slice(0, -4) : change.field;
      const base = labels.get(key) ?? key;
      return isAlt ? `${base} (alt-text)` : base;
    };
  }

  // Det en återställning skulle ändra: publicerat nu → vald version.
  const restoredData =
    selected?.data && type === "page" ? mergePageDraft(live.data as PageData, selected.data as PageData) : selected?.data ?? null;
  const changes = restoredData
    ? diffEntityData(type, live.data, restoredData).map((change) => ({ ...change, label: labelFor(change) }))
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
  const back = editorHref(siteId, type, id, seoId);
  const isLatest = selected?.id === revisions[0]?.id;
  // Fas 4: knappen visas bara för den som får återställa (actionen kontrollerar ändå själv).
  const restoreEntity = await resolveContentEntity(siteId, type, id);
  const mayRestore = restoreEntity
    ? canEntityAction({ isOwner: viewer.isOwner, permissions: viewer.permissions }, restoreEntity, "restore", { draftMode })
    : viewer.isOwner;

  return (
    <div className="max-w-5xl">
      <PageHeader
        title={`Historik: ${live.title}`}
        description={`${ENTITY_TYPE_LABELS[type]} · varje publicering sparas som en version. De 50 senaste och allt från de senaste 90 dagarna finns kvar.`}
        breadcrumbs={[...(back ? [{ label: live.title, href: back }] : []), { label: "Historik" }]}
      />

      <div className="mb-6 space-y-3">
        {restored === "draft" ? (
          <Alert tone="success" title="Versionen är återställd som utkast">
            Den syns inte på sajten förrän du publicerar utkastet.{" "}
            {back ? (
              <Link href={back} className="font-medium underline underline-offset-2">
                Gå till utkastet
              </Link>
            ) : null}
          </Alert>
        ) : restored === "direct" ? (
          <Alert tone="success" title="Versionen är återställd">
            Den syns på sajten inom några sekunder.
          </Alert>
        ) : null}
        {error ? <Alert tone="danger">{ERRORS[error] ?? "Något gick fel. Försök igen."}</Alert> : null}
        {draft ? (
          <Alert tone="warning">
            Det finns ett opublicerat utkast.{" "}
            {draftMode
              ? "Återställer du en version ersätts utkastet (och en schemaläggning tas bort)."
              : "Återställer du en version publiceras den direkt; utkastet ligger kvar."}
          </Alert>
        ) : null}
      </div>

      {revisions.length === 0 ? (
        <EmptyState
          icon={<History />}
          title="Ingen historik ännu"
          description="Historiken börjar när innehållet sparas eller publiceras första gången."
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
                      href={historyHref(siteId, type, id, rev.id)}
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
                          {REVISION_KIND_LABELS[rev.kind]}
                        </span>
                        {index === 0 ? <Badge tone="success">Nu</Badge> : null}
                      </span>
                      <span className="mt-0.5 block text-xs text-neutral-500" title={formatDateTime(rev.createdAt)}>
                        {relativeTime(rev.createdAt)} · {rev.createdByEmail ?? "systemet"}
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
                            ? "Återställa den här versionen? Den blir ett utkast som du publicerar när du är klar."
                            : "Återställa den här versionen? Den publiceras på sajten direkt."
                        }
                      >
                        Återställ den här versionen
                      </ConfirmButton>
                    </form>
                  )
                }
              >
                <CardTitle>
                  {REVISION_KIND_LABELS[selected.kind]} {formatDateTime(selected.createdAt)}
                </CardTitle>
                <CardDescription>
                  {isLatest
                    ? "Det här är versionen som är publicerad nu."
                    : draftMode
                      ? "Jämfört med det som är publicerat nu. Återställer du blir versionen ett utkast."
                      : "Jämfört med det som är publicerat nu. Återställer du publiceras versionen direkt."}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selected.data ? (
                  <ChangeList
                    changes={changes}
                    beforeLabel="Publicerat nu"
                    afterLabel="Den här versionen"
                    emptyText={isLatest ? "Inga skillnader – det här är det som syns på sajten." : "Den här versionen är likadan som det som är publicerat nu."}
                  />
                ) : (
                  <p className="text-sm text-neutral-500">Versionen går inte att läsa.</p>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </div>
  );
}
