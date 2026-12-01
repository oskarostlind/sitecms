/**
 * Dataformat för `content_translations.data` (docs/RELEASE-1.0.md Fas 3).
 *
 * KONTRAKT MOT FAS 1: samma form ska användas i `content_drafts.data` och
 * `content_revisions.data` för samma `entity_type`, så att ett utkast eller
 * en revision på språket X kan publiceras som en översättning utan
 * omvandling (och tvärtom: en revision av en översättning ÄR en sådan här
 * data). För standardspråket gäller samma form, men värdena kommer från
 * live-tabellerna. Ren modul — inga DB-importer.
 *
 * Enheter och entity_id (text i databasen):
 *
 *   page      entity_id = pages.id (uuid som text). Alla block på sidan:
 *             { blocks: { [blockKey]: { value?: string|null, alt?: string|null } } }
 *             Översättbart: text/richtext → `value` (richtext = markdown),
 *             image → `alt`. Bild-URL:en (image.value) delas mellan språken
 *             och ska INTE sparas i en översättning (sanitize tar bort den).
 *             I Fas 1:s utkast/revisioner för standardspråket finns även
 *             image.value (det är där bilden byts) — samma form, fler fält.
 *
 *   post      entity_id = posts.id.
 *             { title?, excerpt?, body?, coverImageAlt? } (string|null; body = markdown)
 *             Slug, omslagsbild, published/publishedAt delas (inte i översättningen).
 *
 *   services  entity_id = sajtens id (hela listan är EN enhet).
 *             { items: [{ id, title?, description?, price? }] }  (id = services.id)
 *             Ordning och synlighet delas; items utan id ignoreras.
 *
 *   seo       entity_id = seo_meta.page_slug.
 *             { title?, description? }  (ogImage delas)
 *
 *   entry     entity_id = entries.id.
 *             { data: { [fieldKey]: string|null } }  — bara text- och
 *             richtext-fält. Select-fält delas (värdet) och deras etiketter
 *             översätts inte i release 1.0; bild, nummer, datum, ja/nej, länk,
 *             slug och ordning delas också.
 *
 * Saknat fält, null eller tom/blank sträng = "inte översatt" → API:t faller
 * tillbaka på standardspråket för just det fältet (lib/i18n/merge.ts).
 */

export const TRANSLATABLE_ENTITY_TYPES = ["page", "post", "services", "seo", "entry"] as const;
export type TranslatableEntityType = (typeof TRANSLATABLE_ENTITY_TYPES)[number];

export function isTranslatableEntityType(value: unknown): value is TranslatableEntityType {
  return typeof value === "string" && (TRANSLATABLE_ENTITY_TYPES as readonly string[]).includes(value);
}

export type TranslatedText = string | null;

export type PageBlockTranslation = { value?: TranslatedText; alt?: TranslatedText };
export type PageTranslation = { blocks: Record<string, PageBlockTranslation> };

export type PostTranslation = {
  title?: TranslatedText;
  excerpt?: TranslatedText;
  body?: TranslatedText;
  coverImageAlt?: TranslatedText;
};

export type ServiceItemTranslation = {
  id: string;
  title?: TranslatedText;
  description?: TranslatedText;
  price?: TranslatedText;
};
export type ServicesTranslation = { items: ServiceItemTranslation[] };

export type SeoTranslation = { title?: TranslatedText; description?: TranslatedText };

export type EntryTranslation = { data: Record<string, TranslatedText> };

export type TranslationData = {
  page: PageTranslation;
  post: PostTranslation;
  services: ServicesTranslation;
  seo: SeoTranslation;
  entry: EntryTranslation;
};

export type AnyTranslationData = TranslationData[TranslatableEntityType];

export const POST_TRANSLATABLE_FIELDS = ["title", "excerpt", "body", "coverImageAlt"] as const;
export const SERVICE_TRANSLATABLE_FIELDS = ["title", "description", "price"] as const;
export const SEO_TRANSLATABLE_FIELDS = ["title", "description"] as const;

/** entity_id för tjänstelistan: sajtens id (en enhet per sajt). */
export function servicesEntityId(siteId: string): string {
  return siteId;
}

// ---------------------------------------------------------------------------
// Sanering av okänd JSON (formulär, API, gamla rader)
// ---------------------------------------------------------------------------

/** Högsta längd per fält (tecken). Ett långt inlägg är några tiotusen tecken. */
export const MAX_FIELD_LENGTH = 200_000;
/** Högst så många block/tjänster/fält i en översättning. */
export const MAX_ITEMS = 1_000;

const KEY_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,199}$/;

export class TranslationDataError extends Error {}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** string → string (kapad kontroll), allt annat → null. */
function text(value: unknown): TranslatedText {
  if (typeof value !== "string") return null;
  if (value.length > MAX_FIELD_LENGTH) throw new TranslationDataError("Texten är för lång.");
  return value;
}

/** Plockar ut de angivna fälten som string|null; okända nycklar släpps. */
function pick<K extends string>(raw: Record<string, unknown>, fields: readonly K[]): Partial<Record<K, TranslatedText>> {
  const out: Partial<Record<K, TranslatedText>> = {};
  for (const field of fields) {
    if (field in raw) out[field] = text(raw[field]);
  }
  return out;
}

/**
 * Gör okänd JSON till giltig översättningsdata för enhetstypen: okända
 * nycklar tas bort, icke-strängar blir null, image-URL:er tas bort (delas).
 * Kastar TranslationDataError vid orimlig storlek. `blockTypes` (page) anger
 * blockens typ per nyckel; utan den behålls både value och alt.
 */
export function sanitizeTranslationData<T extends TranslatableEntityType>(
  entityType: T,
  raw: unknown,
  options: { blockTypes?: Record<string, string> } = {},
): TranslationData[T] {
  const input = isRecord(raw) ? raw : {};
  switch (entityType) {
    case "page": {
      const blocksIn = isRecord(input.blocks) ? input.blocks : {};
      const keys = Object.keys(blocksIn);
      if (keys.length > MAX_ITEMS) throw new TranslationDataError("För många fält.");
      const blocks: Record<string, PageBlockTranslation> = {};
      for (const key of keys) {
        const entry = blocksIn[key];
        if (!KEY_PATTERN.test(key) || !isRecord(entry)) continue;
        const type = options.blockTypes?.[key];
        if (options.blockTypes && !type) continue; // blocket finns inte (längre) på sidan
        const picked = pick(entry, type === "image" ? (["alt"] as const) : type ? (["value"] as const) : (["value", "alt"] as const));
        blocks[key] = picked;
      }
      return { blocks } as TranslationData[T];
    }
    case "post":
      return pick(input, POST_TRANSLATABLE_FIELDS) as TranslationData[T];
    case "seo":
      return pick(input, SEO_TRANSLATABLE_FIELDS) as TranslationData[T];
    case "services": {
      const itemsIn = Array.isArray(input.items) ? input.items : [];
      if (itemsIn.length > MAX_ITEMS) throw new TranslationDataError("För många tjänster.");
      const items: ServiceItemTranslation[] = [];
      const seen = new Set<string>();
      for (const item of itemsIn) {
        if (!isRecord(item) || typeof item.id !== "string" || !item.id || item.id.length > 100 || seen.has(item.id)) continue;
        seen.add(item.id);
        items.push({ id: item.id, ...pick(item, SERVICE_TRANSLATABLE_FIELDS) });
      }
      return { items } as TranslationData[T];
    }
    case "entry": {
      const dataIn = isRecord(input.data) ? input.data : {};
      const keys = Object.keys(dataIn);
      if (keys.length > MAX_ITEMS) throw new TranslationDataError("För många fält.");
      const data: Record<string, TranslatedText> = {};
      for (const key of keys) {
        if (KEY_PATTERN.test(key)) data[key] = text(dataIn[key]);
      }
      return { data } as TranslationData[T];
    }
    default:
      throw new TranslationDataError("Okänd enhetstyp.");
  }
}
