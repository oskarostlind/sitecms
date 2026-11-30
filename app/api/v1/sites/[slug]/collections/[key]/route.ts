import { NextResponse } from "next/server";
import { authenticateSite, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionEntriesResponse } from "@/app/api/v1/_lib/collections";

/**
 * GET /api/v1/sites/[slug]/collections/[key]?limit=100&offset=0
 *
 * Publicerade poster i samlingen, sorterade. Format: app/api/v1/_lib/collections.ts.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string; key: string }> }) {
  const { slug, key } = await params;
  const auth = await authenticateSite(slug, request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionEntriesResponse(auth.site, key, request);
}
