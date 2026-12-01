import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { publishDue } from "@/lib/content/store";
import { verifyQstashSignature } from "@/lib/qstash";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const NO_STORE = { "Cache-Control": "private, no-store" };

/**
 * /api/cron/publish (docs/RELEASE-1.0.md fas 1) — publicerar förfallna schemalagda
 * utkast på alla sajter (äldst först, högst 200 per körning). Låsta sajter hoppas
 * över; deras utkast ligger kvar.
 *
 * Två ingångar, samma logik:
 *   - POST: Upstash QStash vid den schemalagda tiden (beställd av scheduleDraft och
 *     dagliga cronen, lib/qstash.ts). Kräver giltig `Upstash-Signature`
 *     (QSTASH_CURRENT_SIGNING_KEY/QSTASH_NEXT_SIGNING_KEY) — annars 401.
 *   - GET: manuell körning (och e2e) med `Authorization: Bearer ${CRON_SECRET}`
 *     (saknas env → 503). Ingen Vercel Cron pollar längre var 5:e minut.
 * Utan QStash-nycklar räcker lat publicering (content-/posts-API:t, panelen) +
 * dagliga cronen för korrekthet, med längre fördröjning.
 *
 * Svar: `{ published, skippedLocked, failed, stopped, ms }` — `stopped` = utkast
 * som aldrig kan publiceras och vars schemaläggning togs bort (se publishDue).
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "CRON_SECRET är inte satt" }, { status: 503 });
  }
  if (!isCronAuthorized(request.headers.get("authorization"), secret)) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  return runPublish("manuell");
}

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!(await verifyQstashSignature(request, rawBody))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401, headers: NO_STORE });
  }
  return runPublish("qstash");
}

async function runPublish(source: "manuell" | "qstash"): Promise<NextResponse> {
  const started = Date.now();
  try {
    const summary = await publishDue({ limit: 200 });
    const ms = Date.now() - started;
    // En rad per körning (även när inget fanns), så att det syns i loggen att väckningen kom.
    console.log(
      `cron/publish: publicerade ${summary.published}, ${summary.skippedLocked} väntar (låst sajt), ` +
        `${summary.stopped} stoppade (kan inte publiceras), ${summary.failed} fel, ${summary.sites.length} sajt(er), ${ms} ms (${source})`,
    );
    // `stopped` är additivt (granskningen, fynd 3); övriga fält oförändrade.
    return NextResponse.json(
      { published: summary.published, skippedLocked: summary.skippedLocked, failed: summary.failed, stopped: summary.stopped, ms },
      { headers: NO_STORE },
    );
  } catch (err) {
    console.error("cron/publish misslyckades", err instanceof Error ? err.message : err);
    // 500 gör att QStash försöker igen (retries); GET svarar som förut.
    return NextResponse.json({ error: "publish_failed" }, { status: 500, headers: NO_STORE });
  }
}
