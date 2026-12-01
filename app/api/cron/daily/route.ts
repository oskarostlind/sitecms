import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { sites } from "@/lib/db/schema";
import { runSeoScore } from "@/lib/seo-score";
import { siteUrl } from "@/lib/site-url";
import { purgeOldVisitors } from "@/lib/traffic";
import { sendTrialMails, type TrialMailSummary } from "@/lib/billing/mails";
import { appUrl } from "@/lib/app-url";
import { isCronAuthorized } from "@/lib/cron-auth";
import { publishDue, pruneRevisions, scheduledWakeTimes } from "@/lib/content/store";
import { schedulePublishWake } from "@/lib/qstash";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Hur långt fram dagliga cronen beställer QStash-väckningar för schemalagda utkast.
 * Ett dygn + marginal, så att nästa körning (även lite sen) överlappar.
 */
const WAKE_WINDOW_MS = 26 * 60 * 60 * 1000;

/** Så många PageSpeed-anrop som körs parallellt. */
const BATCH_SIZE = 5;

/**
 * Total deadline för PageSpeed, räknat från start. Fem parallella PSI à upp
 * till 60 s per grupp räcker bara till ~20 sajter innan maxDuration (300 s)
 * dödar funktionen och svaret går förlorat. När deadlinen passerat avbryts
 * pågående PSI-anrop och resterande sajter poängsätts content-only, så alla
 * sajter alltid får en dagsrad.
 */
const PAGESPEED_DEADLINE_MS = 240_000;

/**
 * GET /api/cron/daily  (docs/SEO-TRAFIK.md §7) — Vercel Cron 03:15 UTC.
 *
 * Kräver `Authorization: Bearer ${CRON_SECRET}` (Vercel skickar den själv;
 * saknas env → 503). Kör i ordning:
 *   1. purgeOldVisitors()  — raderar traffic_visitors äldre än 2 dagar
 *   1b. sendTrialMails()   — provperiodsmejl (docs/BILLING.md), bara när
 *       betalning är påslagen; körs före SEO så att PSI-deadlinen inte tar dem
 *   1c. publishDue() + pruneRevisions() — reserv för schemalagda utkast (om en
 *       QStash-väckning uteblivit eller QStash inte är konfigurerat), och rensning
 *       av gamla revisioner (docs/RELEASE-1.0.md fas 1)
 *   1d. schedulePublishWake() per distinkt publiceringsminut de närmaste 26
 *       timmarna — täcker utkast schemalagda mer än 7 dagar fram (QStash-gränsen)
 *       och läker tappade leveranser. Utan QStash-nycklar: inget görs ("skipped").
 *   2. runSeoScore för alla sajter, PSI i grupper om 5 med Promise.allSettled;
 *      sajter utan domän får content-only.
 * Ett fel stoppar aldrig resten. Svarar med en JSON-sammanfattning.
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

  // 1. Rensa besökartabellen.
  let purgedVisitors = 0;
  try {
    purgedVisitors = await purgeOldVisitors();
  } catch (err) {
    console.error("cron/daily: purgeOldVisitors misslyckades", err);
  }

  // 1b. Provperiodsmejl (påminnelse 5 dagar före, och dagen den tar slut).
  let billingMails: TrialMailSummary | null = null;
  try {
    billingMails = await sendTrialMails(await appUrl());
  } catch (err) {
    console.error("cron/daily: sendTrialMails misslyckades", err instanceof Error ? err.message : err);
  }

  // 1c. Schemalagda utkast (reserv) och gamla revisioner.
  let scheduledPublished = 0;
  let prunedRevisions = 0;
  try {
    scheduledPublished = (await publishDue({ limit: 500 })).published;
  } catch (err) {
    console.error("cron/daily: publishDue misslyckades", err instanceof Error ? err.message : err);
  }
  try {
    prunedRevisions = await pruneRevisions();
  } catch (err) {
    console.error("cron/daily: pruneRevisions misslyckades", err instanceof Error ? err.message : err);
  }

  // 1d. QStash-väckningar för de närmaste 26 timmarna. Egen deduplicering per körning
  // (datum), så att en leverans som tappats kan beställas om; en extra leverans hittar
  // bara inget förfallet.
  const publishWakes = { queued: 0, skipped: 0, failed: 0 };
  try {
    const wakeNow = new Date();
    const runKey = `daily${wakeNow.toISOString().slice(0, 10).replaceAll("-", "")}`;
    for (const at of await scheduledWakeTimes({ now: wakeNow, withinMs: WAKE_WINDOW_MS })) {
      publishWakes[await schedulePublishWake(at, { now: wakeNow, dedupSuffix: runKey })] += 1;
    }
  } catch (err) {
    console.error("cron/daily: scheduledWakeTimes misslyckades", err instanceof Error ? err.message : err);
  }

  // 2. SEO-poäng för alla sajter.
  let scored = 0;
  // Sajter som fick content-only för att deadlinen hade passerat (inte de utan domän).
  let contentOnly = 0;
  const failed: { siteId: string; error: string }[] = [];

  let allSites: { id: string; domain: string | null }[] = [];
  try {
    allSites = await db.select({ id: sites.id, domain: sites.domain }).from(sites);
  } catch (err) {
    console.error("cron/daily: kunde inte lista sajter", err);
  }

  // Deadline-signalen avbryter PSI-anrop som pågår när tiden går ut; fetchPageSpeed
  // svarar då med null och sajten får content-only i stället för att kasta.
  const deadlineAt = started + PAGESPEED_DEADLINE_MS;
  const deadline = new AbortController();
  const deadlineTimer = setTimeout(
    () => deadline.abort(new Error(`cronens PageSpeed-deadline (${PAGESPEED_DEADLINE_MS / 1000} s) passerad`)),
    PAGESPEED_DEADLINE_MS,
  );

  try {
    for (let i = 0; i < allSites.length; i += BATCH_SIZE) {
      const batch = allSites.slice(i, i + BATCH_SIZE);
      const pastDeadline = Date.now() >= deadlineAt;
      const results = await Promise.allSettled(
        batch.map((site) => {
          const hasDomain = Boolean(siteUrl(site.domain));
          if (hasDomain && pastDeadline) contentOnly += 1;
          return runSeoScore(site.id, { skipPageSpeed: !hasDomain || pastDeadline, signal: deadline.signal });
        }),
      );
      results.forEach((result, index) => {
        if (result.status === "fulfilled") {
          scored += 1;
        } else {
          const error = result.reason instanceof Error ? result.reason.message : String(result.reason);
          failed.push({ siteId: batch[index].id, error });
          console.error(`cron/daily: runSeoScore misslyckades för sajt ${batch[index].id}: ${error}`);
        }
      });
    }
  } finally {
    clearTimeout(deadlineTimer);
  }

  const ms = Date.now() - started;
  console.log(
    `cron/daily: rensade ${purgedVisitors} besökarrader, ${publishWakes.queued} publiceringsväckningar beställda, poängsatte ${scored} sajter (${contentOnly} content-only p.g.a. deadline), ${failed.length} fel, ${ms} ms`,
  );

  return NextResponse.json(
    { purgedVisitors, billingMails, scheduledPublished, prunedRevisions, publishWakes, scored, contentOnly, failed, ms },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
