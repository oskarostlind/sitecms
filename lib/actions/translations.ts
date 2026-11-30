"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireTranslationSave } from "@/lib/permissions/content-guard";
import { isViewEntityType } from "@/lib/i18n/entities";
import { saveTranslation } from "@/lib/i18n/save";

/**
 * Sparar en översättning från översättningsvyn
 * (/admin/sites/[siteId]/oversattningar/redigera). Kräver samma behörighet
 * som enheten som översätts och är stängt på en låst sajt
 * (requireTranslationSave, fas 4). Själva sparningen — språkkontroll, tenant-kontroll,
 * audit och revalidate-webhook — sker i lib/i18n/save.ts.
 */
export async function saveTranslationAction(
  siteId: string,
  locale: string,
  entityType: string,
  entityId: string,
  formData: FormData,
): Promise<void> {
  // Fas 4: samma behörighet som enheten som översätts (sidans slug, inlägg, tjänster, SEO) + billing.
  const { user } = await requireTranslationSave(siteId, entityType, entityId);
  const base = `/admin/sites/${siteId}/oversattningar`;
  if (!isViewEntityType(entityType)) redirect(`${base}?error=not-found`);

  const result = await saveTranslation({
    siteId,
    entityType,
    entityId,
    locale,
    user,
    read: (name) => {
      const value = formData.get(name);
      return typeof value === "string" ? value : null;
    },
  });

  if (!result.ok) {
    if (result.error === "locale" || result.error === "not-found") redirect(`${base}?error=${result.error}`);
    redirect(`${editPath(base, locale, entityType, entityId)}&error=${result.error}`);
  }

  revalidatePath(base);
  redirect(`${editPath(base, result.locale, entityType, entityId)}&saved=1`);
}

function editPath(base: string, locale: string, entityType: string, entityId: string): string {
  const query = new URLSearchParams({ locale, type: entityType, id: entityId });
  return `${base}/redigera?${query.toString()}`;
}
