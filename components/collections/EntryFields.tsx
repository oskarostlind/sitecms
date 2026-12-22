"use client";

import ImageField from "@/components/admin/ImageField";
import RichTextEditor from "@/components/admin/RichTextEditor";
import { Field, Input, Select, Switch, Textarea, fieldIds, useT } from "@/components/ui";
import type { EditorValue } from "@/lib/collections/serialize";
import type { CollectionField } from "@/lib/collections/types";

/**
 * Ett fält i postformuläret, per fälttyp. Text, formaterad text och bild
 * återanvänder samma komponenter som sidblocken (RichTextEditor, ImageField);
 * nummer, ja/nej, datum, val och länk är enkla standardfält ur components/ui.
 *
 * Varje fält har id `entry-field-<key>` och `data-field-key`, så att e2e kan
 * hitta det utan att bero på etiketten.
 */
export type EntryFieldInputProps = {
  siteId: string;
  field: CollectionField;
  value: EditorValue;
  error?: string;
  onChange: (next: EditorValue) => void;
};

export function fieldDomId(key: string) {
  return `entry-field-${key}`;
}

export function EntryFieldInput({ siteId, field, value, error, onChange }: EntryFieldInputProps) {
  const t = useT();
  const id = fieldDomId(field.key);
  const label = field.label ?? field.key;
  const { hintId, errorId } = fieldIds(id);
  const describedBy = [field.help ? hintId : null, error ? errorId : null].filter(Boolean).join(" ") || undefined;
  const text = typeof value === "string" ? value : "";

  // Ja/nej: reglage med etiketten bredvid i stället för ovanför.
  if (field.type === "boolean") {
    return (
      <div className="space-y-1.5" data-field-key={field.key}>
        <div className="flex items-center justify-between gap-4">
          <label htmlFor={id} className="text-sm font-medium text-neutral-800">
            {label}
          </label>
          <Switch
            id={id}
            checked={value === true}
            onCheckedChange={(checked) => onChange(checked)}
            aria-describedby={describedBy}
          />
        </div>
        {field.help ? (
          <p id={hintId} className="text-xs text-neutral-500">
            {field.help}
          </p>
        ) : null}
        {error ? (
          <p id={errorId} className="text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  // Formaterad text och bild har ingen enskild <input> att koppla etiketten till.
  if (field.type === "richtext" || field.type === "image") {
    const image = typeof value === "object" && value !== null ? value : { value: "", alt: "" };
    return (
      <div className="space-y-1.5" data-field-key={field.key} id={id} role="group" aria-labelledby={`${id}-label`}>
        <span id={`${id}-label`} className="block text-sm font-medium text-neutral-800">
          {label}
          {field.required ? (
            <span className="ml-0.5 text-red-600" aria-hidden>
              *
            </span>
          ) : null}
        </span>
        {field.type === "richtext" ? (
          <RichTextEditor value={text} onChange={(markdown) => onChange(markdown)} ariaLabel={label} minHeight={180} />
        ) : (
          <ImageField siteId={siteId} value={image.value} alt={image.alt} onChange={(next) => onChange(next)} />
        )}
        {field.help ? (
          <p id={hintId} className="text-xs text-neutral-500">
            {field.help}
          </p>
        ) : null}
        {error ? (
          <p id={errorId} role="alert" className="text-xs font-medium text-red-700">
            {error}
          </p>
        ) : null}
      </div>
    );
  }

  const common = {
    id,
    invalid: Boolean(error),
    "aria-describedby": describedBy,
    "aria-required": field.required || undefined,
  } as const;

  let control: React.ReactNode;
  switch (field.type) {
    case "number":
      control = (
        <Input
          {...common}
          type="text"
          inputMode={field.integer ? "numeric" : "decimal"}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder={
            field.min !== null && field.min !== undefined && field.max !== null && field.max !== undefined
              ? `${field.min}–${field.max}`
              : undefined
          }
          className="max-w-48 tabular-nums"
        />
      );
      break;
    case "date":
      control = (
        <Input {...common} type="date" value={text} onChange={(event) => onChange(event.target.value)} className="max-w-56" />
      );
      break;
    case "select":
      control = (
        <Select {...common} value={text} onChange={(event) => onChange(event.target.value)} wrapperClassName="max-w-md">
          <option value="">{field.required ? t("Välj…", "Choose…") : t("— Inget valt —", "— Nothing selected —")}</option>
          {(field.options ?? []).map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </Select>
      );
      break;
    case "url":
      control = (
        <Input
          {...common}
          type="text"
          inputMode="url"
          autoComplete="off"
          spellCheck={false}
          value={text}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://" // ui-lang-ok: lika på båda språken
          className="font-mono"
        />
      );
      break;
    default:
      control = field.multiline ? (
        <Textarea
          {...common}
          rows={4}
          value={text}
          maxLength={field.maxLength ?? undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <Input
          {...common}
          type="text"
          value={text}
          maxLength={field.maxLength ?? undefined}
          onChange={(event) => onChange(event.target.value)}
        />
      );
  }

  return (
    <div data-field-key={field.key}>
      <Field
        htmlFor={id}
        label={label}
        hint={field.help ?? undefined}
        error={error}
        required={field.required}
        count={field.type === "text" && field.maxLength ? `${text.length}/${field.maxLength}` : undefined}
        countOver={field.type === "text" && field.maxLength ? text.length > field.maxLength : undefined}
      >
        {control}
      </Field>
    </div>
  );
}
