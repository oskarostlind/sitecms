/**
 * Serialisering av poster (docs/RELEASE-1.0.md Fas 2) — rena funktioner.
 *
 * Tre former av en post:
 *
 *   EntryDocument   `{ slug, data }` — postens innehåll som ett rent
 *                   JSON-objekt. Det är DENNA form som Fas 1:s utkast och
 *                   revisioner (`entity_type = "entry"`, `content_drafts.data`
 *                   / `content_revisions.data`) ska lagra. `documentFromRow()`
 *                   gör en DB-rad till ett dokument, `columnsFromDocument()`
 *                   gör ett dokument till kolumnvärden för `entries`.
 *   EditorValues    värden till/från panelens formulär (validateEntryData tar dem).
 *   ApiEntry        svaret från …/collections/[key] och …/[slugOrId]: richtext
 *                   med `html`, bilder med `alt` — som block i content-API:t.
 */
import { markdownToHtml } from "@/lib/markdown";
import type { CollectionField, EntryData, EntryImageValue, EntryValue } from "./types";
import { entryTitle, storedValueMatchesType, visibleFields } from "./validate";

// ---------------------------------------------------------------------------
// Dokument (lagringsformen för utkast/revisioner)
// ---------------------------------------------------------------------------

export type EntryDocument = {
  /** null när samlingen saknar slug. */
  slug: string | null;
  /** Alla fältvärden, även dolda (orphan) fält. */
  data: EntryData;
};

type EntryRowLike = { slug: string | null; data: EntryData | null };

/** DB-rad → rent dokument (djupkopierat, så att det kan lagras/ändras fritt). */
export function documentFromRow(row: EntryRowLike): EntryDocument {
  return { slug: row.slug ?? null, data: cloneData(row.data ?? {}) };
}

/** Dokument → kolumnvärden för `entries` (det som skrivs vid publicering). */
export function columnsFromDocument(document: EntryDocument): { slug: string | null; data: EntryData } {
  return { slug: document.slug ?? null, data: cloneData(document.data ?? {}) };
}

function cloneData(data: EntryData): EntryData {
  return JSON.parse(JSON.stringify(data)) as EntryData;
}

/** Läser ett okänt jsonb-värde (t.ex. från content_drafts.data) som ett dokument, eller null. */
export function parseEntryDocument(value: unknown): EntryDocument | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const record = value as Record<string, unknown>;
  const slug = typeof record.slug === "string" ? record.slug : null;
  const data = record.data;
  if (typeof data !== "object" || data === null || Array.isArray(data)) return null;
  return { slug, data: cloneData(data as EntryData) };
}

// ---------------------------------------------------------------------------
// Panelens formulär
// ---------------------------------------------------------------------------

/** Formulärvärde per fälttyp: string för det mesta, boolean för ja/nej, bild som { value, alt }. */
export type EditorValue = string | boolean | { value: string; alt: string };
export type EditorValues = Record<string, EditorValue>;

/** Lagrade data → startvärden i formuläret (värden av fel typ blir tomma). */
export function editorValuesFromData(fields: CollectionField[], data: EntryData | null | undefined): EditorValues {
  const values: EditorValues = {};
  for (const field of visibleFields(fields)) {
    const stored = data?.[field.key];
    const value = storedValueMatchesType(field.type, stored) ? stored : null;
    switch (field.type) {
      case "boolean":
        values[field.key] = value === true;
        break;
      case "image": {
        const image = value as EntryImageValue | null;
        values[field.key] = { value: image?.value ?? "", alt: image?.alt ?? "" };
        break;
      }
      case "number":
        values[field.key] = typeof value === "number" ? String(value) : "";
        break;
      default:
        values[field.key] = typeof value === "string" ? value : "";
    }
  }
  return values;
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

export type ApiFieldValue =
  | string
  | number
  | boolean
  | null
  | { value: string; html: string }
  | { value: string; alt: string | null };

export type ApiEntry = {
  id: string;
  slug: string | null;
  title: string;
  sortOrder: number;
  publishedAt: string | null;
  updatedAt: string;
  data: Record<string, ApiFieldValue>;
};

export type ApiCollectionField = {
  key: string;
  type: CollectionField["type"];
  label: string | null;
  help: string | null;
  required: boolean;
  options?: { value: string; label: string }[];
};

export type ApiCollection = {
  key: string;
  label: string;
  singular: string;
  description: string | null;
  titleField: string;
  slug: boolean;
  sortable: boolean;
  fields: ApiCollectionField[];
};

type CollectionLike = {
  key: string;
  label: string;
  singular: string;
  description: string | null;
  titleField: string;
  hasSlug: boolean;
  sortable: boolean;
  fields: CollectionField[];
};

type EntryApiRowLike = EntryRowLike & {
  id: string;
  sortOrder: number;
  publishedAt: Date | string | null;
  updatedAt: Date | string;
};

function iso(value: Date | string | null): string | null {
  if (value === null) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

/** Samlingens beskrivning i API:t (dolda fält utelämnas). */
export function collectionToApi(collection: CollectionLike): ApiCollection {
  return {
    key: collection.key,
    label: collection.label,
    singular: collection.singular,
    description: collection.description,
    titleField: collection.titleField,
    slug: collection.hasSlug,
    sortable: collection.sortable,
    fields: visibleFields(collection.fields).map((field) => ({
      key: field.key,
      type: field.type,
      label: field.label,
      help: field.help,
      required: field.required,
      ...(field.type === "select" ? { options: (field.options ?? []).map((o) => ({ ...o })) } : {}),
    })),
  };
}

/** Ett lagrat värde → API-värde för fälttypen. */
export function fieldValueToApi(field: CollectionField, stored: EntryValue | undefined): ApiFieldValue {
  if (!storedValueMatchesType(field.type, stored)) return field.type === "boolean" ? false : null;
  switch (field.type) {
    case "boolean":
      return stored === true;
    case "richtext": {
      const value = typeof stored === "string" ? stored : "";
      return value.trim() === "" ? null : { value, html: markdownToHtml(value) };
    }
    case "image": {
      const image = stored as EntryImageValue | null | undefined;
      return image && image.value ? { value: image.value, alt: image.alt ?? null } : null;
    }
    case "select": {
      const value = typeof stored === "string" ? stored : null;
      return value !== null && (field.options ?? []).some((o) => o.value === value) ? value : null;
    }
    case "number":
      return typeof stored === "number" ? stored : null;
    default:
      return typeof stored === "string" && stored !== "" ? stored : null;
  }
}

/** En post i API:t. Varje synligt fält finns med (null när tomt). */
export function entryToApi(collection: CollectionLike, row: EntryApiRowLike): ApiEntry {
  const data: Record<string, ApiFieldValue> = {};
  for (const field of visibleFields(collection.fields)) {
    data[field.key] = fieldValueToApi(field, row.data?.[field.key]);
  }
  return {
    id: row.id,
    slug: collection.hasSlug ? row.slug : null,
    title: entryTitle(collection.titleField, row.data),
    sortOrder: row.sortOrder,
    publishedAt: iso(row.publishedAt),
    updatedAt: iso(row.updatedAt) ?? "",
    data,
  };
}
