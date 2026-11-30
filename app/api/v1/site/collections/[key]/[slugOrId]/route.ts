import { NextResponse } from "next/server";
import { authenticateByKey, CONTENT_CACHE_HEADERS } from "@/app/api/v1/_lib/auth";
import { collectionEntryResponse } from "@/app/api/v1/_lib/collections";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/site/collections/[key]/[slugOrId]
 *
 * En publicerad post via slug eller id. Opublicerad/okänd → 404.
 */
export async function GET(request: Request, { params }: { params: Promise<{ key: string; slugOrId: string }> }) {
  const { key, slugOrId } = await params;
  const auth = await authenticateByKey(request);
  if (!auth.ok) return NextResponse.json({ error: auth.error }, { status: auth.status, headers: CONTENT_CACHE_HEADERS });

  return collectionEntryResponse(auth.site, key, slugOrId, request);
}
