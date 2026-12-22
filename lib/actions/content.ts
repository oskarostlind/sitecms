"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, sites } from "@/lib/db";
import { requireSiteOwnerWrite } from "@/lib/billing/guard";
import { checkContentTarget, requireRevisionRestore } from "@/lib/permissions/content-guard";
import type { EntityAction } from "@/lib/permissions/rules";
import { logActivity } from "@/lib/audit";
import {
  cancelSchedule,
  discardDraft,
  getDraftMode,
  getRevision,
  listDrafts,
  loadLive,
  publishDraft,
  resolveAllDrafts,
  restoreRevision,
  scheduleDraft,
  type EntityRef,
} from "@/lib/content/store";
import { isEntityType, stockholmLocalToUtc, type EntityData, type EntityType, type FieldChange } from "@/lib/content/model";
import { historyHref } from "@/lib/content/links";
import { fromStoredLocale, isDefaultLocale, toStoredLocale } from "@/lib/i18n/locale-key";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { getT } from "@/lib/ui-lang-server";
import type { T } from "@/lib/ui-lang";

/**
 * Server actions för sparraden (Publicera · Schemalägg · Förkasta),
 * historiken (Återställ) och utkastläget i Inställningar
 * (docs/RELEASE-1.0.md fas 1). Alla: inloggad medlem på sajten + sajten får
 * inte vara låst (docs/BILLING.md). Att enheten hör till sajten kontrolleras
 * i lib/content/store.ts.
 */

export type ContentActionResult =
  | {
      ok: true;
      message: string;
      scheduledAt?: string | null;
      /** Förkasta: enhetens publicerade läge, så att en klientredigerare kan visa det igen. */
      live?: EntityData | null;
    }
  | {
      ok: false;
      error: string;
      /** "conflict" = någon annan har publicerat sedan utkastet påbörjades. */
      code?: "conflict" | "locked" | "invalid" | "not-found" | "no-draft" | "forbidden";
      changes?: FieldChange[];
      /** Poster: fält som måste fyllas i innan posten kan publiceras. */
      fieldErrors?: Record<string, string>;
    };

/**
 * `locale` (additivt, integrationen C): den RIKTIGA språkkoden för en
 * översättning (t.ex. "en"); utelämnad/tom = standardspråket. Görs om till
 * den lagrade nyckeln med lib/i18n/locale-key.ts.
 */
type Target = { siteId: string; type: EntityType; entityId: string; locale?: string | null };

async function guard(target: Target, action: EntityAction): Promise<{ ok: true; ref: EntityRef; actor: { userId: string; email: string; t: T } } | { ok: false; result: ContentActionResult }> {
  // Fas 4: behörighet för enheten (sidans slug via pages.id + site_id) och billing i samma kontroll.
  const check = await checkContentTarget(target, action);
  if (!check.ok) return { ok: false, result: { ok: false, error: check.error, code: check.code } };
  const user = check.access.user;
  const t = await getT();
  if (!isEntityType(target.type) || typeof target.entityId !== "string" || !target.entityId || target.entityId.length > 200) {
    return { ok: false, result: { ok: false, error: t("Ogiltig begäran.", "Invalid request."), code: "invalid" } };
  }
  // Språket: '' = standardspråket, annars ett av sajtens översättningsspråk.
  let locale = "";
  if (target.locale) {
    const settings = await getSiteLocaleSettings(target.siteId);
    const stored = settings ? toStoredLocale(settings, String(target.locale)) : null;
    if (stored === null) return { ok: false, result: { ok: false, error: t("Språket finns inte på sajten.", "The site doesn't have that language."), code: "invalid" } };
    locale = stored;
  }
  return {
    ok: true,
    ref: { siteId: target.siteId, type: target.type, entityId: target.entityId, locale },
    actor: { userId: user.id, email: user.email, t },
  };
}

function refresh(siteId: string) {
  revalidatePath(`/admin/sites/${siteId}`, "layout");
}

/** Publicera utkastet nu. `force` = "Publicera ändå" efter en konflikt. */
export async function publishContent(target: Target, options: { force?: boolean } = {}): Promise<ContentActionResult> {
  const g = await guard(target, "publish");
  if (!g.ok) return g.result;
  const { t } = g.actor;
  try {
    const result = await publishDraft(g.ref, { actor: g.actor, force: Boolean(options.force) });
    if (!result.ok) return { ok: false, error: result.error, code: result.code, changes: result.changes, fieldErrors: result.fieldErrors };
    // "Begär publicering" tas bort i samma atomiska batch som publiceringen (lib/content/store.ts).
    refresh(target.siteId);
    return { ok: true, message: t("Publicerat. Ändringen syns på sajten inom några sekunder.", "Published. The change will appear on the site within a few seconds.") };
  } catch (err) {
    console.error("publishContent misslyckades", err);
    return { ok: false, error: t("Kunde inte publicera. Försök igen.", "Couldn't publish. Try again.") };
  }
}

export async function discardContentDraft(target: Target): Promise<ContentActionResult> {
  const g = await guard(target, "discard");
  if (!g.ok) return g.result;
  const { t } = g.actor;
  try {
    // Förkasta tar bort "Begär publicering" i samma batch (lib/content/store.ts).
    await discardDraft(g.ref, g.actor);
    const live = await loadLive(g.ref, t);
    refresh(target.siteId);
    return { ok: true, message: t("Utkastet är förkastat. Det som syns på sajten är oförändrat.", "The draft has been discarded. What appears on the site is unchanged."), live: live?.data ?? null };
  } catch (err) {
    console.error("discardContentDraft misslyckades", err);
    return { ok: false, error: t("Kunde inte förkasta utkastet. Försök igen.", "Couldn't discard the draft. Try again.") };
  }
}

/** Schemalägg: datum (YYYY-MM-DD) och tid (HH:MM) i svensk tid. */
export async function scheduleContent(target: Target, date: string, time: string): Promise<ContentActionResult> {
  const g = await guard(target, "publish");
  if (!g.ok) return g.result;
  const { t } = g.actor;
  const parsed = stockholmLocalToUtc(String(date ?? ""), String(time ?? ""), t);
  if (!parsed.ok) return { ok: false, error: parsed.error, code: "invalid" };
  try {
    const result = await scheduleDraft(g.ref, parsed.at, { actor: g.actor });
    if (!result.ok) return { ok: false, error: result.error, code: result.code };
    refresh(target.siteId);
    return { ok: true, message: t("Publiceringen är schemalagd.", "Publishing is scheduled."), scheduledAt: result.scheduledAt.toISOString() };
  } catch (err) {
    console.error("scheduleContent misslyckades", err);
    return { ok: false, error: t("Kunde inte schemalägga. Försök igen.", "Couldn't schedule. Try again.") };
  }
}

export async function cancelContentSchedule(target: Target): Promise<ContentActionResult> {
  const g = await guard(target, "publish");
  if (!g.ok) return g.result;
  const { t } = g.actor;
  try {
    await cancelSchedule(g.ref, g.actor);
    refresh(target.siteId);
    return { ok: true, message: t("Schemaläggningen är borttagen. Utkastet ligger kvar.", "The schedule has been removed. The draft is kept."), scheduledAt: null };
  } catch (err) {
    console.error("cancelContentSchedule misslyckades", err);
    return { ok: false, error: t("Kunde inte ta bort schemaläggningen. Försök igen.", "Couldn't remove the schedule. Try again.") };
  }
}

/**
 * "Återställ den här versionen" (form action på historiksidan). I utkastläge
 * blir versionen ett utkast, annars publiceras den direkt (revision `restore`).
 */
export async function restoreContentRevision(siteId: string, revisionId: string): Promise<void> {
  const { user } = await requireRevisionRestore(siteId, revisionId);
  const revision = await getRevision(siteId, revisionId);
  if (!revision) redirect(`/admin/sites/${siteId}?error=not-found`);
  const settings = isDefaultLocale(revision.locale) ? null : await getSiteLocaleSettings(siteId);
  const back = historyHref(siteId, revision.type, revision.entityId, undefined, settings ? fromStoredLocale(settings, revision.locale) : null);
  const draftMode = await getDraftMode(siteId);
  const result = await restoreRevision(siteId, revisionId, { actor: { userId: user.id, email: user.email, t: await getT() }, draftMode });
  refresh(siteId);
  if (!result.ok) redirect(`${back}&error=${result.code}`);
  redirect(`${back}&restored=${result.mode}`);
}

/**
 * Växeln "Utkastläge" i Inställningar (ägare). Slås den AV medan utkast
 * finns måste användaren välja: publicera alla (`resolve=publish`) eller
 * förkasta alla (`resolve=discard`); utan val skickas hon tillbaka till
 * bekräftelsen (`?draftmode=confirm`).
 */
export async function setDraftMode(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);
  const enabled = formData.get("draftMode") === "on";
  const resolve = formData.get("resolve");
  const base = `/admin/sites/${siteId}/installningar`;
  const t = await getT();

  if (!enabled) {
    const drafts = await listDrafts(siteId);
    if (drafts.length > 0) {
      if (resolve !== "publish" && resolve !== "discard") redirect(`${base}?draftmode=confirm#utkastlage`);
      const outcome = await resolveAllDrafts(siteId, resolve, { userId: user.id, email: user.email, t });
      if (outcome.failed > 0) {
        refresh(siteId);
        redirect(`${base}?draftmode=failed#utkastlage`);
      }
    }
  }

  await db.update(sites).set({ draftMode: enabled, updatedAt: new Date() }).where(eq(sites.id, siteId));
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "sites.draft_mode",
    detail: enabled ? t("Slog på utkastläge", "Turned on draft mode") : t("Slog av utkastläge", "Turned off draft mode"),
  });
  refresh(siteId);
  redirect(`${base}?draftmode=${enabled ? "on" : "off"}#utkastlage`);
}
