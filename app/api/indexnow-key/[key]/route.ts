import { getIndexNowKey } from "@/lib/indexnow";

/**
 * Nyckelfilen som IndexNow kräver: /<INDEXNOW_KEY>.txt (omskriven hit i
 * next.config.ts) innehåller nyckeln. 404 för alla andra adresser, och för
 * alla om nyckeln inte är satt.
 */
export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ key: string }> }) {
  const key = getIndexNowKey();
  const requested = (await params).key;
  if (!key || requested !== key) return new Response("Not found", { status: 404 });
  return new Response(key, {
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" },
  });
}
