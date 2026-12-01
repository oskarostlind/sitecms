import { NextResponse } from "next/server";
import { CONTENT_CACHE_HEADERS, type ApiSite } from "@/app/api/v1/_lib/auth";
import {
  countPublishedByCollection,
  findPublishedEntry,
  getCollectionByKey,
  listCollections,
  listPublishedEntries,
} from "@/lib/collections/queries";
import { collectionToApi, entryToApi } from "@/lib/collections/serialize";
import { COLLECTION_LIMITS } from "@/lib/collections/types";
import { localeFields, resolveApiLocale } from "@/app/api/v1/_lib/locale";
import { localizeEntries } from "@/app/api/v1/_lib/localize";
import { publishDueLazily } from "@/lib/content/store";

/**
 * Delade svar för samlings-API:t (docs/RELEASE-1.0.md Fas 2), båda varianterna:
 *
 *   GET /api/v1/site/collections                        (nyckel)
 *   GET /api/v1/sites/[slug]/collections                (slug + nyckel)
 *   GET …/collections/[key]?limit=&offset=              publicerade poster, sorterade
 *   GET …/collections/[key]/[slugOrId]                  en publicerad post
 *
 * Samma auth och cache-headers som content. Bara publicerade poster syns.
 * Richtext levereras som { value, html }, bilder som { value, alt } — som
 * block i content-API:t. Dolda fält (borttagna ur configen) skickas inte.
 *
 * Flera språk (integrationen, punkt C): `?locale=xx` på alla tre. Utan
 * parameter (eller tom) är svaret byte-identiskt med före (golden-test i
 * scripts/i18n-api-test.ts). Standardspråket = samma svar + `locale`,
 * `locales`, `defaultLocale` sist. Annat språk: text-/richtext-fält
 * översatta med fältvis fallback, varje post får `fallback` och
 * `fallbackFields`. Samlingarnas namn, fältetiketter och select-alternativens
 * etiketter översätts inte i release 1.0. Okänt språk → 400 `locale_unknown`.
 *
 * Lat publicering (granskningen, fynd 7): förfallna schemalagda utkast
 * publiceras först, som i content-/posts-API:t — en indexerad fråga när inget
 * är schemalagt, revalidate-webhooken i bakgrunden.
 */

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: CONTENT_CACHE_HEADERS });
}

function collectionNotFound(key: string) {
  return json({ error: `Samlingen "${key}" hittades inte.` }, 404);
}

/** "12" → 12; saknas → fallback; ogiltigt → null. */
function parseNonNegativeInt(raw: string | null, fallback: number): number | null {
  if (raw === null || raw.trim() === "") return fallback;
  if (!/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  return Number.isSafeInteger(value) ? value : null;
}

export async function collectionsListResponse(site: ApiSite, request?: Request): Promise<Response> {
  // Förfallna schemalagda utkast (även poster) publiceras först, som i content/posts (webhooken i bakgrunden).
  await publishDueLazily(site.id);
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  const [rows, counts] = await Promise.all([listCollections(site.id), countPublishedByCollection(site.id)]);
  const body = {
    collections: rows.map((row) => ({ ...collectionToApi(row), entryCount: counts.get(row.id) ?? 0 })),
  };
  return json(localeResult.locale ? { ...body, ...localeFields(localeResult.locale) } : body);
}

export async function collectionEntriesResponse(site: ApiSite, key: string, request: Request): Promise<Response> {
  // Förfallna schemalagda utkast (även poster) publiceras först, som i content/posts (webhooken i bakgrunden).
  await publishDueLazily(site.id);
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  const apiLocale = localeResult.locale;
  const url = new URL(request.url);
  const limitRaw = parseNonNegativeInt(url.searchParams.get("limit"), COLLECTION_LIMITS.apiDefaultLimit);
  const offset = parseNonNegativeInt(url.searchParams.get("offset"), 0);
  if (limitRaw === null || limitRaw < 1) {
    return json({ error: `limit måste vara ett heltal mellan 1 och ${COLLECTION_LIMITS.apiLimit}.` }, 400);
  }
  if (offset === null) {
    return json({ error: "offset måste vara ett heltal som är 0 eller större." }, 400);
  }
  const limit = Math.min(limitRaw, COLLECTION_LIMITS.apiLimit);

  const collection = await getCollectionByKey(site.id, key);
  if (!collection) return collectionNotFound(key);

  const { rows, total } = await listPublishedEntries(site.id, collection, limit, offset);
  const apiEntries = rows.map((row) => entryToApi(collection, row));
  if (!apiLocale) {
    return json({ collection: collectionToApi(collection), entries: apiEntries, total, limit, offset });
  }
  return json({
    collection: collectionToApi(collection),
    entries: apiLocale.isDefault ? apiEntries : await localizeEntries(site.id, apiLocale.locale, collection, apiEntries),
    total,
    limit,
    offset,
    ...localeFields(apiLocale),
  });
}

export async function collectionEntryResponse(site: ApiSite, key: string, slugOrId: string, request?: Request): Promise<Response> {
  // Förfallna schemalagda utkast (även poster) publiceras först, som i content/posts (webhooken i bakgrunden).
  await publishDueLazily(site.id);
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  const apiLocale = localeResult.locale;

  const collection = await getCollectionByKey(site.id, key);
  if (!collection) return collectionNotFound(key);

  const row = await findPublishedEntry(site.id, collection, slugOrId);
  if (!row) return json({ error: "Posten hittades inte." }, 404);

  const entry = entryToApi(collection, row);
  if (!apiLocale) return json({ collection: collectionToApi(collection), entry });
  const [localized] = apiLocale.isDefault ? [entry] : await localizeEntries(site.id, apiLocale.locale, collection, [entry]);
  return json({ collection: collectionToApi(collection), entry: localized, ...localeFields(apiLocale) });
}
