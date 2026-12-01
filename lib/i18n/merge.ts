/**
 * Sammanslagning översättning ⊕ standardspråk med fältvis fallback
 * (docs/RELEASE-1.0.md Fas 3). Ren modul — inga DB-importer.
 *
 * Regel per översättbart fält:
 *   - översättningen har en icke-blank sträng → den används (fallback: false)
 *   - annars används standardspråkets värde; fältet är `fallback: true` om
 *     standardspråket HAR ett värde (något lånades). Är båda tomma finns
 *     inget att låna och fältet räknas inte som fallback.
 * Fält som inte är översättbara (bild-URL, slug, ordning …) kopieras orörda.
 */
import {
  POST_TRANSLATABLE_FIELDS,
  SEO_TRANSLATABLE_FIELDS,
  SERVICE_TRANSLATABLE_FIELDS,
  type PageTranslation,
  type PostTranslation,
  type SeoTranslation,
  type ServicesTranslation,
  type TranslatedText,
} from "./shapes";

/** Är värdet en riktig översättning (icke-blank sträng)? */
export function isTranslated(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "";
}

/** Har standardspråket ett värde att låna ut? */
export function hasSourceValue(value: unknown): boolean {
  return typeof value === "string" && value.trim() !== "";
}

export type MergedFields<T, K extends keyof T> = {
  /** Bas-objektet med de översättbara fälten ersatta där översättning finns. */
  values: T;
  /** Per översättbart fält: true när värdet är lånat från standardspråket. */
  fallback: Record<K, boolean>;
  /** De fält som är lånade, i fältordning. */
  fallbackFields: K[];
};

/**
 * Slår ihop `base` (standardspråket) med `translation` för `fields`.
 * Övriga nycklar i base följer med oförändrade och i samma ordning.
 */
export function mergeFields<T extends Record<string, unknown>, K extends keyof T & string>(
  base: T,
  translation: Partial<Record<K, TranslatedText>> | null | undefined,
  fields: readonly K[],
): MergedFields<T, K> {
  const values = { ...base };
  const fallback = {} as Record<K, boolean>;
  const fallbackFields: K[] = [];
  for (const field of fields) {
    const translated = translation?.[field];
    if (isTranslated(translated)) {
      values[field] = translated as T[K];
      fallback[field] = false;
    } else {
      const borrowed = hasSourceValue(base[field]);
      fallback[field] = borrowed;
      if (borrowed) fallbackFields.push(field);
    }
  }
  return { values, fallback, fallbackFields };
}

// ---------------------------------------------------------------------------
// Per enhetstyp
// ---------------------------------------------------------------------------

export type MergeableBlock = { key: string; type: string; value: string | null; alt: string | null };

/** Vilket fält i ett block som översätts: text/richtext → value, image → alt. */
export function blockTranslatableField(type: string): "value" | "alt" {
  return type === "image" ? "alt" : "value";
}

/**
 * Ett block på valt språk. `fallback` gäller blockets enda översättbara fält
 * (value för text/richtext, alt för bilder — bild-URL:en delas alltid).
 */
export function mergeBlock<B extends MergeableBlock>(block: B, translation: PageTranslation | null | undefined): B & { fallback: boolean } {
  const field = blockTranslatableField(block.type);
  const entry = translation?.blocks?.[block.key];
  const merged = mergeFields(block, entry ? { [field]: entry[field] ?? null } : null, [field] as const);
  return { ...merged.values, fallback: merged.fallback[field] };
}

export type MergeablePost = {
  title: string | null;
  excerpt: string | null;
  body?: string | null;
  coverImageAlt: string | null;
};

/** Ett inlägg på valt språk. `body` slås bara ihop om basen har fältet (listan saknar body). */
export function mergePost<P extends MergeablePost>(
  post: P,
  translation: PostTranslation | null | undefined,
): MergedFields<P, (typeof POST_TRANSLATABLE_FIELDS)[number]> {
  const fields = POST_TRANSLATABLE_FIELDS.filter((field) => field in post);
  return mergeFields(post, translation, fields as (typeof POST_TRANSLATABLE_FIELDS)[number][]);
}

export type MergeableService = { id: string; title: string | null; description: string | null; price: string | null };

/** En tjänst på valt språk (översättningen matchas på tjänstens id). */
export function mergeService<S extends MergeableService>(
  service: S,
  translation: ServicesTranslation | null | undefined,
): MergedFields<S, (typeof SERVICE_TRANSLATABLE_FIELDS)[number]> {
  const item = translation?.items?.find((candidate) => candidate.id === service.id);
  return mergeFields(service, item, SERVICE_TRANSLATABLE_FIELDS);
}

export type MergeableSeo = { title: string | null; description: string | null };

export function mergeSeo<S extends MergeableSeo>(
  seo: S,
  translation: SeoTranslation | null | undefined,
): MergedFields<S, (typeof SEO_TRANSLATABLE_FIELDS)[number]> {
  return mergeFields(seo, translation, SEO_TRANSLATABLE_FIELDS);
}
