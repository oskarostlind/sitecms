import { notFound, redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db, seoMeta } from "@/lib/db";
import { requireEntityView } from "@/lib/permissions/content-guard";
import { normalizeLocale } from "@/lib/i18n/locales";
import { isTranslationLocale } from "@/lib/i18n/locale-key";
import { isViewEntityType, loadEntity } from "@/lib/i18n/entities";
import { getSiteLocaleSettings } from "@/lib/i18n/store";
import { editorHref } from "@/lib/content/links";

/**
 * Den tidigare fristående översättningsredigeringen
 * (/oversattningar/redigera?locale=&type=&id=). Sedan integrationen (D)
 * översätts allt i enhetens egen redigeringsvy med språkväljaren
 * (`?locale=`), där utkast/publicera/historik gäller det valda språket.
 * Gamla länkar och bokmärken skickas dit; översikten /oversattningar finns kvar.
 */
export default async function EditTranslationPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string }>;
  searchParams: Promise<{ locale?: string; type?: string; id?: string; error?: string }>;
}) {
  const { siteId } = await params;
  // Fas 4: samma behörighet som enheten som översätts.
  const query = await searchParams;
  await requireEntityView(siteId, query.type, query.id);
  const { locale: rawLocale, type, id, error } = await searchParams;
  const base = `/admin/sites/${siteId}/oversattningar`;

  const settings = await getSiteLocaleSettings(siteId);
  if (!settings) notFound();
  const locale = normalizeLocale(rawLocale);
  if (!locale || !isTranslationLocale(settings, locale)) redirect(`${base}?error=locale`);
  if (!isViewEntityType(type) || !id) redirect(`${base}?locale=${locale}&error=not-found`);

  const entity = await loadEntity(siteId, type, id);
  if (!entity) redirect(`${base}?locale=${locale}&error=not-found`);

  let seoId: string | null = null;
  if (type === "seo") {
    const [row] = await db
      .select({ id: seoMeta.id })
      .from(seoMeta)
      .where(and(eq(seoMeta.siteId, siteId), eq(seoMeta.pageSlug, entity.entityId)))
      .limit(1);
    seoId = row?.id ?? null;
  }
  const href = editorHref(siteId, type, entity.entityId, { seoId, collectionKey: entity.collectionKey ?? null, locale });
  if (!href) redirect(`${base}?locale=${locale}&error=not-found`);
  redirect(error ? `${href}&error=${encodeURIComponent(error)}` : href);
}
