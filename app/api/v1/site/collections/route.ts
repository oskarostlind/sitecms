import { NextResponse } from "next/server";
import { authenticateByKey, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionsListResponse } from "@/app/api/v1/_lib/collections";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/site/collections
 *
 * Sajtens samlingar (egna innehållstyper) med fält och antal publicerade
 * poster. Sajten identifieras av API-nyckeln (x-api-key). Svaret är identiskt
 * med slug-varianten /api/v1/sites/[slug]/collections.
 */
export async function GET(request: Request) {
  const auth = await authenticateByKey(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionsListResponse(auth.site, request);
}
