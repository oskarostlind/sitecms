/**
 * Utkast, publicering, versionshistorik och schemaläggning — de rena reglerna
 * (docs/RELEASE-1.0.md fas 1). Inga DB-importer: allt här kan köras i
 * klienten, i servern och i scripts/content-test.ts.
 *
 * En "enhet" är det som publiceras som en helhet:
 *   page      alla block på en sida (entity_id = pages.id)
 *   post      ett inlägg (entity_id = posts.id)
 *   services  hela tjänstelistan för sajten (entity_id = sajtens id, uuid som text)
 *   seo       SEO för en sida (entity_id = seo_meta.page_slug)
 *   entry     en post i en samling (entity_id = entries.id), data = EntryDocument
 *             `{ slug, data }` (lib/collections/serialize.ts, fas 2)
 *
 * Språk: `locale` i content_drafts/content_revisions är '' för
 * standardspråket och språkkoden för en översättning (lib/i18n/locale-key.ts).
 *
 * `data` (i content_drafts och content_revisions) har samma form för utkast
 * och revisioner. Formen är versionslös men validerad: data som inte går att
 * tolka (gammalt eller trasigt) behandlas som "saknas" — aldrig som ett fel
 * som fäller panelen.
 */

import type { EntryData } from "../collections/types";
import { diffTranslationData, parseTranslationData } from "../i18n/diff";
import { isDefaultLocale } from "../i18n/locale-key";

export const ENTITY_TYPES = ["page", "post", "services", "seo", "entry"] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

export const REVISION_KINDS = ["publish", "direct", "scheduled", "restore", "import"] as const;
export type RevisionKind = (typeof REVISION_KINDS)[number];

/**
 * Lagrad nyckel för standardspråket (''). Live-tabellerna är sanningen för
 * det (järnregel 2). Se lib/i18n/locale-key.ts.
 */
export { DEFAULT_LOCALE_KEY } from "../i18n/locale-key";

/**
 * Tjänstelistan publiceras som EN enhet per sajt: entity_id = sajtens id
 * (samma som content_translations, lib/i18n/shapes.ts). Ett kvarlämnat
 * "all" från före beslutet matchar ingen sajt och behandlas som "finns inte".
 */
export { servicesEntityId } from "../i18n/shapes";

export function isEntityType(value: unknown): value is EntityType {
  return typeof value === "string" && (ENTITY_TYPES as readonly string[]).includes(value);
}

// ---------------------------------------------------------------------------
// Dataformer
// ---------------------------------------------------------------------------

export type BlockData = { value: string | null; alt: string | null };
/** Blockvärden per blocknyckel (`hero.title`). Nyckeln är stabil över schema-sync. */
export type PageData = { blocks: Record<string, BlockData> };

export type PostData = {
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  coverImage: string | null;
  coverImageAlt: string | null;
  published: boolean;
  /** ISO 8601 eller null. */
  publishedAt: string | null;
};

export type ServiceItem = {
  id: string;
  title: string;
  description: string | null;
  price: string | null;
  visible: boolean;
};
/** Ordningen i `items` är sajtens ordning (sort_order = index). */
export type ServicesData = { items: ServiceItem[] };

export type SeoData = { title: string | null; description: string | null; ogImage: string | null };

/**
 * En post i en samling — samma form som lib/collections/serialize.ts
 * `EntryDocument`. `published`/`published_at` ingår inte: Publicera sätter dem.
 */
export type EntryDocumentData = { slug: string | null; data: EntryData };

export type EntityDataMap = { page: PageData; post: PostData; services: ServicesData; seo: SeoData; entry: EntryDocumentData };
export type EntityData = EntityDataMap[EntityType];

// ---------------------------------------------------------------------------
// Serialisering från live-rader
// ---------------------------------------------------------------------------

type DateLike = Date | string | null | undefined;

function iso(value: DateLike): string | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export function serializePage(rows: { key: string; value: string | null; alt: string | null }[]): PageData {
  const blocks: Record<string, BlockData> = {};
  for (const row of rows) blocks[row.key] = { value: row.value ?? null, alt: row.alt ?? null };
  return { blocks };
}

export function serializePost(row: {
  title: string;
  slug: string;
  excerpt: string | null;
  body: string | null;
  coverImage: string | null;
  coverImageAlt: string | null;
  published: boolean;
  publishedAt: DateLike;
}): PostData {
  return {
    title: row.title,
    slug: row.slug,
    excerpt: row.excerpt ?? null,
    body: row.body ?? null,
    coverImage: row.coverImage ?? null,
    coverImageAlt: row.coverImageAlt ?? null,
    published: Boolean(row.published),
    publishedAt: iso(row.publishedAt),
  };
}

/** Raderna ska redan vara sorterade på sort_order. */
export function serializeServices(
  rows: { id: string; title: string; description: string | null; price: string | null; visible: boolean }[],
): ServicesData {
  return {
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description ?? null,
      price: row.price ?? null,
      visible: Boolean(row.visible),
    })),
  };
}

export function serializeSeo(row: { title: string | null; description: string | null; ogImage: string | null } | null | undefined): SeoData {
  return { title: row?.title ?? null, description: row?.description ?? null, ogImage: row?.ogImage ?? null };
}

// ---------------------------------------------------------------------------
// Tolkning av lagrad data (jsonb → typ)
// ---------------------------------------------------------------------------

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
const strOrNull = (v: unknown): v is string | null => v === null || typeof v === "string";

function parsePage(raw: unknown): PageData | null {
  if (!isRecord(raw) || !isRecord(raw.blocks)) return null;
  const blocks: Record<string, BlockData> = {};
  for (const [key, entry] of Object.entries(raw.blocks)) {
    if (!isRecord(entry) || !strOrNull(entry.value ?? null) || !strOrNull(entry.alt ?? null)) return null;
    blocks[key] = { value: (entry.value as string | null) ?? null, alt: (entry.alt as string | null) ?? null };
  }
  return { blocks };
}

function parsePost(raw: unknown): PostData | null {
  if (!isRecord(raw)) return null;
  const { title, slug, excerpt, body, coverImage, coverImageAlt, published, publishedAt } = raw;
  if (typeof title !== "string" || typeof slug !== "string" || typeof published !== "boolean") return null;
  for (const v of [excerpt, body, coverImage, coverImageAlt, publishedAt]) if (!strOrNull(v ?? null)) return null;
  return {
    title,
    slug,
    excerpt: (excerpt as string | null) ?? null,
    body: (body as string | null) ?? null,
    coverImage: (coverImage as string | null) ?? null,
    coverImageAlt: (coverImageAlt as string | null) ?? null,
    published,
    publishedAt: iso(publishedAt as string | null),
  };
}

function parseServices(raw: unknown): ServicesData | null {
  if (!isRecord(raw) || !Array.isArray(raw.items)) return null;
  const items: ServiceItem[] = [];
  const seen = new Set<string>();
  for (const entry of raw.items) {
    if (!isRecord(entry)) return null;
    const { id, title, description, price, visible } = entry;
    if (typeof id !== "string" || !id || seen.has(id) || typeof title !== "string" || typeof visible !== "boolean") return null;
    if (!strOrNull(description ?? null) || !strOrNull(price ?? null)) return null;
    seen.add(id);
    items.push({ id, title, description: (description as string | null) ?? null, price: (price as string | null) ?? null, visible });
  }
  return { items };
}

function parseSeo(raw: unknown): SeoData | null {
  if (!isRecord(raw)) return null;
  const { title, description, ogImage } = raw;
  if (!strOrNull(title ?? null) || !strOrNull(description ?? null) || !strOrNull(ogImage ?? null)) return null;
  return {
    title: (title as string | null) ?? null,
    description: (description as string | null) ?? null,
    ogImage: (ogImage as string | null) ?? null,
  };
}

function parseEntry(raw: unknown): EntryDocumentData | null {
  if (!isRecord(raw) || !isRecord(raw.data)) return null;
  if (!strOrNull(raw.slug ?? null)) return null;
  // Djup kopia: datat kan lagras/ändras fritt utan att röra källan.
  return { slug: (raw.slug as string | null) ?? null, data: JSON.parse(JSON.stringify(raw.data)) as EntryData };
}

/** Lagrad `data` → typad data, eller null om den inte går att tolka. */
export function parseEntityData<T extends EntityType>(type: T, raw: unknown): EntityDataMap[T] | null {
  switch (type) {
    case "page":
      return parsePage(raw) as EntityDataMap[T] | null;
    case "post":
      return parsePost(raw) as EntityDataMap[T] | null;
    case "services":
      return parseServices(raw) as EntityDataMap[T] | null;
    case "seo":
      return parseSeo(raw) as EntityDataMap[T] | null;
    case "entry":
      return parseEntry(raw) as EntityDataMap[T] | null;
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Fältvis jämförelse
// ---------------------------------------------------------------------------

export type FieldChange = {
  /** Maskinläsbar sökväg, t.ex. `hero.title`, `hero.image.alt`, `services.<id>.price`, `title`. */
  field: string;
  /** Svensk etikett. För sidblock är det blocknyckeln — panelen byter till blockets etikett. */
  label: string;
  kind: "changed" | "added" | "removed";
  before: string | null;
  after: string | null;
};

const POST_FIELDS: { key: keyof PostData; label: string }[] = [
  { key: "title", label: "Titel" },
  { key: "slug", label: "Webbadress" },
  { key: "excerpt", label: "Utdrag" },
  { key: "body", label: "Brödtext" },
  { key: "coverImage", label: "Omslagsbild" },
  { key: "coverImageAlt", label: "Omslagsbildens alt-text" },
  { key: "published", label: "Publicerad" },
  { key: "publishedAt", label: "Publiceringsdatum" },
];

const SEO_FIELDS: { key: keyof SeoData; label: string }[] = [
  { key: "title", label: "Titel" },
  { key: "description", label: "Beskrivning" },
  { key: "ogImage", label: "Delningsbild" },
];

const SERVICE_FIELDS: { key: "title" | "description" | "price" | "visible"; label: string }[] = [
  { key: "title", label: "Titel" },
  { key: "description", label: "Beskrivning" },
  { key: "price", label: "Pris" },
  { key: "visible", label: "Synlig" },
];

/** Tom sträng och null är samma sak för en redaktör. */
function norm(value: string | null | undefined): string | null {
  return value === undefined || value === null || value === "" ? null : value;
}

function show(value: unknown): string | null {
  if (typeof value === "boolean") return value ? "Ja" : "Nej";
  if (typeof value === "string") return norm(value);
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

function isImageValue(value: unknown): value is { value?: unknown; alt?: unknown } {
  return isRecord(value) && ("value" in value || "alt" in value);
}

function changed(field: string, label: string, before: unknown, after: unknown, out: FieldChange[]) {
  const b = show(before);
  const a = show(after);
  if (b === a) return;
  out.push({ field, label, kind: b === null ? "added" : a === null ? "removed" : "changed", before: b, after: a });
}

/**
 * Fältvis skillnad från `before` till `after`. `null` på någon sida = enheten
 * fanns inte (allt räknas som tillagt/borttaget). Ordningen är stabil:
 * blocknycklar i bokstavsordning, inläggets och SEO:ns fält i formulärordning,
 * tjänster i `after`s ordning följt av borttagna.
 */
export function diffEntityData<T extends EntityType>(
  type: T,
  before: EntityDataMap[T] | null,
  after: EntityDataMap[T] | null,
): FieldChange[] {
  const out: FieldChange[] = [];
  switch (type) {
    case "page": {
      const b = (before as PageData | null)?.blocks ?? {};
      const a = (after as PageData | null)?.blocks ?? {};
      const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).sort();
      for (const key of keys) {
        changed(key, key, b[key]?.value ?? null, a[key]?.value ?? null, out);
        changed(`${key}.alt`, `${key} (alt-text)`, b[key]?.alt ?? null, a[key]?.alt ?? null, out);
      }
      return out;
    }
    case "post": {
      const b = before as PostData | null;
      const a = after as PostData | null;
      for (const { key, label } of POST_FIELDS) changed(key, label, b?.[key] ?? null, a?.[key] ?? null, out);
      return out;
    }
    case "seo": {
      const b = before as SeoData | null;
      const a = after as SeoData | null;
      for (const { key, label } of SEO_FIELDS) changed(key, label, b?.[key] ?? null, a?.[key] ?? null, out);
      return out;
    }
    case "entry": {
      // Fältnyckeln som etikett — panelen byter till fältets namn (samlingens deklaration).
      const b = before as EntryDocumentData | null;
      const a = after as EntryDocumentData | null;
      changed("slug", "Webbadress", b?.slug ?? null, a?.slug ?? null, out);
      const bd = b?.data ?? {};
      const ad = a?.data ?? {};
      const keys = Array.from(new Set([...Object.keys(ad), ...Object.keys(bd)]));
      for (const key of keys) {
        const bv = bd[key];
        const av = ad[key];
        if (isImageValue(bv) || isImageValue(av)) {
          const bi = isImageValue(bv) ? bv : null;
          const ai = isImageValue(av) ? av : null;
          changed(key, key, bi?.value ?? null, ai?.value ?? null, out);
          changed(`${key}.alt`, `${key} (alt-text)`, bi?.alt ?? null, ai?.alt ?? null, out);
        } else {
          changed(key, key, bv ?? null, av ?? null, out);
        }
      }
      return out;
    }
    case "services": {
      const b = (before as ServicesData | null)?.items ?? [];
      const a = (after as ServicesData | null)?.items ?? [];
      const beforeById = new Map(b.map((item) => [item.id, item]));
      const afterIds = new Set(a.map((item) => item.id));
      for (const item of a) {
        const prev = beforeById.get(item.id);
        if (!prev) {
          out.push({ field: `services.${item.id}`, label: `Tjänst "${item.title}"`, kind: "added", before: null, after: describeService(item) });
          continue;
        }
        for (const { key, label } of SERVICE_FIELDS) {
          changed(`services.${item.id}.${key}`, `${item.title || prev.title} – ${label}`, prev[key], item[key], out);
        }
      }
      for (const item of b) {
        if (!afterIds.has(item.id)) {
          out.push({ field: `services.${item.id}`, label: `Tjänst "${item.title}"`, kind: "removed", before: describeService(item), after: null });
        }
      }
      const commonBefore = b.filter((item) => afterIds.has(item.id)).map((item) => item.id);
      const commonAfter = a.filter((item) => beforeById.has(item.id)).map((item) => item.id);
      if (commonBefore.join(",") !== commonAfter.join(",")) {
        const titles = (items: ServiceItem[], ids: string[]) =>
          ids.map((id) => items.find((item) => item.id === id)?.title ?? "").join(", ");
        out.push({ field: "services.order", label: "Ordning", kind: "changed", before: titles(b, commonBefore), after: titles(a, commonAfter) });
      }
      return out;
    }
    default:
      return out;
  }
}

function describeService(item: ServiceItem): string {
  return [item.title, item.price, item.visible ? null : "dold"].filter(Boolean).join(" · ");
}

export function entityDataEqual<T extends EntityType>(type: T, a: EntityDataMap[T] | null, b: EntityDataMap[T] | null): boolean {
  if (a === null || b === null) return a === b;
  return diffEntityData(type, a, b).length === 0;
}

// ---------------------------------------------------------------------------
// Språk: samma regler för standardspråket (live-tabellernas form) och för en
// översättning (lib/i18n/shapes.ts). `locale` är den LAGRADE nyckeln: '' =
// standardspråket (lib/i18n/locale-key.ts). Data för en översättning har
// översättningens form — samma i utkast, revision och content_translations.
// ---------------------------------------------------------------------------

/** Lagrad data för enheten på språket → typad data, eller null. */
export function parseContentData<T extends EntityType>(type: T, locale: string | null | undefined, raw: unknown): EntityDataMap[T] | null {
  if (isDefaultLocale(locale)) return parseEntityData(type, raw);
  return parseTranslationData(type, raw) as unknown as EntityDataMap[T] | null;
}

/** Fältvis skillnad för enheten på språket. */
export function diffContentData<T extends EntityType>(
  type: T,
  locale: string | null | undefined,
  before: EntityDataMap[T] | null,
  after: EntityDataMap[T] | null,
): FieldChange[] {
  if (isDefaultLocale(locale)) return diffEntityData(type, before, after);
  return diffTranslationData(type, before as never, after as never);
}

export function contentDataEqual<T extends EntityType>(
  type: T,
  locale: string | null | undefined,
  a: EntityDataMap[T] | null,
  b: EntityDataMap[T] | null,
): boolean {
  if (a === null || b === null) return a === b;
  return diffContentData(type, locale, a, b).length === 0;
}

// ---------------------------------------------------------------------------
// Spara: vad händer givet draft_mode
// ---------------------------------------------------------------------------

export type BlockPatch = { key: string; value: string; alt?: string | null };

/**
 * Lägger redigerade block över `base` (utkastet om det finns, annars live).
 * `alt` utelämnad = blockets alt lämnas orörd (textblock). Nycklar som inte
 * finns i `base` ignoreras — ett fält som tagits bort kan inte återuppstå via
 * ett utkast.
 */
export function applyPagePatch(base: PageData, patch: BlockPatch[]): PageData {
  const blocks: Record<string, BlockData> = { ...base.blocks };
  for (const update of patch) {
    const current = blocks[update.key];
    if (!current) continue;
    blocks[update.key] = { value: update.value, alt: update.alt === undefined ? current.alt : update.alt };
  }
  return { blocks };
}

/**
 * Sidans publicerade läge efter att `draft` lagts över `live`. Bara nycklar
 * som finns live påverkas (block som tagits bort efter att utkastet sparades
 * hoppas över; nya block behåller sitt livevärde).
 */
export function mergePageDraft(live: PageData, draft: PageData): PageData {
  const blocks: Record<string, BlockData> = {};
  for (const [key, liveBlock] of Object.entries(live.blocks)) {
    blocks[key] = draft.blocks[key] ? { ...draft.blocks[key] } : { ...liveBlock };
  }
  return { blocks };
}

/** Inlägg: formuläret ändrar aldrig `published` i ett utkast — det gör Publicera. */
export function postDraftFromForm(
  live: PostData,
  form: Pick<PostData, "title" | "slug" | "excerpt" | "body" | "coverImage" | "coverImageAlt">,
): PostData {
  return { ...form, published: live.published, publishedAt: live.publishedAt };
}

/** Publicering av ett inlägg: syns på sajten, publiceringsdatum sätts första gången. */
export function postForPublish(data: PostData, live: PostData | null, now: Date): PostData {
  return { ...data, published: true, publishedAt: live?.publishedAt ?? data.publishedAt ?? now.toISOString() };
}

export type SavePlan<T> =
  /** Skriv live-tabellerna + revision `direct` (som före utkastläget). */
  | { action: "direct"; data: T }
  /** Skriv/uppdatera utkastet. */
  | { action: "draft"; data: T }
  /** Utkastet blev likadant som live (och är inte schemalagt) — ta bort det. */
  | { action: "remove-draft" };

/**
 * Regeln för Spara (docs/RELEASE-1.0.md fas 1):
 * - draft_mode av → live + revision, utkastet lämnas orört.
 * - draft_mode på → bara utkastet. Är resultatet identiskt med live och inget
 *   är schemalagt finns inget att publicera, så utkastet tas bort i stället.
 */
export function planSave<T extends EntityType>(input: {
  type: T;
  draftMode: boolean;
  live: EntityDataMap[T] | null;
  next: EntityDataMap[T];
  draftScheduled: boolean;
  /** Lagrad språknyckel ('' = standardspråket). */
  locale?: string;
}): SavePlan<EntityDataMap[T]> {
  if (!input.draftMode) return { action: "direct", data: input.next };
  if (input.live && !input.draftScheduled && contentDataEqual(input.type, input.locale, input.live, input.next)) {
    return { action: "remove-draft" };
  }
  return { action: "draft", data: input.next };
}

// ---------------------------------------------------------------------------
// Konflikt, retention, aktivitetslogg
// ---------------------------------------------------------------------------

/**
 * Har någon annan publicerat (skrivit en revision) sedan utkastet påbörjades?
 * `baseRevisionId` = revisionen utkastet utgick från, `latestRevisionId` =
 * enhetens senaste revision just nu. Båda null = enheten har ingen historik.
 */
export function hasPublishConflict(input: {
  baseRevisionId: string | null;
  latestRevisionId: string | null;
  force?: boolean;
}): boolean {
  if (input.force) return false;
  return (input.baseRevisionId ?? null) !== (input.latestRevisionId ?? null);
}

export const REVISION_KEEP_COUNT = 50;
export const REVISION_KEEP_DAYS = 90;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Revisioner för EN enhet som ska rensas: behåll de 50 senaste och allt
 * yngre än 90 dagar — en revision tas bort först när båda reglerna släpper den.
 */
export function revisionsToPrune(
  revisions: { id: string; createdAt: Date }[],
  now: Date,
  options: { keep?: number; maxAgeDays?: number } = {},
): string[] {
  const keep = options.keep ?? REVISION_KEEP_COUNT;
  const cutoff = now.getTime() - (options.maxAgeDays ?? REVISION_KEEP_DAYS) * DAY_MS;
  return [...revisions]
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .filter((rev, index) => index >= keep && rev.createdAt.getTime() < cutoff)
    .map((rev) => rev.id);
}

export const DRAFT_SAVED_LOG_INTERVAL_MS = 10 * 60 * 1000;

/** `content.draft_saved` loggas högst en gång per enhet och 10 minuter. */
export function draftSavedLogDue(loggedAt: Date | null | undefined, now: Date): boolean {
  return !loggedAt || now.getTime() - loggedAt.getTime() >= DRAFT_SAVED_LOG_INTERVAL_MS;
}

// ---------------------------------------------------------------------------
// Schemaläggning: svensk tid ↔ UTC
// ---------------------------------------------------------------------------

export const TIME_ZONE = "Europe/Stockholm";
export const SCHEDULE_MIN_LEAD_MS = 2 * 60 * 1000;

type LocalParts = { year: number; month: number; day: number; hour: number; minute: number };

const partsFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function stockholmParts(date: Date): LocalParts {
  const parts: Record<string, number> = {};
  for (const part of partsFormatter.formatToParts(date)) {
    if (part.type !== "literal") parts[part.type] = Number(part.value);
  }
  return { year: parts.year, month: parts.month, day: parts.day, hour: parts.hour % 24, minute: parts.minute };
}

export type ScheduleParseResult = { ok: true; at: Date } | { ok: false; error: string };

/**
 * Datum (`YYYY-MM-DD`) och tid (`HH:MM`) i svensk tid → UTC-tidpunkt.
 * Sommartid: en tid som inte finns (klockan ställs fram, t.ex. 02:30 sista
 * söndagen i mars) ger fel; en tid som finns två gånger (klockan ställs
 * tillbaka i oktober) tolkas som den första (sommartid).
 */
export function stockholmLocalToUtc(date: string, time: string): ScheduleParseResult {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dm || !tm) return { ok: false, error: "Välj både datum och klockslag." };
  const [year, month, day] = [Number(dm[1]), Number(dm[2]), Number(dm[3])];
  const [hour, minute] = [Number(tm[1]), Number(tm[2])];
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (
    month < 1 || month > 12 || hour > 23 || minute > 59 ||
    calendar.getUTCFullYear() !== year || calendar.getUTCMonth() !== month - 1 || calendar.getUTCDate() !== day
  ) {
    return { ok: false, error: "Datumet eller klockslaget är ogiltigt." };
  }
  const naive = Date.UTC(year, month - 1, day, hour, minute);
  // Sverige är UTC+1 (vintertid) eller UTC+2 (sommartid). Pröva sommartid först
  // = den tidigaste tidpunkten när samma klockslag finns två gånger.
  for (const offsetHours of [2, 1]) {
    const candidate = new Date(naive - offsetHours * 60 * 60 * 1000);
    const p = stockholmParts(candidate);
    if (p.year === year && p.month === month && p.day === day && p.hour === hour && p.minute === minute) {
      return { ok: true, at: candidate };
    }
  }
  return { ok: false, error: "Den tiden finns inte i Sverige den dagen (klockan ställs fram till sommartid). Välj en annan tid." };
}

/** UTC → värden för datum- och tidsfälten i svensk tid. */
export function utcToStockholmInputs(at: Date): { date: string; time: string } {
  const p = stockholmParts(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${p.year}-${pad(p.month)}-${pad(p.day)}`, time: `${pad(p.hour)}:${pad(p.minute)}` };
}

function addOneYear(now: Date): Date {
  const next = new Date(now.getTime());
  next.setUTCFullYear(next.getUTCFullYear() + 1);
  return next;
}

/** Minst 2 minuter fram, högst 1 år. Null = godkänd. */
export function validateScheduledAt(at: Date, now: Date): string | null {
  if (Number.isNaN(at.getTime())) return "Datumet eller klockslaget är ogiltigt.";
  if (at.getTime() < now.getTime() + SCHEDULE_MIN_LEAD_MS) {
    return "Välj en tid minst två minuter fram i tiden. Vill du publicera nu – klicka på Publicera.";
  }
  if (at.getTime() > addOneYear(now).getTime()) return "Du kan schemalägga högst ett år fram.";
  return null;
}

const MONTHS_SHORT = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const MONTHS_LONG = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"];
const WEEKDAYS = ["söndag", "måndag", "tisdag", "onsdag", "torsdag", "fredag", "lördag"];

const pad2 = (n: number) => String(n).padStart(2, "0");

/** "20 dec 08:00" (svensk tid). Året läggs till när det inte är innevarande år. */
export function formatScheduleShort(at: Date, now: Date = new Date()): string {
  const p = stockholmParts(at);
  const year = p.year === stockholmParts(now).year ? "" : ` ${p.year}`;
  return `${p.day} ${MONTHS_SHORT[p.month - 1]}${year} ${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "lördag 20 december 2026 kl. 08:00" (svensk tid). */
export function formatScheduleLong(at: Date): string {
  const p = stockholmParts(at);
  const weekday = WEEKDAYS[new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay()];
  return `${weekday} ${p.day} ${MONTHS_LONG[p.month - 1]} ${p.year} kl. ${pad2(p.hour)}:${pad2(p.minute)}`;
}

// ---------------------------------------------------------------------------
// Märken och etiketter
// ---------------------------------------------------------------------------

export type DraftStatus =
  | { kind: "draft"; label: string }
  | { kind: "scheduled"; label: string }
  | { kind: "waiting-locked"; label: string };

/** Märket i listor och översikt: "Utkast" / "Schemalagd 20 dec 08:00" / "… · väntar – sajten är låst". */
export function draftStatus(input: { scheduledAt: Date | null; locked: boolean; now?: Date }): DraftStatus {
  if (!input.scheduledAt) return { kind: "draft", label: "Utkast" };
  const when = formatScheduleShort(input.scheduledAt, input.now ?? new Date());
  if (input.locked) return { kind: "waiting-locked", label: `Schemalagd ${when} · väntar – sajten är låst` };
  return { kind: "scheduled", label: `Schemalagd ${when}` };
}

export const REVISION_KIND_LABELS: Record<RevisionKind, string> = {
  publish: "Publicerad",
  direct: "Sparad direkt",
  scheduled: "Schemalagd publicering",
  restore: "Återställd",
  import: "Ursprunglig version",
};

export const ENTITY_TYPE_LABELS: Record<EntityType, string> = {
  page: "Sida",
  post: "Inlägg",
  services: "Tjänster & priser",
  seo: "SEO",
  entry: "Post",
};
