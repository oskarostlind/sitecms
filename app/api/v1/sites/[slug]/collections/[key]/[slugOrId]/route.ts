import { NextResponse } from "next/server";
import { authenticateSite, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionEntryResponse } from "@/app/api/v1/_lib/collections";

/**
 * GET /api/v1/sites/[slug]/collections/[key]/[slugOrId]
 *
 * En publicerad post via slug eller id. Format: app/api/v1/_lib/collections.ts.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string; key: string; slugOrId: string }> },
) {
  const { slug, key, slugOrId } = await params;
  const auth = await authenticateSite(slug, request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionEntryResponse(auth.site, key, slugOrId, request);
}
