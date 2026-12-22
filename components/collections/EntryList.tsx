"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ChevronRight, GripVertical, Image as ImageIcon } from "lucide-react";
import { moveEntryAction, reorderVisibleEntriesAction } from "@/lib/actions/collections";
import { cn } from "@/lib/cn";
import { Badge, Card, useT, useToast } from "@/components/ui";
import { DraftBadge } from "@/components/admin/DraftBadge";
import type { DraftStatus } from "@/lib/content/model";

export type EntryListRow = {
  id: string;
  title: string;
  slug: string | null;
  published: boolean;
  /** Förformaterad statusrad, t.ex. "Publicerad 3 dec" / "Utkast · uppdaterad i går 14:32". */
  statusLine: string;
  statusTitle: string;
  thumbnail: string | null;
  /** Opublicerade ändringar (utkast/schemalagd, fas 1), eller null. */
  draftStatus?: DraftStatus | null;
};

type EntryListProps = {
  siteId: string;
  collectionKey: string;
  rows: EntryListRow[];
  /** /admin/sites/[siteId]/samlingar/[key] */
  basePath: string;
  /** Manuell ordning är påslagen och listan är varken sökt eller filtrerad. */
  canReorder: boolean;
  /** Finns poster före/efter den här sidan (påverkar om upp/ner är möjligt för första/sista raden). */
  hasPrevious: boolean;
  hasNext: boolean;
  showThumbnails: boolean;
};

/**
 * Listan med poster. När samlingen är sortable (och listan inte är sökt/filtrerad):
 * - upp/ner-knappar på varje rad (tangentbord: Tab + Enter; fokus stannar på
 *   knappen och en skärmläsare får höra den nya platsen), och
 * - dra-och-släpp med greppet till vänster (inbyggd HTML5-drag, inga beroenden).
 *
 * data-testid: collection-entry-list, collection-entry-row (data-entry-id),
 * entry-move-up, entry-move-down.
 */
export function EntryList({
  siteId,
  collectionKey,
  rows: initialRows,
  basePath,
  canReorder,
  hasPrevious,
  hasNext,
  showThumbnails,
}: EntryListProps) {
  const router = useRouter();
  const { toast } = useToast();
  const t = useT();
  const [rows, setRows] = useState(initialRows);
  const [busy, setBusy] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const dragStartOrder = useRef<string[] | null>(null);
  const pendingFocus = useRef<{ id: string; direction: "up" | "down" } | null>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());

  // Ny data från servern (efter router.refresh) ersätter den lokala ordningen.
  useEffect(() => setRows(initialRows), [initialRows]);

  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    const preferred = buttonRefs.current.get(`${target.id}:${target.direction}`);
    const other = buttonRefs.current.get(`${target.id}:${target.direction === "up" ? "down" : "up"}`);
    const button = preferred && !preferred.disabled ? preferred : other;
    if (button) {
      button.focus();
      pendingFocus.current = null;
    }
  }, [rows, busy]);

  async function move(id: string, direction: "up" | "down") {
    if (busy) return;
    const index = rows.findIndex((row) => row.id === id);
    const target = direction === "up" ? index - 1 : index + 1;
    const staysOnPage = target >= 0 && target < rows.length;
    const previous = rows;
    if (staysOnPage) {
      const next = [...rows];
      [next[index], next[target]] = [next[target], next[index]];
      setRows(next);
      pendingFocus.current = { id, direction };
      const name = rows[index].title || t("Posten", "The entry");
      setAnnouncement(t(`${name} flyttades till plats ${target + 1}.`, `${name} moved to position ${target + 1}.`));
    }
    setBusy(true);
    const result = await moveEntryAction(siteId, collectionKey, id, direction);
    setBusy(false);
    if (!result.ok) {
      setRows(previous);
      toast({ title: result.error, tone: "danger" });
      return;
    }
    router.refresh();
  }

  async function commitDrag() {
    const before = dragStartOrder.current;
    dragStartOrder.current = null;
    setDragId(null);
    if (!before) return;
    const after = rows.map((row) => row.id);
    if (before.join() === after.join()) return;
    setBusy(true);
    const result = await reorderVisibleEntriesAction(siteId, collectionKey, after);
    setBusy(false);
    if (!result.ok) {
      setRows((current) => before.map((id) => current.find((row) => row.id === id)!).filter(Boolean));
      toast({ title: result.error, tone: "danger" });
      return;
    }
    setAnnouncement(t("Ordningen sparades.", "Order saved."));
    toast({ title: t("Ordningen sparades", "Order saved") });
    router.refresh();
  }

  function onDragOver(event: React.DragEvent<HTMLLIElement>, overId: string) {
    if (!dragId) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (overId === dragId) return;
    setRows((current) => {
      const from = current.findIndex((row) => row.id === dragId);
      const to = current.findIndex((row) => row.id === overId);
      if (from === -1 || to === -1) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  return (
    <>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      <Card className="overflow-hidden">
        <ul className="divide-y divide-neutral-200" data-testid="collection-entry-list" aria-busy={busy || undefined}>
          {rows.map((row, index) => {
            const first = index === 0 && !hasPrevious;
            const last = index === rows.length - 1 && !hasNext;
            return (
              <li
                key={row.id}
                data-testid="collection-entry-row"
                data-entry-id={row.id}
                draggable={canReorder && !busy}
                onDragStart={(event) => {
                  if (!canReorder) return;
                  dragStartOrder.current = rows.map((r) => r.id);
                  setDragId(row.id);
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/plain", row.id);
                }}
                onDragOver={(event) => onDragOver(event, row.id)}
                onDrop={(event) => {
                  event.preventDefault();
                  void commitDrag();
                }}
                onDragEnd={() => {
                  if (dragStartOrder.current) void commitDrag();
                }}
                className={cn("flex items-center", dragId === row.id && "bg-brand-50/60 opacity-70")}
              >
                {canReorder ? (
                  <span
                    aria-hidden
                    title={t("Dra för att flytta", "Drag to move")}
                    className="flex h-full cursor-grab items-center pl-2 text-neutral-400 hover:text-neutral-600 active:cursor-grabbing sm:pl-3"
                  >
                    <GripVertical className="size-4" />
                  </span>
                ) : null}
                <Link
                  href={`${basePath}/${row.id}`}
                  draggable={false}
                  className="flex min-w-0 flex-1 items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50 sm:px-5"
                >
                  {showThumbnails ? (
                    row.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={row.thumbnail}
                        alt=""
                        loading="lazy"
                        className="size-10 shrink-0 rounded-md bg-neutral-100 object-cover"
                      />
                    ) : (
                      <span
                        aria-hidden
                        className="flex size-10 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-400"
                      >
                        <ImageIcon className="size-4" />
                      </span>
                    )
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <p className={cn("truncate font-medium", row.title ? "text-neutral-900" : "italic text-neutral-500")}>
                      {row.title || t("(Utan titel)", "(Untitled)")}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500" title={row.statusTitle}>
                      {row.statusLine}
                      {row.slug ? <span className="font-mono"> · /{row.slug}</span> : null}
                    </p>
                  </div>
                  <Badge tone={row.published ? "success" : "neutral"} className="shrink-0">
                    {row.published ? t("Publicerad", "Published") : row.draftStatus ? t("Inte publicerad", "Not published") : t("Utkast", "Draft")}
                  </Badge>
                  <DraftBadge status={row.draftStatus} />
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-neutral-400" />
                </Link>
                {canReorder ? (
                  <div className="flex shrink-0 items-center gap-0.5 pr-2 sm:pr-3">
                    {(["up", "down"] as const).map((direction) => {
                      // Bara ytterlägena är `disabled`. Under en pågående flytt används
                      // aria-disabled, så att knappen behåller tangentbordsfokus.
                      const disabled = direction === "up" ? first : last;
                      const Icon = direction === "up" ? ArrowUp : ArrowDown;
                      const name = row.title ? `"${row.title}"` : t("posten", "the entry");
                      const label =
                        direction === "up" ? t(`Flytta ${name} upp`, `Move ${name} up`) : t(`Flytta ${name} ner`, `Move ${name} down`);
                      return (
                        <button
                          key={direction}
                          ref={(element) => {
                            const refKey = `${row.id}:${direction}`;
                            if (element) buttonRefs.current.set(refKey, element);
                            else buttonRefs.current.delete(refKey);
                          }}
                          type="button"
                          disabled={disabled}
                          aria-disabled={busy || undefined}
                          aria-label={label}
                          title={direction === "up" ? t("Flytta upp", "Move up") : t("Flytta ner", "Move down")}
                          data-testid={direction === "up" ? "entry-move-up" : "entry-move-down"}
                          onClick={() => {
                            if (!busy) void move(row.id, direction);
                          }}
                          className="flex size-8 items-center justify-center rounded-md text-neutral-500 transition-colors duration-150 hover:bg-neutral-100 hover:text-neutral-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 disabled:pointer-events-none disabled:opacity-30 aria-disabled:opacity-60"
                        >
                          <Icon aria-hidden className="size-4" />
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}
