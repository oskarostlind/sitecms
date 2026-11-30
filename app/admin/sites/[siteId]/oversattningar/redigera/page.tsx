import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";
import { requireEntityView } from "@/lib/permissions/content-guard";
import { saveTranslationAction } from "@/lib/actions/translations";
import { localeLabel, normalizeLocale } from "@/lib/i18n/locales";
import { progressText, translationProgress, type TranslatableField } from "@/lib/i18n/fields";
import { isViewEntityType, loadEntity } from "@/lib/i18n/entities";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { readTranslation } from "@/lib/i18n/save";
import { markdownToHtml } from "@/lib/markdown";
import { FlashToast } from "@/components/admin/FlashToast";
import { TranslationRichText } from "@/components/admin/TranslationRichText";
import { Alert, Badge, Card, CardContent, Input, PageHeader, SubmitButton, Textarea } from "@/components/ui";

const ERROR_MESSAGES: Record<string, string> = {
  invalid: "Översättningen kunde inte sparas — någon text är orimligt lång. Korta ner den och försök igen.",
};

const FLASH_MESSAGES = {
  saved: { title: "Översättningen sparades", description: "Den syns på sajten inom kort." },
};

/**
 * Översätt en enhet fält för fält (docs/RELEASE-1.0.md Fas 3). Vänster:
 * standardspråkets text som referens; höger: översättningen. Tomt fält =
 * inte översatt → sajten visar standardspråkets text. Sparar direkt till
 * content_translations via lib/i18n/save.ts.
 */
export default async function EditTranslationPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ locale?: string; type?: string; id?: string; error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: samma behörighet som enheten som översätts.
  const query = await searchParams;
  await requireEntityView(siteId, query.type, query.id);
  const { locale: rawLocale, type, id, error } = await searchParams;
  const base = `/admin/sites/${siteId}/oversattningar`;

  const settings = await getSiteLocaleSettings(siteId);
  if (!settings) notFound();
  const locale = normalizeLocale(rawLocale);
  if (!locale || locale === settings.defaultLocale || !settings.locales.includes(locale)) redirect(`${base}?error=locale`);
  if (!isViewEntityType(type) || !id) redirect(`${base}?locale=${locale}&error=not-found`);

  const entity = await loadEntity(siteId, type, id);
  if (!entity) redirect(`${base}?locale=${locale}&error=not-found`);

  const translation = await readTranslation(siteId, type, entity.entityId, locale);
  const fields = entity.fields(translation);
  const progress = translationProgress(fields);
  const sourceName = localeLabel(settings.defaultLocale);
  const targetName = localeLabel(locale);

  // Grupper (tjänster) i fältordning.
  const groups: { title: string | null; fields: TranslatableField[] }[] = [];
  for (const field of fields) {
    const title = field.group ?? null;
    const last = groups[groups.length - 1];
    if (last && last.title === title) last.fields.push(field);
    else groups.push({ title, fields: [field] });
  }

  return (
    <div className="max-w-5xl" data-testid="translation-editor">
      <Suspense fallback={null}>
        <FlashToast messages={FLASH_MESSAGES} />
      </Suspense>
      <PageHeader
        title={entity.title || "Namnlös"}
        description={entity.description ?? `Översätt till ${targetName.toLowerCase()}. Lämna ett fält tomt för att visa ${sourceName.toLowerCase()} på sajten.`}
        breadcrumbs={[
          { label: "Översättningar", href: `${base}?locale=${locale}` },
          { label: targetName, href: `${base}?locale=${locale}` },
          { label: entity.title || "Namnlös" },
        ]}
        actions={
          <Badge tone={progress.total > 0 && progress.translated >= progress.total ? "success" : "neutral"} data-testid="translation-editor-progress">
            {progressText(progress)}
          </Badge>
        }
      />

      {error && ERROR_MESSAGES[error] ? (
        <Alert tone="danger" className="mb-6">
          {ERROR_MESSAGES[error]}
        </Alert>
      ) : null}

      {fields.length === 0 ? (
        <Alert tone="info">Det finns inget att översätta här ännu.</Alert>
      ) : (
        <form
          action={saveTranslationAction.bind(null, siteId, locale, type, entity.entityId)}
          className="space-y-6"
          data-testid="translation-form"
        >
          {groups.map((group, groupIndex) => (
            <Card key={`${group.title ?? "fält"}-${groupIndex}`}>
              <CardContent className="space-y-5">
                {group.title ? <h2 className="text-base font-semibold text-neutral-900">{group.title}</h2> : null}
                <div className="hidden gap-4 text-[11px] font-semibold uppercase tracking-wider text-neutral-500 md:grid md:grid-cols-2">
                  <span>{sourceName} (standardspråk)</span>
                  <span>{targetName}</span>
                </div>
                {group.fields.map((field) => (
                  <FieldRow key={field.name} field={field} sourceName={sourceName} targetName={targetName} />
                ))}
              </CardContent>
            </Card>
          ))}

          <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-3 border-t border-neutral-200 bg-neutral-50/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:-mx-8 md:px-8">
            <span className="mr-auto text-xs text-neutral-500">Tomma fält visar {sourceName.toLowerCase()} på sajten.</span>
            <SubmitButton pendingText="Sparar…" data-testid="translation-save">
              Spara översättning
            </SubmitButton>
          </div>
        </form>
      )}
    </div>
  );
}

function FieldRow({ field, sourceName, targetName }: { field: TranslatableField; sourceName: string; targetName: string }) {
  const inputId = `tr-${field.name.replace(/[^A-Za-z0-9_-]/g, "_")}`;
  const sourceEmpty = !field.source || field.source.trim() === "";
  return (
    <div className="grid gap-2 md:grid-cols-2 md:gap-4" data-testid={`translation-field-${field.name}`}>
      <div className="min-w-0">
        <p className="mb-1 text-sm font-medium text-neutral-800">{field.label}</p>
        <div
          className="max-h-64 overflow-y-auto rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-sm text-neutral-700"
          aria-label={`${field.label} på ${sourceName.toLowerCase()}`}
          data-testid="translation-source"
        >
          {sourceEmpty ? (
            <span className="italic text-neutral-400">Tomt</span>
          ) : field.kind === "richtext" ? (
            // markdownToHtml escapar all text och bygger bara egna taggar (lib/markdown.ts).
            <div className="prose-sm space-y-2 [&_a]:text-brand-600 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5" dangerouslySetInnerHTML={{ __html: markdownToHtml(field.source) }} />
          ) : (
            <span className="whitespace-pre-wrap break-words">{field.source}</span>
          )}
        </div>
      </div>
      <div className="min-w-0">
        <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-neutral-800 md:invisible">
          {field.label} – {targetName.toLowerCase()}
        </label>
        {field.kind === "richtext" ? (
          <TranslationRichText name={field.name} defaultValue={field.translation ?? ""} ariaLabel={`${field.label} på ${targetName.toLowerCase()}`} />
        ) : field.kind === "textarea" ? (
          <Textarea
            id={inputId}
            name={field.name}
            defaultValue={field.translation ?? ""}
            rows={3}
            data-testid={`translation-input-${field.name}`}
          />
        ) : (
          <Input
            id={inputId}
            name={field.name}
            type="text"
            defaultValue={field.translation ?? ""}
            data-testid={`translation-input-${field.name}`}
          />
        )}
      </div>
    </div>
  );
}
