import { desc, eq } from "drizzle-orm";
import { History } from "lucide-react";
import { db } from "@/lib/db";
import { auditLogs } from "@/lib/db/schema";
import { hasPermission, requireSiteAccessDetails } from "@/lib/permissions/guard";
import { filterActivityRows } from "@/lib/permissions/content-guard";
import { isUndoData } from "@/lib/undo-data";
import { describeActivity } from "@/lib/audit-labels";
import { formatDateTime, relativeTime } from "@/lib/format";
import { Avatar, Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import UndoActivityButton from "@/components/admin/UndoActivityButton";
import { getT } from "@/lib/ui-lang-server";
import type { T as Translate } from "@/lib/ui-lang";

const MAX_ROWS = 100;
const TIME_ZONE = "Europe/Stockholm";

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});

const dayLabelOptions: Intl.DateTimeFormatOptions = {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
};
const dayLabelFormatters = {
  sv: new Intl.DateTimeFormat("sv-SE", dayLabelOptions),
  en: new Intl.DateTimeFormat("en-GB", dayLabelOptions),
};

function dayKey(date: Date): string {
  return dayKeyFormatter.format(date);
}

/** "I dag", "I går" eller ett fullt datum – räknat i svensk tid. */
function dayLabel(date: Date, now: Date, t: Translate): string {
  const key = dayKey(date);
  if (key === dayKey(now)) return t("I dag", "Today");
  if (key === dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000))) return t("I går", "Yesterday");
  return dayLabelFormatters[t.lang].format(date);
}

function groupByDay<T extends { createdAt: Date }>(rows: T[], now: Date, t: Translate): { label: string; rows: T[] }[] {
  const groups: { label: string; rows: T[] }[] = [];
  for (const row of rows) {
    const label = dayLabel(row.createdAt, now, t);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.rows.push(row);
    } else {
      groups.push({ label, rows: [row] });
    }
  }
  return groups;
}

export default async function SiteActivityPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: alla medlemmar, men en egen roll ser bara rader för delar den får se (detail kan nämna innehåll).
  const access = await requireSiteAccessDetails(siteId);
  const mayUndo = hasPermission(access, "history.restore") && hasPermission(access, "content.publish");

  const rows = filterActivityRows(
    access,
    await db
      .select()
      .from(auditLogs)
      .where(eq(auditLogs.siteId, siteId))
      .orderBy(desc(auditLogs.createdAt))
      .limit(MAX_ROWS),
  );

  const now = new Date();
  const t = await getT();
  const groups = groupByDay(rows, now, t);

  return (
    <div>
      <PageHeader
        title={t("Aktivitet", "Activity")}
        description={t(`De ${MAX_ROWS} senaste händelserna för den här sajten. Ändringar som går att ta tillbaka har en Ångra-knapp.`, `The ${MAX_ROWS} latest events for this site. Changes that can be reverted have an Undo button.`)}
      />

      {rows.length === 0 ? (
        <EmptyState icon={<History />} title={t("Ingen aktivitet ännu", "No activity yet")} description={t("Ändringar på sajten dyker upp här.", "Changes to the site show up here.")} />
      ) : (
        <Card className="overflow-hidden">
          {groups.map((group) => (
            <div key={group.label}>
              <div className="border-b border-neutral-200 bg-neutral-50 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-neutral-500">
                {group.label}
              </div>
              <ul className="divide-y divide-neutral-100">
                {group.rows.map((row) => (
                  <li key={row.id} className="flex items-start gap-3 px-5 py-4">
                    <Avatar name={row.userEmail} size={32} className="mt-0.5" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-neutral-900">{describeActivity(row, t)}</p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-neutral-500">
                        <span className="truncate">{row.userEmail}</span>
                        <span aria-hidden>·</span>
                        <span title={formatDateTime(row.createdAt, t.lang)}>{relativeTime(row.createdAt, now, t.lang)}</span>
                      </div>
                    </div>
                    <div className="shrink-0 pl-2">
                      {row.undoneAt ? (
                        <Badge tone="neutral">{t("Ångrad", "Undone")}</Badge>
                      ) : mayUndo && isUndoData(row.undoData) ? (
                        <UndoActivityButton logId={row.id} />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
