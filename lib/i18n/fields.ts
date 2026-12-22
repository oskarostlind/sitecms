/**
 * Vilka fält som är översättbara per enhetstyp, i en form som översättnings-
 * vyn, "X av Y fält översatta" och formulärtolkningen delar. Ren modul.
 *
 * Översättbart (docs/RELEASE-1.0.md Fas 3): blockvärden (text/richtext) och
 * bilders alt, inläggets titel/utdrag/brödtext/omslagsbildens alt, tjänsters
 * titel/beskrivning/pris, SEO-titel/beskrivning, och i poster (Fas 2)
 * text-/richtext-fält samt select-fältets etikett. Allt annat delas.
 */
import { translator, type T } from "../ui-lang";
import { blockTranslatableField, hasSourceValue, isTranslated } from "./merge";
import type {
  EntryTranslation,
  PageTranslation,
  PostTranslation,
  SeoTranslation,
  ServicesTranslation,
  TranslatableEntityType,
  TranslatedText,
  TranslationData,
} from "./shapes";

/** Hur fältet redigeras: en rad, flera rader eller formaterad text (markdown). */
export type TranslatableFieldKind = "text" | "textarea" | "richtext";

/** Var i översättningsdatan fältet hör hemma. */
export type FieldTarget =
  | { kind: "block"; key: string; prop: "value" | "alt" }
  | { kind: "prop"; prop: string }
  | { kind: "service"; id: string; prop: "title" | "description" | "price" }
  | { kind: "entry"; key: string };

export type TranslatableField = {
  /** Unikt formulärnamn, t.ex. "block:hero.title", "title", "service:<id>:price". */
  name: string;
  label: string;
  kind: TranslatableFieldKind;
  /** Standardspråkets värde (referensen bredvid). */
  source: string | null;
  /** Nuvarande översättning, eller null. */
  translation: string | null;
  /** Rubrik för en grupp av fält (t.ex. tjänstens namn), om någon. */
  group?: string;
  target: FieldTarget;
};

function current(value: TranslatedText | undefined): string | null {
  return typeof value === "string" ? value : null;
}

// ---------------------------------------------------------------------------
// Fältlistor
// ---------------------------------------------------------------------------

export type PageFieldBlock = { key: string; type: string; value: string | null; alt: string | null; label: string };

export function pageFields(
  blocks: readonly PageFieldBlock[],
  translation?: PageTranslation | null,
  t: T = translator("sv"),
): TranslatableField[] {
  return blocks.map((block) => {
    const prop = blockTranslatableField(block.type);
    return {
      name: `block:${block.key}`,
      label: prop === "alt" ? t(`${block.label} – bildbeskrivning (alt)`, `${block.label} – image description (alt)`) : block.label,
      kind: block.type === "richtext" ? "richtext" : prop === "alt" ? "text" : (block.value ?? "").length > 80 || (block.value ?? "").includes("\n") ? "textarea" : "text",
      source: prop === "alt" ? block.alt : block.value,
      translation: current(translation?.blocks?.[block.key]?.[prop]),
      target: { kind: "block", key: block.key, prop },
    };
  });
}

export type PostFieldSource = { title: string; excerpt: string | null; body: string | null; coverImageAlt: string | null; coverImage?: string | null };

export function postFields(post: PostFieldSource, translation?: PostTranslation | null, t: T = translator("sv")): TranslatableField[] {
  const fields: TranslatableField[] = [
    { name: "title", label: t("Rubrik", "Heading"), kind: "text", source: post.title, translation: current(translation?.title), target: { kind: "prop", prop: "title" } },
    { name: "excerpt", label: t("Utdrag", "Excerpt"), kind: "textarea", source: post.excerpt, translation: current(translation?.excerpt), target: { kind: "prop", prop: "excerpt" } },
    { name: "body", label: t("Brödtext", "Body text"), kind: "richtext", source: post.body, translation: current(translation?.body), target: { kind: "prop", prop: "body" } },
  ];
  // Alt-texten är bara meningsfull när inlägget har en omslagsbild (eller redan en alt-text).
  if (post.coverImage || hasSourceValue(post.coverImageAlt) || isTranslated(translation?.coverImageAlt)) {
    fields.push({
      name: "coverImageAlt",
      label: t("Omslagsbildens beskrivning (alt)", "Cover image description (alt)"),
      kind: "text",
      source: post.coverImageAlt,
      translation: current(translation?.coverImageAlt),
      target: { kind: "prop", prop: "coverImageAlt" },
    });
  }
  return fields;
}

export type ServiceFieldSource = { id: string; title: string; description: string | null; price: string | null };

export function servicesFields(
  items: readonly ServiceFieldSource[],
  translation?: ServicesTranslation | null,
  t: T = translator("sv"),
): TranslatableField[] {
  const out: TranslatableField[] = [];
  for (const item of items) {
    const tr = translation?.items?.find((candidate) => candidate.id === item.id);
    const group = item.title || t("Namnlös tjänst", "Untitled service");
    out.push(
      { name: `service:${item.id}:title`, label: t("Titel", "Title"), kind: "text", source: item.title, translation: current(tr?.title), group, target: { kind: "service", id: item.id, prop: "title" } },
      { name: `service:${item.id}:description`, label: t("Beskrivning", "Description"), kind: "textarea", source: item.description, translation: current(tr?.description), group, target: { kind: "service", id: item.id, prop: "description" } },
      { name: `service:${item.id}:price`, label: t("Pris", "Price"), kind: "text", source: item.price, translation: current(tr?.price), group, target: { kind: "service", id: item.id, prop: "price" } },
    );
  }
  return out;
}

export function seoFields(
  seo: { title: string | null; description: string | null },
  translation?: SeoTranslation | null,
  t: T = translator("sv"),
): TranslatableField[] {
  return [
    { name: "title", label: t("Sidtitel (title)", "Page title (title)"), kind: "text", source: seo.title, translation: current(translation?.title), target: { kind: "prop", prop: "title" } },
    { name: "description", label: t("Beskrivning (meta description)", "Description (meta description)"), kind: "textarea", source: seo.description, translation: current(translation?.description), target: { kind: "prop", prop: "description" } },
  ];
}

/**
 * Fälttyper i samlingar (Fas 2) som är översättbara: text och richtext.
 * Select-fält är INTE översättbara i release 1.0 (beslut vid integrationen):
 * värdet delas mellan språken och alternativens etiketter översätts inte —
 * kundsajten översätter etiketten själv om det behövs (värdet är stabilt).
 */
export const TRANSLATABLE_ENTRY_FIELD_TYPES = ["text", "richtext"] as const;

export type EntryFieldDef = { key: string; type: string; label: string; options?: readonly { value: string; label: string }[] };

/** Poster (Fas 2): text- och richtext-fält. Övriga fält delas (se TRANSLATABLE_ENTRY_FIELD_TYPES). */
export function entryFields(
  defs: readonly EntryFieldDef[],
  data: Record<string, unknown>,
  translation?: EntryTranslation | null,
  t: T = translator("sv"),
): TranslatableField[] {
  const out: TranslatableField[] = [];
  for (const def of defs) {
    if (!(TRANSLATABLE_ENTRY_FIELD_TYPES as readonly string[]).includes(def.type)) continue;
    const raw = data[def.key];
    const source = typeof raw === "string" ? raw : null;
    out.push({
      name: `entry:${def.key}`,
      label: def.label,
      kind: def.type === "richtext" ? "richtext" : "text",
      source,
      translation: current(translation?.data?.[def.key]),
      target: { kind: "entry", key: def.key },
    });
  }
  return out;
}

// ---------------------------------------------------------------------------
// "X av Y fält översatta"
// ---------------------------------------------------------------------------

export type TranslationProgress = { translated: number; total: number };

/**
 * Räknar bara fält där standardspråket har ett värde (annars finns inget att
 * översätta). En översättning av ett fält med tom källa räknas inte.
 */
export function translationProgress(fields: readonly TranslatableField[]): TranslationProgress {
  let translated = 0;
  let total = 0;
  for (const field of fields) {
    if (!hasSourceValue(field.source)) continue;
    total += 1;
    if (isTranslated(field.translation)) translated += 1;
  }
  return { translated, total };
}

export function sumProgress(items: readonly TranslationProgress[]): TranslationProgress {
  return items.reduce((acc, p) => ({ translated: acc.translated + p.translated, total: acc.total + p.total }), { translated: 0, total: 0 });
}

/** "3 av 5 fält översatta", "Inget att översätta", "Allt översatt (5 fält)". */
export function progressText(progress: TranslationProgress, t: T = translator("sv")): string {
  if (progress.total === 0) return t("Inget att översätta", "Nothing to translate");
  if (progress.translated >= progress.total) {
    return t(`Allt översatt (${progress.total} fält)`, `All translated (${progress.total} ${progress.total === 1 ? "field" : "fields"})`);
  }
  return t(
    `${progress.translated} av ${progress.total} fält översatta`,
    `${progress.translated} of ${progress.total} ${progress.total === 1 ? "field" : "fields"} translated`,
  );
}

// ---------------------------------------------------------------------------
// Formulär → översättningsdata
// ---------------------------------------------------------------------------

/**
 * Bygger översättningsdatan för en enhet från formulärets värden. Bara fält
 * som finns i `fields` (dvs. i standardspråkets innehåll just nu) tas med —
 * okända formulärnamn ignoreras. Tom/blank text sparas som null (= inte
 * översatt, API:t faller tillbaka). Hela enhetens översättning ersätts.
 */
export function translationFromForm<T extends TranslatableEntityType>(
  entityType: T,
  fields: readonly TranslatableField[],
  read: (name: string) => string | null,
): TranslationData[T] {
  const value = (field: TranslatableField): TranslatedText => {
    const raw = read(field.name);
    return isTranslated(raw) ? raw.replace(/\r\n/g, "\n") : null;
  };
  switch (entityType) {
    case "page": {
      const blocks: PageTranslation["blocks"] = {};
      for (const field of fields) {
        if (field.target.kind !== "block") continue;
        blocks[field.target.key] = { [field.target.prop]: value(field) };
      }
      return { blocks } as TranslationData[T];
    }
    case "services": {
      const items = new Map<string, ServicesTranslation["items"][number]>();
      for (const field of fields) {
        if (field.target.kind !== "service") continue;
        const item = items.get(field.target.id) ?? { id: field.target.id };
        item[field.target.prop] = value(field);
        items.set(field.target.id, item);
      }
      return { items: [...items.values()] } as TranslationData[T];
    }
    case "entry": {
      const data: Record<string, TranslatedText> = {};
      for (const field of fields) {
        if (field.target.kind === "entry") data[field.target.key] = value(field);
      }
      return { data } as TranslationData[T];
    }
    default: {
      const out: Record<string, TranslatedText> = {};
      for (const field of fields) {
        if (field.target.kind === "prop") out[field.target.prop] = value(field);
      }
      return out as TranslationData[T];
    }
  }
}
