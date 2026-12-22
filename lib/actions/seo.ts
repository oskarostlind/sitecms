"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db, seoMeta } from "@/lib/db";
import { requireSiteOwnerWrite } from "@/lib/billing/guard";
import { requireEntityAction } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { logActivity } from "@/lib/audit";
import { getTodaySeoScoreRow, runSeoScore } from "@/lib/seo-score";
import { deleteEntityContent, recordRevision, saveEntity } from "@/lib/content/store";
import { getT } from "@/lib/ui-lang-server";

/** Minsta tid mellan två manuella omräkningar per sajt (docs/SEO-TRAFIK.md §6). */
const SCORE_RUN_COOLDOWN_MS = 10 * 60 * 1000;

/**
 * Sajter med en omräkning som pågår just nu. Db-läsningen av dagens rad
 * stoppar omräkningar efter att en körning sparats, men två klick inom samma
 * sekund läser båda den gamla raden och skulle båda starta PageSpeed. Det här
 * låset sätts synkront före första await i körningen och stoppar dubbelklick
 * på samma serverinstans. Spärren är per instans – två olika Vercel-instanser
 * kan fortfarande köra samtidigt, vilket bara kostar ett extra PSI-anrop.
 */
const scoreRunsInFlight = new Set<string>();

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

async function afterChange(siteId: string): Promise<void> {
  revalidatePath(`/admin/sites/${siteId}/seo`);
  await triggerSiteRevalidation(siteId);
}

/** Creates a blank SEO entry for a new page slug, then jumps to editing it. */
export async function createSeoMeta(siteId: string, formData: FormData): Promise<void> {
  const { user } = await requireEntityAction(siteId, { type: "seo" }, "save");

  const pageSlug = readString(formData, "pageSlug");
  if (!pageSlug) {
    throw new Error("Sidans slug krävs.");
  }

  const [created] = await db
    .insert(seoMeta)
    .values({ siteId, pageSlug, title: "", description: "", ogImage: "" })
    .returning({ id: seoMeta.id });
  await recordRevision({ siteId, type: "seo", entityId: pageSlug }, "direct", { userId: user.id, email: user.email });

  await afterChange(siteId);
  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "seo.create",
    detail: t(`Lade till SEO-inställningar för /${pageSlug}`, `Added SEO settings for /${pageSlug}`),
  });
  redirect(`/admin/sites/${siteId}/seo/${created.id}`);
}

/**
 * Sparar SEO för en sida. Utkastläge av: live + revision (som förut) och
 * tillbaka till listan. Utkastläge på: bara utkastet, och man stannar kvar
 * för att kunna publicera (docs/RELEASE-1.0.md fas 1).
 */
export async function updateSeoMeta(
  siteId: string,
  seoId: string,
  formData: FormData,
): Promise<void> {
  const access = await requireEntityAction(siteId, { type: "seo" }, "save");
  const { user } = access;

  const title = readString(formData, "title") || null;
  const description = readString(formData, "description") || null;
  const ogImage = readString(formData, "ogImage") || null;
  const baseRevisionId = readString(formData, "baseRevisionId") || null;

  const [existing] = await db
    .select({ pageSlug: seoMeta.pageSlug })
    .from(seoMeta)
    .where(and(eq(seoMeta.id, seoId), eq(seoMeta.siteId, siteId)))
    .limit(1);

  if (!existing) {
    redirect(`/admin/sites/${siteId}/seo`);
  }

  // Samma utkastläge som guarden bedömde (granskningen, fynd 13b).
  const draftMode = access.draftMode;
  const result = await saveEntity(
    { siteId, type: "seo", entityId: existing.pageSlug },
    { title, description, ogImage },
    { draftMode, actor: { userId: user.id, email: user.email, t: await getT() }, canPublish: hasPublishRight(access), baseRevisionId },
  );
  if (!result.ok) {
    throw new Error(result.error);
  }

  if (draftMode) {
    revalidatePath(`/admin/sites/${siteId}`, "layout");
    redirect(`/admin/sites/${siteId}/seo/${seoId}?draftsaved=1`);
  }

  await afterChange(siteId);
  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "seo.update",
    detail: t(`Uppdaterade SEO för /${existing.pageSlug}`, `Updated SEO for /${existing.pageSlug}`),
  });
  redirect(`/admin/sites/${siteId}/seo`);
}

export async function deleteSeoMeta(siteId: string, seoId: string): Promise<void> {
  // SEO-raden tas bort från sajten direkt (inget utkast) → kräver publicering.
  const { user } = await requireEntityAction(siteId, { type: "seo" }, "publish");

  const [existing] = await db
    .select({ pageSlug: seoMeta.pageSlug })
    .from(seoMeta)
    .where(and(eq(seoMeta.id, seoId), eq(seoMeta.siteId, siteId)))
    .limit(1);

  await db.delete(seoMeta).where(and(eq(seoMeta.id, seoId), eq(seoMeta.siteId, siteId)));
  if (existing) await deleteEntityContent({ siteId, type: "seo", entityId: existing.pageSlug });

  await afterChange(siteId);
  if (existing) {
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "seo.delete",
      detail: t(`Tog bort SEO-inställningar för /${existing.pageSlug}`, `Deleted SEO settings for /${existing.pageSlug}`),
    });
  }
  redirect(`/admin/sites/${siteId}/seo`);
}

/**
 * "Räkna om"-knappen på SEO & Trafik. Owner eller admin (admin räknas som
 * owner i requireSiteOwner). Max en körning per 10 min och sajt: är dagens
 * rad nyare än så körs inget och sidan laddas om med `?score=recent`.
 * Annars körs runSeoScore (inkl. PageSpeed, upp till 60 s), loggas som
 * `seo.score.run` och sidan laddas om med `?score=ok`. Ett fel i körningen
 * ger `?score=failed` i stället för en felsida.
 */
export async function runSeoScoreNow(siteId: string): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);
  const target = `/admin/sites/${siteId}/seo`;

  const today = await getTodaySeoScoreRow(siteId);
  if (today && Date.now() - today.updatedAt.getTime() < SCORE_RUN_COOLDOWN_MS) {
    redirect(`${target}?score=recent`);
  }

  // Kontroll + reservation utan await emellan, så två samtidiga anrop på
  // samma instans inte båda passerar.
  if (scoreRunsInFlight.has(siteId)) {
    redirect(`${target}?score=recent`);
  }
  scoreRunsInFlight.add(siteId);

  let status: "ok" | "failed" = "ok";
  try {
    const result = await runSeoScore(siteId);
    const t = await getT();
    await logActivity({
      userId: user.id,
      userEmail: user.email,
      siteId,
      action: "seo.score.run",
      detail:
        result.lighthouseScore === null
          ? t(
              `Räknade om SEO-poängen: ${result.score} av 100 (innehåll ${result.contentScore}, ingen Google-mätning)`,
              `Recalculated the SEO score: ${result.score} out of 100 (content ${result.contentScore}, no Google measurement)`,
            )
          : t(
              `Räknade om SEO-poängen: ${result.score} av 100 (innehåll ${result.contentScore}, Google ${result.lighthouseScore})`,
              `Recalculated the SEO score: ${result.score} out of 100 (content ${result.contentScore}, Google ${result.lighthouseScore})`,
            ),
    });
  } catch (err) {
    console.error(`runSeoScoreNow: misslyckades för sajt ${siteId}`, err);
    status = "failed";
  } finally {
    scoreRunsInFlight.delete(siteId);
  }

  revalidatePath(target);
  revalidatePath(`/admin/sites/${siteId}`);
  redirect(`${target}?score=${status}`);
}
