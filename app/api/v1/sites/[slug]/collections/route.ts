import { NextResponse } from "next/server";
import { authenticateSite, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionsListResponse } from "@/app/api/v1/_lib/collections";

/**
 * GET /api/v1/sites/[slug]/collections
 *
 * Sajtens samlingar med fält och antal publicerade poster. Format:
 * app/api/v1/_lib/collections.ts.
 */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const auth = await authenticateSite(slug, request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionsListResponse(auth.site, request);
}
