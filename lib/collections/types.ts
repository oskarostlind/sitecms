/**
 * Typer och gränser för egna innehållstyper (samlingar), docs/RELEASE-1.0.md Fas 2.
 *
 * Fri från beroenden (ingen databas, inga npm-paket) så att den kan
 * importeras av schema-valideringen, tester, API:t och klientkomponenter.
 */

import { tx, type UiText } from "../ui-lang";

export const COLLECTION_FIELD_TYPES = [
  "text",
  "richtext",
  "image",
  "number",
  "boolean",
  "date",
  "select",
  "url",
] as const;
export type CollectionFieldType = (typeof COLLECTION_FIELD_TYPES)[number];

/** Namn på fälttyperna (felmeddelanden, panel). */
export const COLLECTION_FIELD_TYPE_LABELS: Record<CollectionFieldType, UiText> = {
  text: tx("text", "text"),
  richtext: tx("formaterad text", "formatted text"),
  image: tx("bild", "image"),
  number: tx("nummer", "number"),
  boolean: tx("ja/nej", "yes/no"),
  date: tx("datum", "date"),
  select: tx("val", "choice"),
  url: tx("länk", "link"),
};

export const COLLECTION_LIMITS = {
  /** Samlingar per sajt. */
  collections: 20,
  /** Deklarerade fält per samling. */
  fields: 30,
  /** Poster per samling. */
  entries: 2000,
  keyLength: 64,
  labelLength: 100,
  descriptionLength: 1000,
  helpLength: 1000,
  selectOptions: 100,
  optionLength: 100,
  /** Standardgräns för text-/länkfält (kan sänkas med maxLength). */
  textLength: 2000,
  richtextLength: 100_000,
  urlLength: 2000,
  altLength: 1000,
  slugLength: 96,
  /** API: max ?limit. */
  apiLimit: 200,
  /** API: ?limit när det saknas. */
  apiDefaultLimit: 100,
} as const;

/** Samlingens nyckel: används i URL:er (…/collections/medarbetare). */
export const COLLECTION_KEY_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;
/** Fältnyckel: börjar med bokstav, sedan bokstäver/siffror/_/- (går att använda som JS-egenskap med _). */
export const COLLECTION_FIELD_KEY_PATTERN = /^[a-zA-Z][a-zA-Z0-9_-]*$/;

export type SelectOption = { value: string; label: string };

/**
 * Ett fält i en samling. Lagras i `collections.fields` (jsonb) i
 * deklarationens ordning. `hidden: true` = fältet finns inte längre i
 * kundsajtens config; datat ligger kvar i posterna men visas varken i
 * panelen eller API:t (orphan, tas bort med prune).
 */
export type CollectionField = {
  key: string;
  type: CollectionFieldType;
  label: string | null;
  help: string | null;
  required: boolean;
  /** select: tillåtna värden i ordning. */
  options?: SelectOption[];
  /** number: gränser (inklusive). */
  min?: number | null;
  max?: number | null;
  /** number: bara heltal. */
  integer?: boolean;
  /** text: max antal tecken (default COLLECTION_LIMITS.textLength). */
  maxLength?: number | null;
  /** text: flera rader i panelen. */
  multiline?: boolean;
  /** Satt av schema-sync när fältet försvunnit ur deklarationen. */
  hidden?: boolean;
};

/** En samling som den deklareras i sitecms.config (normaliserad efter validering). */
export type SchemaCollection = {
  key: string;
  label: string;
  /** Namn på en post, t.ex. "Medarbetare" / "Projekt". Default = label. */
  singular: string;
  description: string | null;
  /** Fältet (typ text) som är postens titel i panelen och API:t. */
  titleField: string;
  /** Poster har en slug (…/collections/projekt/altan-i-lulea). */
  slug: boolean;
  /** Poster sorteras manuellt i panelen. */
  sortable: boolean;
  fields: CollectionField[];
};

/** Bild i en post. */
export type EntryImageValue = { value: string; alt: string | null };

/** Ett lagrat fältvärde. null/saknas = tomt. */
export type EntryValue = string | number | boolean | EntryImageValue | null;

/** `entries.data`: fältnyckel → värde. Kan innehålla dolda (orphan) fält. */
export type EntryData = Record<string, EntryValue>;
