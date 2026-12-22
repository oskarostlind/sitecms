/**
 * Ren validering för samlingar (docs/RELEASE-1.0.md Fas 2):
 *
 *   validateCollectionDeclarations()  `collections` i schema-sync-deklarationen
 *   validateEntryData()               en posts värden per fälttyp
 *
 * Inga beroenden: används av lib/schema-validate.ts, server actions och
 * scripts/collections-test.ts. Postfelen följer panelens språk (`t`); deklarationsfelen (API/CLI) är alltid på svenska.
 */
import {
  COLLECTION_FIELD_KEY_PATTERN,
  COLLECTION_FIELD_TYPES,
  COLLECTION_KEY_PATTERN,
  COLLECTION_LIMITS,
  type CollectionField,
  type CollectionFieldType,
  type EntryData,
  type EntryValue,
  type SchemaCollection,
  type SelectOption,
} from "./types";
import { translator, type T } from "../ui-lang";

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function describe(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value.length > 40 ? `${value.slice(0, 40)}…` : value);
  if (value === null) return "null";
  if (Array.isArray(value)) return "en lista";
  return typeof value === "object" ? "ett objekt" : String(value);
}

// ---------------------------------------------------------------------------
// Deklarationer
// ---------------------------------------------------------------------------

export type ValidateCollectionsResult = { collections: SchemaCollection[]; issues: string[] };

/**
 * Validerar och normaliserar `collections` ur en schema-deklaration.
 * Returnerar alltid en lista (tom vid fel) plus eventuella fel — anroparen
 * avgör om felen stoppar synken (det gör de i lib/schema-validate.ts).
 *
 * Normalisering: strängar trimmas, tomma valfria strängar → null,
 * `singular` saknas → `label`, `titleField` saknas → första textfältet,
 * `slug`/`sortable`/`required` saknas → false, `type` saknas → "text",
 * select-alternativ som strängar → `{ value, label: value }`.
 */
export function validateCollectionDeclarations(input: unknown, path = "collections"): ValidateCollectionsResult {
  const issues: string[] = [];
  const collections: SchemaCollection[] = [];

  function optionalString(value: unknown, at: string, max: number): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value !== "string") {
      issues.push(`${at}: måste vara en textsträng (fick ${describe(value)}).`); // ui-lang-ok: API/CLI
      return null;
    }
    const trimmed = value.trim();
    if (trimmed.length > max) issues.push(`${at}: får vara högst ${max} tecken (är ${trimmed.length}).`); // ui-lang-ok: API/CLI
    return trimmed === "" ? null : trimmed;
  }

  function requiredString(value: unknown, at: string, max: number): string {
    if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
      issues.push(`${at}: saknas.`);
      return "";
    }
    return optionalString(value, at, max) ?? "";
  }

  function optionalBoolean(value: unknown, at: string): boolean {
    if (value === undefined || value === null) return false;
    if (typeof value === "boolean") return value;
    issues.push(`${at}: måste vara true eller false (fick ${describe(value)}).`); // ui-lang-ok: API/CLI
    return false;
  }

  function optionalNumber(value: unknown, at: string): number | null {
    if (value === undefined || value === null) return null;
    if (typeof value === "number" && Number.isFinite(value)) return value;
    issues.push(`${at}: måste vara ett tal (fick ${describe(value)}).`); // ui-lang-ok: API/CLI
    return null;
  }

  if (!Array.isArray(input)) {
    issues.push(`${path}: måste vara en lista (fick ${describe(input)}).`); // ui-lang-ok: API/CLI
    return { collections, issues };
  }
  if (input.length > COLLECTION_LIMITS.collections) {
    issues.push(`${path}: högst ${COLLECTION_LIMITS.collections} samlingar per sajt (fick ${input.length}).`); // ui-lang-ok: API/CLI
    return { collections, issues };
  }

  const seenKeys = new Map<string, number>();

  input.forEach((raw, index) => {
    const at = `${path}[${index}]`;
    if (!isPlainObject(raw)) {
      issues.push(`${at}: måste vara ett objekt med key, label och fields.`); // ui-lang-ok: API/CLI
      return;
    }

    const key = requiredString(raw.key, `${at}.key`, COLLECTION_LIMITS.keyLength);
    if (key) {
      if (!COLLECTION_KEY_PATTERN.test(key)) {
        issues.push(
          `${at}.key: ${describe(key)} är ogiltig – använd små bokstäver a–z, siffror, bindestreck eller understreck (t.ex. "medarbetare").`, // ui-lang-ok: API/CLI
        );
      } else if (seenKeys.has(key)) {
        issues.push(`${at}.key: ${describe(key)} finns redan i ${path}[${seenKeys.get(key)}].`);
      } else {
        seenKeys.set(key, index);
      }
    }

    const label = requiredString(raw.label, `${at}.label`, COLLECTION_LIMITS.labelLength);
    const singular = optionalString(raw.singular, `${at}.singular`, COLLECTION_LIMITS.labelLength) ?? label;
    const description = optionalString(raw.description, `${at}.description`, COLLECTION_LIMITS.descriptionLength);
    const slug = optionalBoolean(raw.slug, `${at}.slug`);
    const sortable = optionalBoolean(raw.sortable, `${at}.sortable`);

    const fields: CollectionField[] = [];
    if (!Array.isArray(raw.fields)) {
      issues.push(
        raw.fields === undefined
          ? `${at}.fields: saknas – ange en lista med fält.` // ui-lang-ok: API/CLI
          : `${at}.fields: måste vara en lista (fick ${describe(raw.fields)}).`, // ui-lang-ok: API/CLI
      );
    } else if (raw.fields.length === 0) {
      issues.push(`${at}.fields: listan är tom – deklarera minst ett fält.`); // ui-lang-ok: API/CLI
    } else if (raw.fields.length > COLLECTION_LIMITS.fields) {
      issues.push(`${at}.fields: högst ${COLLECTION_LIMITS.fields} fält per samling (fick ${raw.fields.length}).`); // ui-lang-ok: API/CLI
    } else {
      const seenFieldKeys = new Map<string, number>();
      raw.fields.forEach((rawField, fieldIndex) => {
        const fieldAt = `${at}.fields[${fieldIndex}]`;
        if (!isPlainObject(rawField)) {
          issues.push(`${fieldAt}: måste vara ett objekt med key och type.`); // ui-lang-ok: API/CLI
          return;
        }
        const fieldKey = requiredString(rawField.key, `${fieldAt}.key`, COLLECTION_LIMITS.keyLength);
        if (fieldKey) {
          if (!COLLECTION_FIELD_KEY_PATTERN.test(fieldKey)) {
            issues.push(
              `${fieldAt}.key: ${describe(fieldKey)} är ogiltig – börja med en bokstav och använd bokstäver a–z, siffror, bindestreck eller understreck.`, // ui-lang-ok: API/CLI
            );
          } else if (seenFieldKeys.has(fieldKey)) {
            issues.push(`${fieldAt}.key: ${describe(fieldKey)} finns redan i ${at}.fields[${seenFieldKeys.get(fieldKey)}].`);
          } else {
            seenFieldKeys.set(fieldKey, fieldIndex);
          }
        }

        let type: CollectionFieldType = "text";
        if (rawField.type !== undefined) {
          if (typeof rawField.type === "string" && (COLLECTION_FIELD_TYPES as readonly string[]).includes(rawField.type)) {
            type = rawField.type as CollectionFieldType;
          } else {
            issues.push(`${fieldAt}.type: ${describe(rawField.type)} stöds inte – använd ${COLLECTION_FIELD_TYPES.join(", ")}.`); // ui-lang-ok: API/CLI
          }
        }

        const field: CollectionField = {
          key: fieldKey,
          type,
          label: optionalString(rawField.label, `${fieldAt}.label`, COLLECTION_LIMITS.labelLength),
          help: optionalString(rawField.help, `${fieldAt}.help`, COLLECTION_LIMITS.helpLength),
          required: optionalBoolean(rawField.required, `${fieldAt}.required`),
        };

        if (type === "select") {
          const options: SelectOption[] = [];
          if (!Array.isArray(rawField.options) || rawField.options.length === 0) {
            issues.push(`${fieldAt}.options: ett val-fält behöver en lista med minst ett alternativ.`); // ui-lang-ok: API/CLI
          } else if (rawField.options.length > COLLECTION_LIMITS.selectOptions) {
            issues.push(`${fieldAt}.options: högst ${COLLECTION_LIMITS.selectOptions} alternativ (fick ${rawField.options.length}).`); // ui-lang-ok: API/CLI
          } else {
            const seenValues = new Set<string>();
            rawField.options.forEach((rawOption, optionIndex) => {
              const optionAt = `${fieldAt}.options[${optionIndex}]`;
              let value: string | null = null;
              let optionLabel: string | null = null;
              if (typeof rawOption === "string") {
                value = optionalString(rawOption, optionAt, COLLECTION_LIMITS.optionLength);
                optionLabel = value;
              } else if (isPlainObject(rawOption)) {
                value = optionalString(rawOption.value, `${optionAt}.value`, COLLECTION_LIMITS.optionLength);
                optionLabel =
                  optionalString(rawOption.label, `${optionAt}.label`, COLLECTION_LIMITS.optionLength) ?? value;
              } else {
                issues.push(`${optionAt}: måste vara en textsträng eller { value, label }.`); // ui-lang-ok: API/CLI
                return;
              }
              if (!value) {
                issues.push(`${optionAt}: värdet saknas.`); // ui-lang-ok: API/CLI
                return;
              }
              if (seenValues.has(value)) {
                issues.push(`${optionAt}: ${describe(value)} finns redan bland alternativen.`);
                return;
              }
              seenValues.add(value);
              options.push({ value, label: optionLabel ?? value });
            });
          }
          field.options = options;
        } else if (rawField.options !== undefined) {
          issues.push(`${fieldAt}.options: gäller bara fält av typen select.`); // ui-lang-ok: API/CLI
        }

        if (type === "number") {
          const min = optionalNumber(rawField.min, `${fieldAt}.min`);
          const max = optionalNumber(rawField.max, `${fieldAt}.max`);
          if (min !== null && max !== null && min > max) issues.push(`${fieldAt}: min (${min}) är större än max (${max}).`); // ui-lang-ok: API/CLI
          field.min = min;
          field.max = max;
          field.integer = optionalBoolean(rawField.integer, `${fieldAt}.integer`);
        }

        if (type === "text") {
          const maxLength = optionalNumber(rawField.maxLength, `${fieldAt}.maxLength`);
          if (maxLength !== null && (!Number.isInteger(maxLength) || maxLength < 1 || maxLength > COLLECTION_LIMITS.textLength)) {
            issues.push(`${fieldAt}.maxLength: måste vara ett heltal mellan 1 och ${COLLECTION_LIMITS.textLength}.`); // ui-lang-ok: API/CLI
          }
          field.maxLength = maxLength;
          field.multiline = optionalBoolean(rawField.multiline, `${fieldAt}.multiline`);
        }

        fields.push(field);
      });
    }

    // Titelfältet: angivet → måste vara ett textfält; annars första textfältet.
    let titleField = optionalString(raw.titleField, `${at}.titleField`, COLLECTION_LIMITS.keyLength) ?? "";
    if (titleField) {
      const match = fields.find((f) => f.key === titleField);
      if (fields.length > 0 && !match) {
        issues.push(`${at}.titleField: ${describe(titleField)} finns inte bland samlingens fält.`); // ui-lang-ok: API/CLI
      } else if (match && match.type !== "text") {
        issues.push(`${at}.titleField: ${describe(titleField)} måste vara ett fält av typen text (är ${match.type}).`); // ui-lang-ok: API/CLI
      }
    } else if (fields.length > 0) {
      const firstText = fields.find((f) => f.type === "text");
      if (firstText) {
        titleField = firstText.key;
      } else {
        issues.push(`${at}: samlingen behöver minst ett fält av typen text som titel (ange titleField).`); // ui-lang-ok: API/CLI
      }
    }

    collections.push({ key, label, singular, description, titleField, slug, sortable, fields });
  });

  return { collections, issues };
}

// ---------------------------------------------------------------------------
// Postdata
// ---------------------------------------------------------------------------

export type ValidateEntryResult =
  | { ok: true; data: EntryData }
  | { ok: false; fieldErrors: Record<string, string> };

/** Fält som syns i panelen och API:t (inte dolda/orphan). */
export function visibleFields(fields: CollectionField[]): CollectionField[] {
  return fields.filter((field) => !field.hidden);
}

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-02-30" → false. */
export function isValidIsoDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, y, m, d] = match.map(Number) as unknown as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Länk: http(s)://…, mailto:, tel: eller en sökväg på sajten ("/kontakt"). */
export function isAllowedUrl(value: string): boolean {
  if (/\s/.test(value)) return false;
  if (value.startsWith("/") && !value.startsWith("//")) return true;
  if (/^(mailto|tel):.+/i.test(value)) return true;
  try {
    const url = new URL(value);
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** Bild-URL: http(s) eller en sökväg på sajten. */
function isAllowedImageUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//")) return !/\s/.test(value);
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function formatNumber(value: number, t: T): string {
  return t.lang === "en" ? String(value) : String(value).replace(".", ",");
}

/**
 * Validerar och normaliserar en posts värden mot samlingens (synliga) fält.
 * Ren funktion. Okända nycklar i `input` ignoreras. Tomma värden lagras som
 * null (boolean som false). Strängar från formulär godtas för number
 * ("12,5"), boolean ("on"/"true") och bild ({ value, alt }).
 */
export function validateEntryData(
  fields: CollectionField[],
  input: Record<string, unknown>,
  t: T = translator("sv"),
): ValidateEntryResult {
  const data: EntryData = {};
  const fieldErrors: Record<string, string> = {};

  for (const field of visibleFields(fields)) {
    const raw = input[field.key];
    const name = field.label ?? field.key;
    const setError = (message: string) => {
      fieldErrors[field.key] = message;
    };

    switch (field.type) {
      case "text":
      case "url":
      case "date":
      case "select":
      case "richtext": {
        if (raw !== undefined && raw !== null && typeof raw !== "string") {
          setError(t(`${name} måste vara text.`, `${name} must be text.`));
          break;
        }
        let value = typeof raw === "string" ? raw : "";
        value = field.type === "richtext" ? value.replace(/\r\n?/g, "\n") : value.trim();
        if (field.type === "richtext" && value.trim() === "") value = "";
        if (value === "") {
          if (field.required) setError(t(`${name} måste fyllas i.`, `${name} is required.`));
          data[field.key] = null;
          break;
        }
        if (field.type === "text") {
          const max = field.maxLength ?? COLLECTION_LIMITS.textLength;
          if (!field.multiline) value = value.replace(/\s*\r?\n\s*/g, " ");
          if (value.length > max) {
            setError(t(`${name} får vara högst ${max} tecken (är ${value.length}).`, `${name} can be at most ${max} characters (it is ${value.length}).`));
            break;
          }
        } else if (field.type === "richtext") {
          if (value.length > COLLECTION_LIMITS.richtextLength) {
            setError(
              t(`${name} är för lång (högst ${COLLECTION_LIMITS.richtextLength} tecken).`, `${name} is too long (at most ${COLLECTION_LIMITS.richtextLength} characters).`),
            );
            break;
          }
        } else if (field.type === "url") {
          if (value.length > COLLECTION_LIMITS.urlLength) {
            setError(t(`${name} får vara högst ${COLLECTION_LIMITS.urlLength} tecken.`, `${name} can be at most ${COLLECTION_LIMITS.urlLength} characters.`));
            break;
          }
          if (!isAllowedUrl(value)) {
            setError(
              t(
                `${name}: ange en hel adress som börjar med https://, en sökväg som /kontakt, mailto: eller tel:.`,
                `${name}: enter a full address starting with https://, a path such as /contact, mailto: or tel:.`,
              ),
            );
            break;
          }
        } else if (field.type === "date") {
          if (!isValidIsoDate(value)) {
            setError(t(`${name}: ange ett giltigt datum (ÅÅÅÅ-MM-DD).`, `${name}: enter a valid date (YYYY-MM-DD).`));
            break;
          }
        } else if (field.type === "select") {
          if (!(field.options ?? []).some((option) => option.value === value)) {
            setError(t(`${name}: välj ett av alternativen.`, `${name}: choose one of the options.`));
            break;
          }
        }
        data[field.key] = value;
        break;
      }

      case "number": {
        let value: number | null = null;
        if (typeof raw === "number") {
          value = raw;
        } else if (typeof raw === "string" && raw.trim() !== "") {
          const normalized = raw.trim().replace(/\s/g, "").replace(",", ".");
          value = /^[-+]?(\d+\.?\d*|\.\d+)$/.test(normalized) ? Number(normalized) : Number.NaN;
        } else if (raw !== undefined && raw !== null && raw !== "") {
          setError(t(`${name} måste vara ett tal.`, `${name} must be a number.`));
          break;
        }
        if (value === null) {
          if (field.required) setError(t(`${name} måste fyllas i.`, `${name} is required.`));
          data[field.key] = null;
          break;
        }
        if (!Number.isFinite(value)) {
          setError(t(`${name} måste vara ett tal.`, `${name} must be a number.`));
          break;
        }
        if (field.integer && !Number.isInteger(value)) {
          setError(t(`${name} måste vara ett heltal.`, `${name} must be a whole number.`));
          break;
        }
        if (field.min !== null && field.min !== undefined && value < field.min) {
          setError(t(`${name} får inte vara mindre än ${formatNumber(field.min, t)}.`, `${name} can’t be less than ${formatNumber(field.min, t)}.`));
          break;
        }
        if (field.max !== null && field.max !== undefined && value > field.max) {
          setError(t(`${name} får inte vara större än ${formatNumber(field.max, t)}.`, `${name} can’t be greater than ${formatNumber(field.max, t)}.`));
          break;
        }
        data[field.key] = value;
        break;
      }

      case "boolean": {
        // required på ja/nej betyder inget (nej är ett giltigt svar).
        data[field.key] = raw === true || raw === "on" || raw === "true" || raw === 1 || raw === "1";
        break;
      }

      case "image": {
        let url = "";
        let alt = "";
        if (typeof raw === "string") {
          url = raw;
        } else if (isPlainObject(raw)) {
          url = typeof raw.value === "string" ? raw.value : typeof raw.url === "string" ? raw.url : "";
          alt = typeof raw.alt === "string" ? raw.alt : "";
        } else if (raw !== undefined && raw !== null) {
          setError(t(`${name}: ogiltig bild.`, `${name}: invalid image.`));
          break;
        }
        url = url.trim();
        alt = alt.trim();
        if (url === "") {
          if (field.required) setError(t(`${name}: välj en bild.`, `${name}: choose an image.`));
          data[field.key] = null;
          break;
        }
        if (url.length > COLLECTION_LIMITS.urlLength || !isAllowedImageUrl(url)) {
          setError(t(`${name}: ogiltig bildadress.`, `${name}: invalid image address.`));
          break;
        }
        if (alt.length > COLLECTION_LIMITS.altLength) {
          setError(
            t(
              `${name}: bildbeskrivningen får vara högst ${COLLECTION_LIMITS.altLength} tecken.`,
              `${name}: the image description can be at most ${COLLECTION_LIMITS.altLength} characters.`,
            ),
          );
          break;
        }
        data[field.key] = { value: url, alt: alt === "" ? null : alt };
        break;
      }
    }
  }

  return Object.keys(fieldErrors).length > 0 ? { ok: false, fieldErrors } : { ok: true, data };
}

/**
 * Nya värden för synliga fält ovanpå tidigare data: dolda (orphan) fält som
 * kundsajten tagit bort ur sin config behålls, så att datat finns kvar om
 * fältet kommer tillbaka.
 */
export function mergeEntryData(fields: CollectionField[], previous: EntryData | null | undefined, next: EntryData): EntryData {
  const visible = new Set(visibleFields(fields).map((field) => field.key));
  const merged: EntryData = {};
  for (const [key, value] of Object.entries(previous ?? {})) {
    if (!visible.has(key)) merged[key] = value;
  }
  return { ...merged, ...next };
}

/** Postens titel (värdet i titelfältet) eller "" om det saknas. */
export function entryTitle(titleField: string, data: EntryData | null | undefined): string {
  const value = data?.[titleField];
  return typeof value === "string" ? value : typeof value === "number" ? String(value) : "";
}

/**
 * Är ett lagrat värde giltigt för fälttypen? Används när fälttypen ändrats
 * i configen efter att data sparats — ogiltiga värden visas som tomma.
 */
export function storedValueMatchesType(type: CollectionFieldType, value: EntryValue | undefined): boolean {
  if (value === null || value === undefined) return true;
  switch (type) {
    case "number":
      return typeof value === "number" && Number.isFinite(value);
    case "boolean":
      return typeof value === "boolean";
    case "image":
      return isPlainObject(value) && typeof (value as { value?: unknown }).value === "string";
    case "date":
      return typeof value === "string" && isValidIsoDate(value);
    default:
      return typeof value === "string";
  }
}
