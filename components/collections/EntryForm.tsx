"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Save, Undo2 } from "lucide-react";
import { slugify } from "@/components/content/slugify";
import { saveEntryAction, setEntryPublishedAction, type EntryActionResult } from "@/lib/actions/collections";
import { undoActivity } from "@/lib/actions/undo";
import { DraftBar, type DraftInfo } from "@/components/admin/DraftBar";
import type { DraftAccess } from "@/lib/permissions/rules";
import type { EditorValue, EditorValues } from "@/lib/collections/serialize";
import type { CollectionField } from "@/lib/collections/types";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Field,
  Input,
  fieldIds,
  useT,
  useToast,
} from "@/components/ui";
import { EntryFieldInput, fieldDomId } from "./EntryFields";

export type EntryFormCollection = {
  key: string;
  label: string;
  singular: string;
  titleField: string;
  hasSlug: boolean;
  /** Bara synliga fält (dolda/orphan skickas inte till klienten). */
  fields: CollectionField[];
};

export type EntryFormEntry = {
  id: string;
  slug: string | null;
  published: boolean;
  publishedAt: string | null;
};

/** Utkastläget (release 1.0, docs/RELEASE-1.0.md "Integration" B). */
export type EntryFormDrafts = {
  draftMode: boolean;
  /** Revisionen formuläret laddades mot (skickas med vid Spara). */
  baseRevisionId: string | null;
  draft: DraftInfo;
  locked: boolean;
  historyHref?: string;
  /** Det publicerade läget (formuläret visar utkastet när det finns). */
  livePublished: boolean;
  /** Fas 4: rollens behörigheter i sparraden (utelämnad = allt). */
  access?: DraftAccess;
};

type EntryFormProps = {
  siteId: string;
  collection: EntryFormCollection;
  entry: EntryFormEntry | null;
  initialValues: EditorValues;
  /** /admin/sites/[siteId]/samlingar/[key] */
  listHref: string;
  drafts?: EntryFormDrafts;
};

/**
 * Senaste ångringsbara sparningen per post. Formuläret monteras om efter
 * Spara (ny `key` när posten uppdaterats på servern), så Ångra-knappen i
 * sparraden måste överleva det — samma upplevelse som blockredigeraren.
 */
const lastUndoByEntry = new Map<string, string>();

function sameValue(a: EditorValue | undefined, b: EditorValue | undefined): boolean {
  if (typeof a === "object" && a !== null && typeof b === "object" && b !== null) {
    return a.value === b.value && a.alt === b.alt;
  }
  return a === b;
}

/**
 * Skapa/redigera en post. Sparar via server actions (lib/actions/collections.ts)
 * utan sidomladdning, visar fel vid respektive fält och en sticky sparrad
 * (som PostForm). "Publicera" sparar först eventuella osparade ändringar.
 *
 * data-testid: entry-form, entry-save, entry-publish, entry-unpublish, entry-status.
 */
export function EntryForm({ siteId, collection, entry, initialValues, listHref, drafts }: EntryFormProps) {
  const router = useRouter();
  const { toast } = useToast();
  const t = useT();
  const draftMode = Boolean(drafts?.draftMode);
  const [draftInfo, setDraftInfo] = useState<DraftInfo>(drafts?.draft ?? null);
  /** Senaste sparningen i direktläge som går att ångra (aktivitetsloggens id). */
  const [undoId, setUndoIdState] = useState<string | null>(() => (entry ? (lastUndoByEntry.get(entry.id) ?? null) : null));
  function setUndoId(next: string | null, entryId = entry?.id) {
    if (entryId) {
      if (next) lastUndoByEntry.set(entryId, next);
      else lastUndoByEntry.delete(entryId);
    }
    setUndoIdState(next);
  }
  const [undoing, setUndoing] = useState(false);
  const serverDraftKey = drafts?.draft ? `${drafts.draft.updatedAt}|${drafts.draft.scheduledAt ?? ""}` : "none";
  useEffect(() => {
    setDraftInfo(drafts?.draft ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serverDraftKey]);
  const fieldLabelFor = useMemo(() => {
    const labels = new Map(collection.fields.map((f) => [f.key, f.label?.trim() || f.key]));
    return (field: string) => {
      if (field === "slug") return t("Webbadress", "URL");
      if (labels.has(field)) return labels.get(field)!;
      if (field.endsWith(".alt") && labels.has(field.slice(0, -4))) return t(`${labels.get(field.slice(0, -4))} (alt-text)`, `${labels.get(field.slice(0, -4))} (alt text)`);
      return field;
    };
  }, [collection.fields, t]);

  const [values, setValues] = useState<EditorValues>(initialValues);
  const [slug, setSlug] = useState(entry?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(entry?.slug));
  const [published, setPublished] = useState(entry?.published ?? false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState<null | "save" | "publish" | "unpublish">(null);

  const baseline = useRef({ values: initialValues, slug: entry?.slug ?? "" });
  const navigating = useRef(false);

  const dirty = useMemo(() => {
    const start = baseline.current;
    if (collection.hasSlug && slug !== start.slug) return true;
    return collection.fields.some((field) => !sameValue(values[field.key], start.values[field.key]));
  }, [values, slug, collection]);

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      if (navigating.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  function setValue(key: string, next: EditorValue) {
    setValues((current) => ({ ...current, [key]: next }));
    if (fieldErrors[key]) setFieldErrors(({ [key]: _removed, ...rest }) => rest);
    if (key === collection.titleField && collection.hasSlug && !slugTouched && typeof next === "string") {
      setSlug(slugify(next));
    }
  }

  function showFailure(result: Extract<EntryActionResult, { ok: false }>) {
    setFieldErrors(result.fieldErrors ?? {});
    setFormError(result.error);
    // Fältfel visas vid fälten (och i sparraden); en toast skulle bara täcka Spara-knappen.
    if (!result.fieldErrors || Object.keys(result.fieldErrors).length === 0) {
      toast({ title: result.error, tone: "danger" });
    }
    const firstKey = Object.keys(result.fieldErrors ?? {})[0];
    if (firstKey) {
      const element = document.getElementById(firstKey === "slug" ? "entry-slug" : fieldDomId(firstKey));
      element?.scrollIntoView({ block: "center", behavior: "smooth" });
      if (element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement) {
        element.focus({ preventScroll: true });
      }
    }
  }

  /** Sparar; returnerar postens id eller null vid fel. */
  async function save(): Promise<{ id: string; created: boolean; undoId: string | null } | null> {
    const result = await saveEntryAction(siteId, collection.key, entry?.id ?? null, {
      slug: collection.hasSlug ? slug : undefined,
      values,
      baseRevisionId: drafts?.baseRevisionId ?? null,
    });
    if (!result.ok) {
      showFailure(result);
      return null;
    }
    setFieldErrors({});
    setFormError(null);
    if (result.slug !== null) setSlug(result.slug);
    baseline.current = { values, slug: result.slug ?? "" };
    if (result.mode === "draft" && entry) setDraftInfo(result.draft ?? null);
    setUndoId(result.mode === "direct" ? (result.undoId ?? null) : null);
    return { id: result.entryId, created: !entry, undoId: result.mode === "direct" ? (result.undoId ?? null) : null };
  }

  async function undoLastSave(id: string) {
    if (undoing) return;
    setUndoing(true);
    const result = await undoActivity(id);
    setUndoing(false);
    if (!result.ok) {
      toast({ title: t("Kunde inte ångra", "Couldn’t undo"), description: result.error, tone: "danger" });
      return;
    }
    setUndoId(null);
    toast({ title: t("Ändringen ångrades", "Change undone"), description: result.detail, tone: "success" });
    navigating.current = true;
    router.refresh();
  }

  async function onSave() {
    setBusy("save");
    try {
      const saved = await save();
      if (!saved) return;
      if (draftMode) {
        toast({
          title: saved.created ? t("Posten är skapad", "Entry created") : t("Utkast sparat", "Draft saved"),
          description: saved.created
            ? t("Den är inte publicerad ännu. Publicera eller schemalägg den här.", "It isn’t published yet. Publish or schedule it here.")
            : t("Ändringen syns inte på sajten förrän du klickar på Publicera.", "The change won’t appear on the site until you click Publish."),
        });
      } else {
        const undo = saved.undoId;
        toast({
          title: t("Sparat", "Saved"),
          description: published
            ? t("Ändringarna syns på sajten inom kort.", "The changes will appear on the site shortly.")
            : t("Posten är inte publicerad ännu.", "The entry isn’t published yet."),
          ...(undo ? { action: { label: t("Ångra", "Undo"), onClick: () => void undoLastSave(undo) } } : {}),
        });
      }
      if (saved.created) {
        navigating.current = true;
        router.replace(`${listHref}/${saved.id}`);
      } else {
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  async function onPublish(next: boolean) {
    setBusy(next ? "publish" : "unpublish");
    setUndoId(null);
    try {
      let id = entry?.id ?? null;
      let created = false;
      if (next && (dirty || !id)) {
        const saved = await save();
        if (!saved) return;
        id = saved.id;
        created = saved.created;
      }
      if (!id) return;
      const result = await setEntryPublishedAction(siteId, collection.key, id, next);
      if (!result.ok) {
        showFailure(result);
        if (created) {
          navigating.current = true;
          router.replace(`${listHref}/${id}`);
        }
        return;
      }
      setPublished(result.published);
      toast({
        title: next ? t("Publicerad", "Published") : t("Avpublicerad", "Unpublished"),
        description: next
          ? t("Posten syns på sajten inom kort.", "The entry will appear on the site shortly.")
          : t("Posten syns inte längre på sajten.", "The entry no longer appears on the site."),
      });
      if (created) {
        navigating.current = true;
        router.replace(`${listHref}/${id}`);
      } else {
        router.refresh();
      }
    } finally {
      setBusy(null);
    }
  }

  const titleKey = collection.titleField;
  const orderedFields = [
    ...collection.fields.filter((f) => f.key === titleKey),
    ...collection.fields.filter((f) => f.key !== titleKey),
  ];
  const slugHint = fieldIds("entry-slug").hintId;

  return (
    <form
      data-testid="entry-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) void onSave();
      }}
    >
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
        <Card className="min-w-0">
          <CardContent className="space-y-5 pt-5 sm:pt-6">
            {formError && Object.keys(fieldErrors).length === 0 ? (
              <Alert tone="danger">{formError}</Alert>
            ) : null}
            {orderedFields.map((field) => (
              <div key={field.key} className="space-y-5">
                <EntryFieldInput
                  siteId={siteId}
                  field={field}
                  value={values[field.key] ?? (field.type === "boolean" ? false : field.type === "image" ? { value: "", alt: "" } : "")}
                  error={fieldErrors[field.key]}
                  onChange={(next) => setValue(field.key, next)}
                />
                {field.key === titleKey && collection.hasSlug ? (
                  <Field
                    htmlFor="entry-slug"
                    label={t("Webbadress", "URL")}
                    hint={t("Skapas från titeln, men du kan ändra den. Små bokstäver och bindestreck.", "Created from the title, but you can change it. Lowercase letters and hyphens.")}
                    error={fieldErrors.slug}
                  >
                    <div className="flex items-stretch">
                      <span
                        aria-hidden
                        className="inline-flex items-center rounded-l-lg border border-r-0 border-neutral-300 bg-neutral-50 px-3 font-mono text-sm text-neutral-500"
                      >
                        …/
                      </span>
                      <Input
                        id="entry-slug"
                        type="text"
                        value={slug}
                        invalid={Boolean(fieldErrors.slug)}
                        onChange={(event) => {
                          setSlug(event.target.value);
                          setSlugTouched(true);
                        }}
                        placeholder={t("skapas-fran-titeln", "created-from-the-title")}
                        aria-describedby={slugHint}
                        className="rounded-l-none font-mono"
                      />
                    </div>
                  </Field>
                ) : null}
              </div>
            ))}
          </CardContent>
        </Card>

        {draftMode ? (
          <Card>
            <CardHeader
              actions={
                <Badge tone={published ? "success" : "neutral"} dot data-testid="entry-status">
                  {published ? t("Publicerad", "Published") : t("Inte publicerad", "Not published")}
                </Badge>
              }
            >
              <CardTitle>{t("Publicering", "Publishing")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-neutral-600">
                {entry
                  ? t("Spara skriver ett utkast. Det syns på sajten först när du publicerar.", "Save writes a draft. It doesn’t appear on the site until you publish.")
                  : t("Posten skapas opublicerad. Du publicerar den i nästa steg.", "The entry is created unpublished. You publish it in the next step.")}
              </p>
              {entry ? (
                <DraftBar
                  layout="card"
                  siteId={siteId}
                  type="entry"
                  entityId={entry.id}
                  draft={draftInfo}
                  locked={drafts?.locked}
                  access={drafts?.access}
                  dirty={dirty}
                  publishableWithoutDraft={!published}
                  fieldLabel={fieldLabelFor}
                  onChanged={(event) => {
                    setDraftInfo(event.draft);
                    if (event.kind === "published") setPublished(true);
                    navigating.current = true;
                  }}
                />
              ) : null}
              {entry?.publishedAt ? (
                <p className="text-xs text-neutral-500">{t("Först publicerad", "First published")} {formatDate(entry.publishedAt, t.lang)}</p>
              ) : null}
              {entry && published && (drafts?.access?.canPublish ?? true) ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={<EyeOff />}
                  loading={busy === "unpublish"}
                  disabled={busy !== null}
                  onClick={() => {
                    const message = t(
                      "Avpublicera posten? Den försvinner från sajten direkt. Du kan publicera den igen.",
                      "Unpublish the entry? It disappears from the site immediately. You can publish it again.",
                    );
                    if (window.confirm(message)) void onPublish(false);
                  }}
                  data-testid="entry-unpublish"
                >
                  {t("Avpublicera", "Unpublish")}
                </Button>
              ) : null}
            </CardContent>
          </Card>
        ) : (
        <Card>
          <CardHeader
            actions={
              <Badge tone={published ? "success" : "neutral"} dot data-testid="entry-status">
                {published ? t("Publicerad", "Published") : t("Utkast", "Draft")}
              </Badge>
            }
          >
            <CardTitle>{t("Publicering", "Publishing")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-neutral-600">
              {published
                ? t("Posten syns på sajten. Sparade ändringar syns direkt.", "The entry is visible on the site. Saved changes appear immediately.")
                : t("Posten syns bara här i panelen tills du publicerar den.", "The entry is only visible here in the panel until you publish it.")}
            </p>
            {entry?.publishedAt ? (
              <p className="text-xs text-neutral-500">{t("Först publicerad", "First published")} {formatDate(entry.publishedAt, t.lang)}</p>
            ) : null}
            {published ? (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                icon={<EyeOff />}
                loading={busy === "unpublish"}
                disabled={busy !== null}
                onClick={() => void onPublish(false)}
                data-testid="entry-unpublish"
              >
                {t("Avpublicera", "Unpublish")}
              </Button>
            ) : (
              <Button
                type="button"
                variant="secondary"
                className="w-full"
                icon={<Eye />}
                loading={busy === "publish"}
                disabled={busy !== null}
                onClick={() => void onPublish(true)}
                data-testid="entry-publish"
              >
                {dirty || !entry ? t("Spara och publicera", "Save and publish") : t("Publicera", "Publish")}
              </Button>
            )}
          </CardContent>
        </Card>
        )}
      </div>

      <div data-savebar="" className="sticky bottom-0 z-10 -mx-4 mt-6 border-t border-neutral-200 bg-white/90 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p aria-live="polite" className="flex items-center gap-2 text-sm">
            <span aria-hidden className={cn("size-2 rounded-full", dirty ? "bg-amber-500" : "bg-neutral-300")} />
            <span className={dirty ? "font-medium text-amber-800" : "text-neutral-500"}>
              {dirty ? t("Osparade ändringar", "Unsaved changes") : t("Inga osparade ändringar", "No unsaved changes")}
            </span>
            {Object.keys(fieldErrors).length > 0 ? (
              <span className="font-medium text-red-700" data-testid="entry-field-errors">
                · {formError ?? t("Kontrollera de markerade fälten.", "Check the highlighted fields.")}
              </span>
            ) : draftMode && entry ? (
              <span className="hidden text-neutral-500 sm:inline">{t("· sparas som utkast, publiceras separat", "· saved as a draft, published separately")}</span>
            ) : null}
          </p>
          {undoId && !dirty && !draftMode ? (
            <Button
              type="button"
              variant="ghost"
              icon={<Undo2 />}
              loading={undoing}
              disabled={busy !== null}
              onClick={() => void undoLastSave(undoId)}
              data-testid="entry-undo"
              className="ml-auto"
            >
              {undoing ? t("Ångrar…", "Undoing…") : t("Ångra", "Undo")}
            </Button>
          ) : null}
          <Button
            type="submit"
            icon={<Save />}
            loading={busy === "save"}
            disabled={busy !== null}
            data-testid="entry-save"
          >
            {busy === "save" ? t("Sparar…", "Saving…") : t("Spara", "Save")}
          </Button>
        </div>
      </div>
    </form>
  );
}
