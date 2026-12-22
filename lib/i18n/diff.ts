/**
 * Fältvis skillnad mellan två översättningar av samma enhet (utkast och
 * revisioner på ett icke-standardspråk, docs/RELEASE-1.0.md "Integration" C).
 * Samma `FieldChange`-form som lib/content/model.ts diffEntityData, så att
 * konfliktdialogen och historiken fungerar likadant på alla språk. Ren modul.
 *
 * Tom sträng, blank text och null räknas som "inte översatt" (samma sak).
 */
import type { FieldChange } from "../content/model";
import { translator, tx, type T as Translate, type UiText } from "../ui-lang";
import {
  POST_TRANSLATABLE_FIELDS,
  SEO_TRANSLATABLE_FIELDS,
  SERVICE_TRANSLATABLE_FIELDS,
  sanitizeTranslationData,
  TranslationDataError,
  type TranslatableEntityType,
  type TranslatedText,
  type TranslationData,
} from "./shapes";

const POST_LABELS: Record<(typeof POST_TRANSLATABLE_FIELDS)[number], UiText> = {
  title: tx("Rubrik", "Heading"),
  excerpt: tx("Utdrag", "Excerpt"),
  body: tx("Brödtext", "Body text"),
  coverImageAlt: tx("Omslagsbildens alt-text", "Cover image alt text"),
};
const SEO_LABELS: Record<(typeof SEO_TRANSLATABLE_FIELDS)[number], UiText> = {
  title: tx("Titel", "Title"),
  description: tx("Beskrivning", "Description"),
};
const SERVICE_LABELS: Record<(typeof SERVICE_TRANSLATABLE_FIELDS)[number], UiText> = {
  title: tx("Titel", "Title"),
  description: tx("Beskrivning", "Description"),
  price: tx("Pris", "Price"),
};

function norm(value: TranslatedText | undefined): string | null {
  return typeof value === "string" && value.trim() !== "" ? value : null;
}

function push(out: FieldChange[], field: string, label: string, before: TranslatedText | undefined, after: TranslatedText | undefined) {
  const b = norm(before);
  const a = norm(after);
  if (b === a) return;
  out.push({ field, label, kind: b === null ? "added" : a === null ? "removed" : "changed", before: b, after: a });
}

/** Tom översättning för enhetstypen (ingenting översatt). */
export function emptyTranslation<T extends TranslatableEntityType>(type: T): TranslationData[T] {
  switch (type) {
    case "page":
      return { blocks: {} } as TranslationData[T];
    case "services":
      return { items: [] } as unknown as TranslationData[T];
    case "entry":
      return { data: {} } as TranslationData[T];
    default:
      return {} as TranslationData[T];
  }
}

/** Lagrad data → översättning (sanerad), eller null när den inte går att tolka. */
export function parseTranslationData<T extends TranslatableEntityType>(type: T, raw: unknown): TranslationData[T] | null {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  try {
    return sanitizeTranslationData(type, raw);
  } catch (err) {
    if (err instanceof TranslationDataError) return null;
    throw err;
  }
}

/**
 * Fältvis skillnad från `before` till `after`. Fältnamn: blocknyckeln
 * (`<nyckel>.alt` för bildtext) för sidor — som diffEntityData —, egenskapen för inlägg/SEO,
 * `services.<id>.<fält>` för tjänster och `<fältnyckel>` för poster —
 * panelen byter till läsbara etiketter.
 */
export function diffTranslationData<T extends TranslatableEntityType>(
  type: T,
  before: TranslationData[T] | null,
  after: TranslationData[T] | null,
  t: Translate = translator("sv"),
): FieldChange[] {
  const out: FieldChange[] = [];
  switch (type) {
    case "page": {
      const b = (before as TranslationData["page"] | null)?.blocks ?? {};
      const a = (after as TranslationData["page"] | null)?.blocks ?? {};
      const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).sort();
      for (const key of keys) {
        push(out, key, key, b[key]?.value, a[key]?.value);
        push(out, `${key}.alt`, t(`${key} (alt-text)`, `${key} (alt text)`), b[key]?.alt, a[key]?.alt);
      }
      return out;
    }
    case "post": {
      const b = before as TranslationData["post"] | null;
      const a = after as TranslationData["post"] | null;
      for (const field of POST_TRANSLATABLE_FIELDS) push(out, field, t(POST_LABELS[field]), b?.[field], a?.[field]);
      return out;
    }
    case "seo": {
      const b = before as TranslationData["seo"] | null;
      const a = after as TranslationData["seo"] | null;
      for (const field of SEO_TRANSLATABLE_FIELDS) push(out, field, t(SEO_LABELS[field]), b?.[field], a?.[field]);
      return out;
    }
    case "services": {
      const b = (before as TranslationData["services"] | null)?.items ?? [];
      const a = (after as TranslationData["services"] | null)?.items ?? [];
      const ids = Array.from(new Set([...a.map((i) => i.id), ...b.map((i) => i.id)]));
      for (const id of ids) {
        const bi = b.find((i) => i.id === id);
        const ai = a.find((i) => i.id === id);
        for (const field of SERVICE_TRANSLATABLE_FIELDS) {
          push(out, `services.${id}.${field}`, t(`Tjänst – ${t(SERVICE_LABELS[field])}`, `Service – ${t(SERVICE_LABELS[field])}`), bi?.[field], ai?.[field]);
        }
      }
      return out;
    }
    case "entry": {
      const b = (before as TranslationData["entry"] | null)?.data ?? {};
      const a = (after as TranslationData["entry"] | null)?.data ?? {};
      for (const key of Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))) push(out, key, key, b[key], a[key]);
      return out;
    }
    default:
      return out;
  }
}
