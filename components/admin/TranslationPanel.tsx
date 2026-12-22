import { Suspense } from "react";
import { Lock } from "lucide-react";
import { saveTranslationAction } from "@/lib/actions/translations";
import { getEditorState } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { draftAccessFor } from "@/lib/permissions/content-guard";
import type { SiteAccessDetails } from "@/lib/permissions/guard";
import { loadEntity, type SharedField, type ViewEntityType } from "@/lib/i18n/entities";
import { progressText, translationProgress, type TranslatableField } from "@/lib/i18n/fields";
import { localeLabel } from "@/lib/i18n/locales";
import type { EditorLocale } from "@/lib/i18n/editor";
import { readTranslation } from "@/lib/i18n/save";
import { markdownToHtml } from "@/lib/markdown";
import { getT } from "@/lib/ui-lang-server";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { FlashToast } from "@/components/admin/FlashToast";
import { TranslationForm } from "@/components/admin/TranslationForm";
import { TranslationRichText } from "@/components/admin/TranslationRichText";
import { Alert, Badge, Card, CardContent, Input, Textarea } from "@/components/ui";

const ERROR_MESSAGES: Record<string, UiText> = {
  invalid: tx(
    "Översättningen kunde inte sparas — någon text är orimligt lång. Korta ner den och försök igen.",
    "The translation couldn’t be saved — some text is far too long. Shorten it and try again.",
  ),
  conflict: tx("Någon annan sparade samtidigt. Ladda om sidan och försök igen.", "Someone else saved at the same time. Reload the page and try again."),
};

function flashMessages(t: T) {
  return {
    translationsaved: {
      title: t("Översättningen sparades", "Translation saved"),
      description: t("Den syns på sajten inom kort.", "It will appear on the site shortly."),
    },
    translationdraft: {
      title: t("Utkast sparat", "Draft saved"),
      description: t("Översättningen syns inte på sajten förrän du publicerar den.", "The translation won’t appear on the site until you publish it."),
    },
  };
}

/**
 * Redigering på ett översättningsspråk i en redigeringsvy (docs/RELEASE-1.0.md
 * "Integration" D): varje översättbart fält med standardspråkets text som
 * referens bredvid (`translation-reference`), fält som delas mellan språken
 * låsta med förklaring (`translation-shared`), och sparraden/utkast/
 * publicera/historik för det valda språket. Samma fält och samma sparning
 * (lib/i18n/save.ts) som översättningsvyn.
 *
 * Returnerar null om enheten inte finns (anroparen visar notFound).
 */
export async function TranslationPanel({
  siteId,
  entityType,
  entityId,
  locale,
  returnTo,
  error,
  preview,
  permission,
}: {
  siteId: string;
  entityType: ViewEntityType;
  entityId: string;
  locale: EditorLocale;
  /** Redigeringsvyns adress med `?locale=` (dit sparningen leder tillbaka). */
  returnTo: string;
  error?: string;
  preview?: { pageSlug: string; isOwner: boolean } | null;
  /** Fas 4: sidans behörighetskontroll — ger sparraden rollens publiceringsrätt för enheten. */
  permission?: SiteAccessDetails;
}) {
  const t = await getT();
  const entity = await loadEntity(siteId, entityType, entityId, t);
  if (!entity) return null;
  const ref = { siteId, type: entityType, entityId: entity.entityId, locale: locale.stored };
  const [translation, editor] = await Promise.all([readTranslation(siteId, entityType, entity.entityId, locale.code), getEditorState(ref)]);
  const locked = editor.state.draftMode || editor.state.draft ? await isSiteLocked(siteId) : false;
  const access = permission ? await draftAccessFor(siteId, permission, ref, editor.state.draftMode) : undefined;
  const fields = entity.fields(translation);
  const progress = translationProgress(fields);
  const sourceName = localeLabel(locale.settings.defaultLocale, t.lang);
  const targetName = localeLabel(locale.code, t.lang);
  // Språknamnen mitt i en mening: gemener på svenska, versal på engelska.
  const inSentence = (name: string) => (t.lang === "en" ? name : name.toLowerCase());

  // Grupper (tjänster) i fältordning; delade fält i samma grupp hamnar sist i gruppen.
  const groups: { title: string | null; fields: TranslatableField[]; shared: SharedField[] }[] = [];
  for (const field of fields) {
    const title = field.group ?? null;
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.fields.push(field);
    else groups.push({ title, fields: [field], shared: [] });
  }
  const ungroupedShared: SharedField[] = [];
  for (const shared of entity.shared) {
    const group = shared.group ? groups.find((g) => g.title === shared.group) : null;
    if (group) group.shared.push(shared);
    else ungroupedShared.push(shared);
  }

  return (
    <div className="max-w-5xl space-y-6" data-testid="translation-editor" data-locale={locale.code}>
      <Suspense fallback={null}>
        <FlashToast messages={flashMessages(t)} />
      </Suspense>
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-neutral-600">
          {entity.description ??
            t(
              `Du redigerar ${inSentence(targetName)}. Lämna ett fält tomt för att visa ${inSentence(sourceName)} på sajten.`,
              `You’re editing ${inSentence(targetName)}. Leave a field empty to show ${inSentence(sourceName)} on the site.`,
            )}
        </p>
        <Badge
          tone={progress.total > 0 && progress.translated >= progress.total ? "success" : "neutral"}
          data-testid="translation-editor-progress"
          className="ml-auto"
        >
          {progressText(progress, t)}
        </Badge>
      </div>

      {error && ERROR_MESSAGES[error] ? <Alert tone="danger">{t(ERROR_MESSAGES[error])}</Alert> : null}

      <TranslationForm
        action={saveTranslationAction.bind(null, siteId, locale.code, entityType, entity.entityId)}
        siteId={siteId}
        type={entityType}
        entityId={entity.entityId}
        locale={locale.code}
        localeName={targetName}
        sourceName={sourceName}
        returnTo={returnTo}
        baseRevisionId={editor.state.baseRevisionId}
        draftMode={editor.state.draftMode}
        draft={editor.state.draft}
        locked={locked}
        access={access}
        historyHref={historyHref(siteId, entityType, entity.entityId, undefined, locale.code)}
        preview={preview}
        empty={fields.length === 0}
      >
        {fields.length === 0 ? <Alert tone="info">{t("Det finns inget att översätta här ännu.", "There’s nothing to translate here yet.")}</Alert> : null}
        {groups.map((group, groupIndex) => (
          // ui-lang-ok: React-nyckel
          <Card key={`${group.title ?? "fält"}-${groupIndex}`}>
            <CardContent className="space-y-5">
              {group.title ? <h2 className="text-base font-semibold text-neutral-900">{group.title}</h2> : null}
              <div className="hidden gap-4 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 md:grid md:grid-cols-2">
                <span>{t(`${sourceName} (standardspråk, referens)`, `${sourceName} (default language, reference)`)}</span>
                <span>{targetName}</span>
              </div>
              {group.fields.map((field) => (
                <FieldRow key={field.name} t={t} field={field} sourceName={inSentence(sourceName)} targetName={inSentence(targetName)} />
              ))}
              {group.shared.map((shared, i) => (
                <SharedRow key={`${shared.label}-${i}`} t={t} shared={shared} />
              ))}
            </CardContent>
          </Card>
        ))}
        {ungroupedShared.length > 0 ? (
          <Card>
            <CardContent className="space-y-4">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">{t("Delas mellan språken", "Shared between languages")}</h2>
                <p className="text-sm text-neutral-600">
                  {t(
                    `De här fälten är samma på alla språk och ändras på ${inSentence(sourceName)}.`,
                    `These fields are the same in all languages and are changed in ${inSentence(sourceName)}.`,
                  )}
                </p>
              </div>
              {ungroupedShared.map((shared, i) => (
                <SharedRow key={`${shared.label}-${i}`} t={t} shared={shared} />
              ))}
            </CardContent>
          </Card>
        ) : null}
      </TranslationForm>
    </div>
  );
}

/** `sourceName`/`targetName` är redan skrivna som de ska stå i en mening. */
function FieldRow({ t, field, sourceName, targetName }: { t: T; field: TranslatableField; sourceName: string; targetName: string }) {
  const inputId = `tr-${field.name.replace(/[^A-Za-z0-9_-]/g, "_")}`;
  const sourceEmpty = !field.source || field.source.trim() === "";
  return (
    <div className="grid gap-2 md:grid-cols-2 md:gap-4" data-testid={`translation-field-${field.name}`}>
      <div className="min-w-0">
        <p className="mb-1 text-sm font-medium text-neutral-800">{field.label}</p>
        <div
          className="max-h-64 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-700"
          aria-label={t(`${field.label} på ${sourceName}`, `${field.label} in ${sourceName}`)}
          data-testid="translation-reference"
        >
          {sourceEmpty ? (
            <span className="italic text-neutral-400">{t("Tomt", "Empty")}</span>
          ) : field.kind === "richtext" ? (
            // markdownToHtml escapar all text och bygger bara egna taggar (lib/markdown.ts).
            <div
              className="prose-sm space-y-2 [&_a]:text-brand-600 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
              dangerouslySetInnerHTML={{ __html: markdownToHtml(field.source) }}
            />
          ) : (
            <span className="whitespace-pre-wrap break-words">{field.source}</span>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-neutral-800 md:invisible">
          {field.label} – {targetName}
        </label>
        {field.kind === "richtext" ? (
          <TranslationRichText name={field.name} defaultValue={field.translation ?? ""} ariaLabel={t(`${field.label} på ${targetName}`, `${field.label} in ${targetName}`)} />
        ) : field.kind === "textarea" ? (
          <Textarea id={inputId} name={field.name} defaultValue={field.translation ?? ""} rows={3} data-testid={`translation-input-${field.name}`} />
        ) : (
          <Input id={inputId} name={field.name} type="text" defaultValue={field.translation ?? ""} data-testid={`translation-input-${field.name}`} />
        )}
      </div>
    </div>
  );
}

/** Ett fält som delas mellan språken: visas låst med förklaring. */
function SharedRow({ t, shared }: { t: T; shared: SharedField }) {
  const isUrl = typeof shared.value === "string" && /^(https?:)?\/\//.test(shared.value);
  return (
    <div className="grid gap-2 md:grid-cols-2 md:gap-4" data-testid="translation-shared">
      <div className="min-w-0">
        <p className="mb-1 flex items-center gap-1.5 text-sm font-medium text-neutral-800">
          <Lock aria-hidden className="size-3.5 text-neutral-500" />
          {shared.label}
        </p>
        <p className="text-xs text-neutral-500">{shared.reason}</p>
      </div>
      <div className="min-w-0">
        <Input
          type="text"
          value={shared.value ?? ""}
          placeholder={t("Tomt", "Empty")}
          readOnly
          disabled
          aria-label={t(`${shared.label} (delas mellan språken, låst)`, `${shared.label} (shared between languages, locked)`)}
          title={shared.reason}
          className={isUrl ? "font-mono text-xs" : undefined}
        />
      </div>
    </div>
  );
}
