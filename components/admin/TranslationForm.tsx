"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { DraftBar, type DraftInfo } from "@/components/admin/DraftBar";
import LivePreview from "@/components/admin/LivePreview";
import { useLivePreviewPrefs } from "@/components/admin/live-preview-prefs";
import { previewPathForPage } from "@/lib/preview-protocol";
import type { EntityType } from "@/lib/content/model";
import type { DraftAccess } from "@/lib/permissions/rules";
import { SubmitButton, useT } from "@/components/ui";
import { cn } from "@/lib/cn";

export type TranslationFormProps = {
  /** Server action (bunden med sajt, språk, typ och id). */
  action: (formData: FormData) => Promise<void>;
  siteId: string;
  type: EntityType;
  entityId: string;
  /** Riktig språkkod, t.ex. "en". */
  locale: string;
  /** "Engelska" — visas i sparraden. */
  localeName: string;
  /** Standardspråkets namn ("Svenska"). */
  sourceName: string;
  returnTo: string;
  baseRevisionId: string | null;
  draftMode: boolean;
  draft: DraftInfo;
  locked: boolean;
  /** Fas 4: rollens publiceringsrätt för enheten (samma på alla språk). Utelämnad = allt som förut. */
  access?: DraftAccess;
  historyHref: string;
  /** Sidor: förhandsgranskningen på valt språk (samma växel som standardspråkets redigerare). */
  preview?: { pageSlug: string; isOwner: boolean } | null;
  /** Inget att översätta: bara de låsta fälten visas, ingen Spara. */
  empty?: boolean;
  children: React.ReactNode;
};

/**
 * Översättningens formulär i redigeringsvyerna (docs/RELEASE-1.0.md
 * "Integration" D): fälten (server-renderade `children`), sparraden
 * ("Spara översättning" / "Spara utkast") och i utkastläge sparraden för
 * språket — Publicera · Schemalägg · Förkasta · Historik gäller VALT språk.
 * Osparade ändringar spåras så att Publicera kräver att man sparar först.
 */
export function TranslationForm(props: TranslationFormProps) {
  const { action, siteId, type, entityId, locale, localeName, sourceName, returnTo, baseRevisionId, draftMode, draft, locked, access, historyHref, preview, empty, children } = props;
  const t = useT();
  // Språknamnen mitt i en mening: gemener på svenska, versal på engelska.
  const inSentence = (name: string) => (t.lang === "en" ? name : name.toLowerCase());
  const [dirty, setDirty] = useState(false);
  const [prefs, setPrefs] = useLivePreviewPrefs();
  const previewOpen = Boolean(preview) && prefs.open;

  useEffect(() => {
    if (!dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const form = (
    <form
      action={action}
      onInput={() => setDirty(true)}
      onSubmit={() => setDirty(false)}
      className="space-y-6"
      data-testid="translation-form"
      data-locale={locale}
    >
      <input type="hidden" name="returnTo" value={returnTo} />
      {baseRevisionId ? <input type="hidden" name="baseRevisionId" value={baseRevisionId} /> : null}
      {children}

      <div data-savebar="" className="sticky bottom-0 z-10 -mx-4 space-y-3 border-t border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
        {draftMode || draft ? (
          <DraftBar
            siteId={siteId}
            type={type}
            entityId={entityId}
            locale={locale}
            draft={draft}
            locked={locked}
            access={access}
            dirty={dirty}
            historyHref={historyHref}
          />
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-3">
          <p aria-live="polite" className="mr-auto flex items-center gap-2 text-sm">
            <span aria-hidden className={cn("size-2 rounded-full", dirty ? "bg-amber-500" : "bg-neutral-300")} />
            <span className={dirty ? "font-medium text-amber-800" : "text-neutral-500"}>
              {dirty
                ? t("Osparade ändringar", "Unsaved changes")
                : t(`Tomma fält visar ${inSentence(sourceName)} på sajten.`, `Empty fields show ${inSentence(sourceName)} on the site.`)}
            </span>
          </p>
          {!draftMode && !draft ? (
            <Link
              href={historyHref}
              data-testid="history-link"
              className="inline-flex h-8 items-center rounded-lg px-2 text-sm text-neutral-700 hover:bg-neutral-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50"
            >
              {t("Historik", "History")}
            </Link>
          ) : null}
          {empty ? null : (
            <SubmitButton pendingText={t("Sparar…", "Saving…")} data-testid="translation-save">
              {draftMode
                ? t(`Spara utkast (${inSentence(localeName)})`, `Save draft (${inSentence(localeName)})`)
                : t(`Spara översättning (${inSentence(localeName)})`, `Save translation (${inSentence(localeName)})`)}
            </SubmitButton>
          )}
        </div>
      </div>
    </form>
  );

  if (!previewOpen || !preview) return form;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="min-w-0">{form}</div>
      <div className="h-[calc(100dvh-8rem)] min-w-0 overflow-hidden rounded-xl border border-neutral-200 xl:sticky xl:top-20">
        <LivePreview
          // Ladda om efter Spara/Publicera så att förhandsgranskningen visar det senaste.
          key={draft?.updatedAt ?? "live"}
          siteId={siteId}
          pageSlug={preview.pageSlug}
          initialPath={previewPathForPage(preview.pageSlug)}
          isOwner={preview.isOwner}
          getUnsaved={() => []}
          unsavedKey="[]"
          onFocusField={() => ({ status: "missing" })}
          device={prefs.device}
          onDeviceChange={(device) => setPrefs({ device })}
          overlays={prefs.overlays}
          onOverlaysChange={(overlays) => setPrefs({ overlays })}
          onClose={() => setPrefs({ open: false })}
          locale={locale}
        />
      </div>
    </div>
  );
}
