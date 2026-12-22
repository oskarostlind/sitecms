"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTranslationSave } from "@/lib/permissions/content-guard";
import { hasPublishRight } from "@/lib/permissions/guard";
import { isViewEntityType } from "@/lib/i18n/entities";
import { saveTranslation } from "@/lib/i18n/save";
import { getT } from "@/lib/ui-lang-server";

/**
 * Sparar en översättning — från språkväljaren i redigeringsvyerna (sida,
 * inlägg, tjänster, SEO-rad, post) och från översättningsvyn. Kräver samma
 * behörighet som enheten som översätts och är stängt på en låst sajt
 * (requireTranslationSave, fas 4). Själva sparningen — språkkontroll,
 * tenant-kontroll, utkast eller publicering (+ revision), audit och
 * revalidate-webhook — sker i lib/i18n/save.ts.
 *
 * Formulärfält utöver översättningen: `baseRevisionId` (utkastets bas) och
 * `returnTo` (sökväg i panelen för sajten att gå tillbaka till; annat ignoreras).
 */
export async function saveTranslationAction(
  siteId: string,
  locale: string,
  entityType: string,
  entityId: string,
  formData: FormData,
): Promise<void> {
  // Fas 4: samma behörighet som enheten som översätts (sidans slug, inlägg, tjänster, SEO, postens samling) + billing.
  const access = await requireTranslationSave(siteId, entityType, entityId);
  const { user } = access;
  const base = `/admin/sites/${siteId}/oversattningar`;
  const returnTo = safeReturnTo(siteId, formData.get("returnTo"));
  if (!isViewEntityType(entityType)) redirect(`${base}?error=not-found`);

  const baseRevisionId = formData.get("baseRevisionId");
  const result = await saveTranslation({
    siteId,
    entityType,
    entityId,
    locale,
    user,
    t: await getT(),
    canPublish: hasPublishRight(access),
    baseRevisionId: typeof baseRevisionId === "string" && baseRevisionId ? baseRevisionId : null,
    read: (name) => {
      const value = formData.get(name);
      return typeof value === "string" ? value : null;
    },
  });

  if (!result.ok) {
    if (result.error === "locale" || result.error === "not-found") redirect(`${base}?error=${result.error}`);
    redirect(withParams(returnTo ?? editPath(base, locale, entityType, entityId), { error: result.error }));
  }

  revalidatePath(`/admin/sites/${siteId}`, "layout");
  const flash: Record<string, string> = result.mode === "draft" ? { translationdraft: "1" } : { translationsaved: "1" };
  redirect(withParams(returnTo ?? editPath(base, result.locale, entityType, entityId), flash));
}

function editPath(base: string, locale: string, entityType: string, entityId: string): string {
  const query = new URLSearchParams({ locale, type: entityType, id: entityId });
  return `${base}/redigera?${query.toString()}`;
}

/** Bara en sökväg i panelen för SAMMA sajt (ingen öppen redirect). */
function safeReturnTo(siteId: string, raw: FormDataEntryValue | null): string | null {
  if (typeof raw !== "string") return null;
  const prefix = `/admin/sites/${siteId}/`;
  if (!raw.startsWith(prefix) || raw.includes("//") || /[\\\u0000-\u001f]/.test(raw)) return null;
  return raw;
}

function withParams(path: string, params: Record<string, string>): string {
  const [pathname, query = ""] = path.split("?");
  const search = new URLSearchParams(query);
  for (const key of ["error", "translationsaved", "translationdraft", "saved"]) search.delete(key);
  for (const [key, value] of Object.entries(params)) search.set(key, value);
  return `${pathname}?${search.toString()}`;
}
