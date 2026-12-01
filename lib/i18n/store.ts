/**
 * Läs/skriv `content_translations` (docs/RELEASE-1.0.md Fas 3).
 *
 * Varje fråga filtrerar på site_id (tenant-isolering): en översättning hittas
 * aldrig via en annan sajts id, även om entity_id råkar vara lika (t.ex. två
 * sajter med SEO för "home"). Behörighet och billing kontrolleras av den som
 * anropar (server actions / lib/i18n/save.ts), inte här.
 */
import { and, count, eq, inArray, ne, sql } from "drizzle-orm";
import { db, contentDrafts, contentTranslations, publishRequests, sites } from "@/lib/db";
import { normalizeLocale, siteLocaleSettings, type LocaleSettings } from "./locales";
import { DEFAULT_LOCALE_KEY } from "./locale-key";
import { sanitizeTranslationData, type TranslatableEntityType, type TranslationData } from "./shapes";

/** Sajtens språkinställning (normaliserad), eller null om sajten inte finns. */
export async function getSiteLocaleSettings(siteId: string): Promise<LocaleSettings | null> {
  const [site] = await db
    .select({ defaultLocale: sites.defaultLocale, locales: sites.locales })
    .from(sites)
    .where(eq(sites.id, siteId))
    .limit(1);
  return site ? siteLocaleSettings(site) : null;
}

/**
 * Översättningarna för de angivna enheterna på ett språk, som
 * Map<entity_id, data>. Data saneras vid läsning så att en gammal eller
 * handskriven rad aldrig ger fel form.
 */
export async function getTranslations<T extends TranslatableEntityType>(
  siteId: string,
  entityType: T,
  ids: readonly string[],
  locale: string,
): Promise<Map<string, TranslationData[T]>> {
  const result = new Map<string, TranslationData[T]>();
  if (ids.length === 0) return result;
  const rows = await db
    .select({ entityId: contentTranslations.entityId, data: contentTranslations.data })
    .from(contentTranslations)
    .where(
      and(
        eq(contentTranslations.siteId, siteId),
        eq(contentTranslations.entityType, entityType),
        eq(contentTranslations.locale, locale),
        inArray(contentTranslations.entityId, [...new Set(ids)]),
      ),
    );
  for (const row of rows) {
    try {
      result.set(row.entityId, sanitizeTranslationData(entityType, row.data));
    } catch (err) {
      console.error(`i18n: ogiltig översättning ${entityType}/${row.entityId} (${locale})`, err instanceof Error ? err.message : err);
    }
  }
  return result;
}

/** En enhets översättning, eller null. */
export async function getTranslation<T extends TranslatableEntityType>(
  siteId: string,
  entityType: T,
  entityId: string,
  locale: string,
): Promise<TranslationData[T] | null> {
  return (await getTranslations(siteId, entityType, [entityId], locale)).get(entityId) ?? null;
}

/** Alla översättningar på ett språk för sajten, grupperade per enhetstyp (översättningsvyns lista). */
export async function getTranslationsForLocale(
  siteId: string,
  locale: string,
): Promise<{ [T in TranslatableEntityType]: Map<string, TranslationData[T]> }> {
  const out = {
    page: new Map(),
    post: new Map(),
    services: new Map(),
    seo: new Map(),
    entry: new Map(),
  } as { [T in TranslatableEntityType]: Map<string, TranslationData[T]> };
  const rows = await db
    .select({ entityType: contentTranslations.entityType, entityId: contentTranslations.entityId, data: contentTranslations.data })
    .from(contentTranslations)
    .where(and(eq(contentTranslations.siteId, siteId), eq(contentTranslations.locale, locale)));
  for (const row of rows) {
    const type = row.entityType as TranslatableEntityType;
    if (!(type in out)) continue;
    try {
      (out[type] as Map<string, unknown>).set(row.entityId, sanitizeTranslationData(type, row.data));
    } catch {
      // Ogiltig rad — visas som "inte översatt".
    }
  }
  return out;
}

/**
 * Skapar eller ersätter en enhets översättning. Datan saneras
 * (sanitizeTranslationData) — anroparen ansvarar för att entity_id hör till
 * sajten och att språket är ett av sajtens icke-standardspråk (se save.ts).
 */
export async function upsertTranslation<T extends TranslatableEntityType>(
  siteId: string,
  entityType: T,
  entityId: string,
  locale: string,
  data: TranslationData[T],
  updatedBy?: string | null,
): Promise<void> {
  const code = normalizeLocale(locale);
  if (!code) throw new Error(`Ogiltig språkkod: ${locale}`);
  const clean = sanitizeTranslationData(entityType, data) as Record<string, unknown>;
  const now = new Date();
  await db
    .insert(contentTranslations)
    .values({ siteId, entityType, entityId, locale: code, data: clean, updatedBy: updatedBy ?? null, updatedAt: now })
    .onConflictDoUpdate({
      target: [contentTranslations.siteId, contentTranslations.entityType, contentTranslations.entityId, contentTranslations.locale],
      set: { data: clean, updatedBy: updatedBy ?? null, updatedAt: now },
    });
}

/**
 * Tar bort alla översättningar på ett språk (när språket tas bort från
 * sajten — UI:t kräver bekräftelse), plus utkast och "Begär publicering" på
 * språket (de kan aldrig publiceras utan språket). Revisionerna ligger kvar.
 * Returnerar antalet borttagna översättningar. Aldrig standardspråket ('').
 */
export async function deleteTranslationsForLocale(siteId: string, locale: string): Promise<number> {
  if (!locale) return 0;
  const rows = await db
    .delete(contentTranslations)
    .where(and(eq(contentTranslations.siteId, siteId), eq(contentTranslations.locale, locale)))
    .returning({ id: contentTranslations.id });
  await db.delete(contentDrafts).where(and(eq(contentDrafts.siteId, siteId), eq(contentDrafts.locale, locale)));
  await db.delete(publishRequests).where(and(eq(publishRequests.siteId, siteId), eq(publishRequests.locale, locale)));
  return rows.length;
}

/** Tar bort en enhets översättningar på alla språk (t.ex. när ett inlägg raderas). */
export async function deleteTranslationsForEntity(siteId: string, entityType: TranslatableEntityType, entityId: string): Promise<number> {
  const rows = await db
    .delete(contentTranslations)
    .where(
      and(eq(contentTranslations.siteId, siteId), eq(contentTranslations.entityType, entityType), eq(contentTranslations.entityId, entityId)),
    )
    .returning({ id: contentTranslations.id });
  return rows.length;
}

/** Antal översättningsrader för sajten, per språk. */
export async function countTranslationsByLocale(siteId: string): Promise<Map<string, number>> {
  const rows = await db
    .select({ locale: contentTranslations.locale, n: count() })
    .from(contentTranslations)
    .where(eq(contentTranslations.siteId, siteId))
    .groupBy(contentTranslations.locale);
  return new Map(rows.map((row) => [row.locale, Number(row.n)]));
}

/**
 * Finns det någon översättning alls på sajten — publicerad eller som utkast?
 * (styr om standardspråket får bytas: ett utkast på språket X skulle annars
 * plötsligt ligga på standardspråket.)
 */
export async function siteHasTranslations(siteId: string): Promise<boolean> {
  const [row] = await db
    .select({ one: sql<number>`1` })
    .from(contentTranslations)
    .where(eq(contentTranslations.siteId, siteId))
    .limit(1);
  if (row) return true;
  const [draft] = await db
    .select({ one: sql<number>`1` })
    .from(contentDrafts)
    .where(and(eq(contentDrafts.siteId, siteId), ne(contentDrafts.locale, DEFAULT_LOCALE_KEY)))
    .limit(1);
  return Boolean(draft);
}
