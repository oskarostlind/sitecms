import { NextResponse } from "next/server";
import { authenticateByKey, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionEntriesResponse } from "@/app/api/v1/_lib/collections";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/site/collections/[key]?limit=100&offset=0
 *
 * Publicerade poster i samlingen, sorterade (manuell ordning för sortable,
 * annars senast publicerad först). limit högst 200. Okänd samling → 404.
 * Format: app/api/v1/_lib/collections.ts.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const auth = await authenticateByKey(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionEntriesResponse(auth.site, key, request);
}
