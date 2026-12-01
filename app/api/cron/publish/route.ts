import { NextResponse } from "next/server";
import { isCronAuthorized } from "@/lib/cron-auth";
import { publishDue } from "@/lib/content/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * GET /api/cron/publish (docs/RELEASE-1.0.md fas 1) — Vercel Cron var 5:e minut.
 *
 * Publicerar förfallna schemalagda utkast på alla sajter (äldst först, högst
 * 200 per körning). Låsta sajter hoppas över; deras utkast ligger kvar.
 * Samma skydd som den dagliga cronen: `Authorization: Bearer ${CRON_SECRET}`
 * (saknas env → 503). Kan cronen inte köras så ofta (Vercel-planen) räcker
 * lat publicering (content-/posts-API:t, panelen) + dagliga cronen.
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

  const started = Date.now();
  try {
    const summary = await publishDue({ limit: 200 });
    const ms = Date.now() - started;
    // En rad per körning (även när inget fanns), så att det syns i loggen att cronen går.
    console.log(
      `cron/publish: publicerade ${summary.published}, ${summary.skippedLocked} väntar (låst sajt), ` +
        `${summary.stopped} stoppade (kan inte publiceras), ${summary.failed} fel, ${summary.sites.length} sajt(er), ${ms} ms`,
    );
    // `stopped` är additivt (granskningen, fynd 3); övriga fält oförändrade.
    return NextResponse.json(
      { published: summary.published, skippedLocked: summary.skippedLocked, failed: summary.failed, stopped: summary.stopped, ms },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("cron/publish misslyckades", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "publish_failed" }, { status: 500, headers: { "Cache-Control": "private, no-store" } });
  }
}
