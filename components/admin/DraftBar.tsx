"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, Hand, History, Send, Trash2, X } from "lucide-react";
import {
  cancelContentSchedule,
  discardContentDraft,
  publishContent,
  scheduleContent,
  type ContentActionResult,
} from "@/lib/actions/content";
import { requestPublishAction } from "@/lib/actions/publish-request";
import type { DraftAccess } from "@/lib/permissions/rules";
import {
  formatScheduleLong,
  formatScheduleShort,
  stockholmLocalToUtc,
  utcToStockholmInputs,
  validateScheduledAt,
  type EntityData,
  type EntityType,
  type FieldChange,
} from "@/lib/content/model";
import { relativeTime } from "@/lib/format";
import { Badge, Button, Input, useToast, useT } from "@/components/ui";
import { cn } from "@/lib/cn";

/** Utkastets läge som visas i sparraden. null = inga opublicerade ändringar. */
export type DraftInfo = { updatedAt: string; scheduledAt: string | null } | null;

export type DraftBarProps = {
  siteId: string;
  type: EntityType;
  entityId: string;
  /** Översättningsspråk (riktig kod, t.ex. "en"); utelämnat = standardspråket. */
  locale?: string | null;
  draft: DraftInfo;
  /** Sajten är låst (billing): inget kan publiceras; schemalagt ligger kvar. */
  locked?: boolean;
  /** Det finns osparade ändringar i formuläret — Publicera/Schemalägg/Förkasta kräver att man sparar först. */
  dirty?: boolean;
  /** Ett opublicerat inlägg kan publiceras/schemaläggas även utan utkast. */
  publishableWithoutDraft?: boolean;
  historyHref?: string;
  /** Blockredigeraren byter etiketter (blocknyckel → fältets namn) i konfliktens skillnadslista. */
  fieldLabel?: (field: string) => string;
  /** Efter lyckad åtgärd. `live` finns efter Förkasta. */
  onChanged?: (event: { kind: "published" | "discarded" | "scheduled" | "unscheduled"; draft: DraftInfo; live?: EntityData | null }) => void;
  className?: string;
  /** "bar" = i en sticky sparrad, "card" = i ett kort (sidokolumn/överst). */
  layout?: "bar" | "card";
  /**
   * Fas 4: rollens behörigheter för enheten. Utan publiceringsrätt döljs
   * Publicera/Schemalägg och "Begär publicering" visas i stället. Utelämnad = allt som förut.
   */
  access?: DraftAccess;
};

/**
 * Sparraden i utkastläge (docs/RELEASE-1.0.md fas 1):
 * "Utkast sparat · Publicera · Schemalägg · Förkasta", schemaläggning med
 * datum + tid i svensk tid och konfliktdialogen ("Publicera ändå" / "Visa
 * skillnad"). Stabila data-testid för e2e: draft-bar, draft-status,
 * draft-publish, draft-schedule, draft-discard, draft-cancel-schedule,
 * schedule-date, schedule-time, schedule-confirm, conflict-dialog,
 * conflict-force, conflict-diff, history-link.
 */
export function DraftBar({
  siteId,
  type,
  entityId,
  locale = null,
  draft,
  locked = false,
  dirty = false,
  publishableWithoutDraft = false,
  historyHref,
  fieldLabel,
  onChanged,
  className,
  layout = "bar",
  access,
}: DraftBarProps) {
  const t = useT();
  const router = useRouter();
  const { toast } = useToast();
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<null | "publish" | "discard" | "schedule" | "cancel" | "request">(null);
  const [request, setRequest] = useState<DraftAccess["request"]>(access?.request ?? null);
  const serverRequest = access?.request ? `${access.request.by}|${access.request.at}` : "";
  useEffect(() => {
    setRequest(access?.request ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverRequest]);
  const mayPublish = access?.canPublish ?? true;
  const mayRequest = Boolean(access?.canRequestPublish) && !mayPublish;
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [conflict, setConflict] = useState<FieldChange[] | null>(null);
  const [showDiff, setShowDiff] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const target = { siteId, type, entityId, locale };

  const scheduledAt = draft?.scheduledAt ? new Date(draft.scheduledAt) : null;
  const hasDraft = Boolean(draft);
  const canPublish = (hasDraft || publishableWithoutDraft) && !locked && !dirty;
  const working = busy !== null || pending;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (conflict && !dialog.open) dialog.showModal?.();
    if (!conflict && dialog.open) dialog.close();
  }, [conflict]);

  function done(result: ContentActionResult, kind: "published" | "discarded" | "scheduled" | "unscheduled", nextDraft: DraftInfo) {
    if (!result.ok) {
      if (result.code === "conflict") {
        setConflict(result.changes ?? []);
        setShowDiff(false);
        return;
      }
      toast({ tone: "danger", title: t("Det gick inte", "That didn't work"), description: result.error });
      return;
    }
    toast({ tone: kind === "discarded" || kind === "unscheduled" ? "neutral" : "success", title: result.message });
    onChanged?.({ kind, draft: nextDraft, live: result.live });
    startTransition(() => router.refresh());
  }

  async function publish(force = false) {
    setBusy("publish");
    const result = await publishContent(target, { force });
    setBusy(null);
    if (result.ok) setConflict(null);
    done(result, "published", null);
  }

  async function discard() {
    if (!window.confirm(t("Förkasta utkastet? Ändringarna som inte är publicerade försvinner. Det som syns på sajten påverkas inte.", "Discard the draft? The unpublished changes will be lost. What appears on the site isn't affected."))) return;
    setBusy("discard");
    const result = await discardContentDraft(target);
    setBusy(null);
    done(result, "discarded", null);
  }

  async function requestPublish() {
    setBusy("request");
    const result = await requestPublishAction(target);
    setBusy(null);
    if (!result.ok) {
      toast({ tone: "danger", title: t("Det gick inte", "That didn't work"), description: result.error });
      return;
    }
    setRequest(result.request);
    toast({ tone: "success", title: result.message });
    startTransition(() => router.refresh());
  }

  async function cancel() {
    setBusy("cancel");
    const result = await cancelContentSchedule(target);
    setBusy(null);
    done(result, "unscheduled", draft ? { ...draft, scheduledAt: null } : null);
  }

  const status = locked && scheduledAt
    ? { tone: "danger" as const, text: t(`Schemalagd ${formatScheduleShort(scheduledAt, undefined, t)} · väntar – sajten är låst`, `Scheduled ${formatScheduleShort(scheduledAt, undefined, t)} · waiting – the site is locked`) }
    : scheduledAt
      ? { tone: "brand" as const, text: t(`Schemalagd ${formatScheduleShort(scheduledAt, undefined, t)}`, `Scheduled ${formatScheduleShort(scheduledAt, undefined, t)}`) }
      : hasDraft
        ? { tone: "warning" as const, text: t(`Utkast sparat ${relativeTime(draft!.updatedAt, undefined, t.lang)}`, `Draft saved ${relativeTime(draft!.updatedAt, undefined, t.lang)}`) }
        : publishableWithoutDraft
          ? { tone: "neutral" as const, text: t("Inte publicerat", "Not published") }
          : null;

  return (
    <div
      data-testid="draft-bar"
      data-draft-state={scheduledAt ? (locked ? "waiting-locked" : "scheduled") : hasDraft ? "draft" : "none"}
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-x-2 gap-y-2",
        layout === "card" && "flex-col items-stretch",
        className,
      )}
    >
      <div aria-live="polite" className={cn("flex min-w-0 items-center gap-2 text-sm", layout === "card" && "flex-wrap")}>
        {status ? (
          <Badge tone={status.tone} dot data-testid="draft-status">
            {status.text}
          </Badge>
        ) : (
          <span data-testid="draft-status" className="text-neutral-500">
            {t("Inga opublicerade ändringar", "No unpublished changes")}
          </span>
        )}
        {request && hasDraft ? (
          <Badge tone="brand" data-testid="draft-request-status" title={new Date(request.at).toLocaleString(t.lang === "en" ? "en-GB" : "sv-SE")}>
            {t("Publicering begärd av", "Publishing requested by")} {request.by}
          </Badge>
        ) : null}
        {dirty && (hasDraft || publishableWithoutDraft) ? (
          <span className="text-xs text-neutral-500">
            {mayPublish ? t("Spara först för att kunna publicera.", "Save first to be able to publish.") : t("Spara först för att kunna begära publicering.", "Save first to be able to request publishing.")}
          </span>
        ) : null}
      </div>

      <div className={cn("flex flex-wrap items-center gap-2", layout === "card" && "pt-1")}>
        {mayRequest && hasDraft ? (
          <Button
            type="button"
            size="sm"
            icon={<Hand />}
            data-testid="draft-request-publish"
            disabled={dirty || locked || working}
            loading={busy === "request"}
            onClick={requestPublish}
            title={locked ? t("Sajten är låst just nu.", "The site is locked right now.") : t("Be någon som får publicera att granska och publicera utkastet.", "Ask someone who can publish to review and publish the draft.")}
          >
            {request ? t("Påminn om publicering", "Send a publishing reminder") : t("Begär publicering", "Request publishing")}
          </Button>
        ) : null}
        {mayRequest && hasDraft ? (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            icon={<Trash2 />}
            data-testid="draft-discard"
            disabled={dirty || working}
            loading={busy === "discard"}
            onClick={discard}
            className="text-red-700 hover:bg-red-50"
          >
            {t("Förkasta", "Discard")}
          </Button>
        ) : null}
        {mayPublish && (hasDraft || publishableWithoutDraft) ? (
          <>
            <Button
              type="button"
              size="sm"
              icon={<Send />}
              data-testid="draft-publish"
              disabled={!canPublish || working}
              loading={busy === "publish"}
              onClick={() => publish(false)}
              title={locked ? t("Sajten är låst – inget kan publiceras just nu.", "The site is locked – nothing can be published right now.") : undefined}
            >
              {scheduledAt ? t("Publicera nu", "Publish now") : t("Publicera", "Publish")}
            </Button>
            {scheduledAt ? (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                icon={<X />}
                data-testid="draft-cancel-schedule"
                disabled={working}
                loading={busy === "cancel"}
                onClick={cancel}
              >
                {t("Avbryt schemaläggning", "Cancel schedule")}
              </Button>
            ) : null}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              icon={<CalendarClock />}
              data-testid="draft-schedule"
              aria-expanded={scheduleOpen}
              disabled={!canPublish || working}
              onClick={() => setScheduleOpen((open) => !open)}
            >
              {scheduledAt ? t("Ändra tid", "Change time") : t("Schemalägg", "Schedule")}
            </Button>
            {hasDraft ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                icon={<Trash2 />}
                data-testid="draft-discard"
                disabled={dirty || working}
                loading={busy === "discard"}
                onClick={discard}
                className="text-red-700 hover:bg-red-50"
              >
                {t("Förkasta", "Discard")}
              </Button>
            ) : null}
          </>
        ) : null}
        {historyHref ? (
          <Link
            href={historyHref}
            data-testid="history-link"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
          >
            <History aria-hidden className="size-4" />
            {t("Historik", "History")}
          </Link>
        ) : null}
      </div>

      {scheduleOpen ? (
        <SchedulePanel
          initial={scheduledAt}
          busy={busy === "schedule"}
          onCancel={() => setScheduleOpen(false)}
          onSubmit={async (date, time) => {
            setBusy("schedule");
            const result = await scheduleContent(target, date, time);
            setBusy(null);
            if (result.ok) setScheduleOpen(false);
            done(result, "scheduled", draft ? { ...draft, scheduledAt: result.ok ? (result.scheduledAt ?? null) : draft.scheduledAt } : null);
          }}
        />
      ) : null}

      <dialog
        ref={dialogRef}
        data-testid="conflict-dialog"
        aria-labelledby={`${entityId}-conflict-title`}
        onClose={() => setConflict(null)}
        className="m-auto w-[min(36rem,calc(100vw-2rem))] rounded-xl border border-neutral-200 bg-white p-0 shadow-xl backdrop:bg-neutral-900/40"
      >
        {conflict ? (
          <div className="space-y-4 p-5 sm:p-6">
            <div className="space-y-1">
              <h2 id={`${entityId}-conflict-title`} className="text-base font-semibold text-neutral-900">
                {t("Någon annan har publicerat ändringar", "Someone else has published changes")}
              </h2>
              <p className="text-sm text-neutral-600">
                {t("Sedan du började på utkastet har en annan version publicerats. Publicerar du ändå ersätts den av ditt utkast.", "Another version has been published since you started the draft. If you publish anyway, your draft replaces it.")}
              </p>
            </div>
            {showDiff ? (
              <ChangeList changes={conflict} fieldLabel={fieldLabel} emptyText={t("Ditt utkast är likadant som det som är publicerat nu.", "Your draft is the same as what is published now.")} />
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setConflict(null)}>
                {t("Avbryt", "Cancel")}
              </Button>
              <Button type="button" variant="secondary" data-testid="conflict-diff" onClick={() => setShowDiff((v) => !v)}>
                {showDiff ? t("Dölj skillnad", "Hide differences") : t("Visa skillnad", "Show differences")}
              </Button>
              <Button type="button" data-testid="conflict-force" loading={busy === "publish"} onClick={() => publish(true)}>
                {t("Publicera ändå", "Publish anyway")}
              </Button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

function SchedulePanel({
  initial,
  busy,
  onCancel,
  onSubmit,
}: {
  initial: Date | null;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (date: string, time: string) => void;
}) {
  const t = useT();
  const id = useId();
  const defaults = useMemo(() => {
    // Förslag: befintlig tid, annars i morgon 08:00.
    if (initial) return utcToStockholmInputs(initial);
    const tomorrow = utcToStockholmInputs(new Date(Date.now() + 24 * 60 * 60 * 1000));
    return { date: tomorrow.date, time: "08:00" };
  }, [initial]);
  const [date, setDate] = useState(defaults.date);
  const [time, setTime] = useState(defaults.time);

  const parsed = stockholmLocalToUtc(date, time, t);
  const problem = parsed.ok ? validateScheduledAt(parsed.at, new Date(), t) : parsed.error;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-title`}
      className="basis-full rounded-lg border border-neutral-200 bg-neutral-50 p-3"
    >
      <p id={`${id}-title`} className="mb-2 text-sm font-medium text-neutral-800">
        {t("Schemalägg publicering", "Schedule publishing")}
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1 text-xs font-medium text-neutral-600">
          <span className="block">{t("Datum", "Date")}</span>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="schedule-date" className="h-9 w-40" />
        </label>
        <label className="space-y-1 text-xs font-medium text-neutral-600">
          <span className="block">{t("Tid (svensk tid)", "Time (Swedish time)")}</span>
          <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} data-testid="schedule-time" className="h-9 w-28" step={60} />
        </label>
        <div className="flex gap-2">
          <Button
            type="button"
            size="sm"
            data-testid="schedule-confirm"
            disabled={Boolean(problem)}
            loading={busy}
            onClick={() => onSubmit(date, time)}
          >
            {t("Schemalägg", "Schedule")}
          </Button>
          <Button type="button" size="sm" variant="ghost" onClick={onCancel}>
            {t("Avbryt", "Cancel")}
          </Button>
        </div>
      </div>
      <p aria-live="polite" data-testid="schedule-summary" className={cn("mt-2 text-xs", problem ? "text-red-700" : "text-neutral-600")}>
        {problem
          ? problem
          : parsed.ok
            ? t(
                `Publiceras ${formatScheduleLong(parsed.at, t)} (svensk tid). Fram till dess syns ändringen inte på sajten.`,
                `Will be published ${formatScheduleLong(parsed.at, t)} (Swedish time). Until then the change won't appear on the site.`,
              )
            : null}
      </p>
    </div>
  );
}

/** Fältvis lista "före → efter". Används i konfliktdialogen och på historiksidan. */
export function ChangeList({
  changes,
  fieldLabel,
  emptyText,
  beforeLabel,
  afterLabel,
}: {
  changes: FieldChange[];
  fieldLabel?: (field: string) => string;
  emptyText: string;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const t = useT();
  if (changes.length === 0) return <p className="text-sm text-neutral-500">{emptyText}</p>;
  return (
    <ul data-testid="change-list" className="max-h-80 divide-y divide-neutral-200 overflow-y-auto rounded-lg border border-neutral-200">
      {changes.map((change) => (
        <li key={change.field} data-testid="change-item" data-field={change.field} className="space-y-1.5 px-3 py-2.5 text-sm">
          <p className="font-medium text-neutral-800">{fieldLabel ? fieldLabel(change.field) : change.label}</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <ChangeValue label={beforeLabel ?? t("Publicerat nu", "Published now")} value={change.before} tone="before" />
            <ChangeValue label={afterLabel ?? t("Ditt utkast", "Your draft")} value={change.after} tone="after" />
          </div>
        </li>
      ))}
    </ul>
  );
}

function ChangeValue({ label, value, tone }: { label: string; value: string | null; tone: "before" | "after" }) {
  const t = useT();
  return (
    <div
      className={cn(
        "min-w-0 rounded-md border px-2 py-1.5",
        tone === "before" ? "border-red-100 bg-red-50/60" : "border-emerald-100 bg-emerald-50/60",
      )}
    >
      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">{label}</p>
      <p className="whitespace-pre-wrap break-words text-neutral-800">
        {value === null ? <span className="italic text-neutral-400">{t("(tomt)", "(empty)")}</span> : truncate(value)}
      </p>
    </div>
  );
}

function truncate(value: string, max = 600): string {
  return value.length > max ? `${value.slice(0, max)} …` : value;
}
