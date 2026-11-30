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

export async function collectionsListResponse(site: ApiSite): Promise<Response> {
  const [rows, counts] = await Promise.all([listCollections(site.id), countPublishedByCollection(site.id)]);
  return json({
    collections: rows.map((row) => ({ ...collectionToApi(row), entryCount: counts.get(row.id) ?? 0 })),
  });
}

export async function collectionEntriesResponse(site: ApiSite, key: string, request: Request): Promise<Response> {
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
  return json({
    collection: collectionToApi(collection),
    entries: rows.map((row) => entryToApi(collection, row)),
    total,
    limit,
    offset,
  });
}

export async function collectionEntryResponse(site: ApiSite, key: string, slugOrId: string): Promise<Response> {
  const collection = await getCollectionByKey(site.id, key);
  if (!collection) return collectionNotFound(key);

  const row = await findPublishedEntry(site.id, collection, slugOrId);
  if (!row) return json({ error: "Posten hittades inte." }, 404);

  return json({ collection: collectionToApi(collection), entry: entryToApi(collection, row) });
}
