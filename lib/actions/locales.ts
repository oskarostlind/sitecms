"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, sites } from "@/lib/db";
import { requireSiteOwnerWrite } from "@/lib/billing/guard";
import { logActivity } from "@/lib/audit";
import { getT } from "@/lib/ui-lang-server";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import {
  addLocale,
  changeDefaultLocale,
  localeLabel,
  removeLocale,
  type LocaleSettings,
  type LocaleSettingsError,
} from "@/lib/i18n/locales";
import { deleteTranslationsForLocale, getSiteLocaleSettings, siteHasTranslations } from "@/lib/i18n/store";

/**
 * Sajtens språk (docs/RELEASE-1.0.md Fas 3), avsnittet "Språk" under
 * Inställningar. Bara ägare/admin, och stängt på en låst sajt
 * (requireSiteOwnerWrite, docs/BILLING.md). Fel → `?error=<kod>#sprak`
 * (LOCALE_ERROR_MESSAGES), lyckat → `?locale=added|removed|default#sprak`.
 */

function readString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function back(siteId: string, query: string): never {
  redirect(`/admin/sites/${siteId}/installningar?${query}#sprak`);
}

function fail(siteId: string, error: LocaleSettingsError): never {
  back(siteId, `error=${error}`);
}

async function loadSettings(siteId: string): Promise<LocaleSettings> {
  const settings = await getSiteLocaleSettings(siteId);
  if (!settings) redirect("/admin?error=forbidden");
  return settings;
}

async function saveSettings(siteId: string, settings: LocaleSettings): Promise<void> {
  await db
    .update(sites)
    .set({ defaultLocale: settings.defaultLocale, locales: settings.locales, updatedAt: new Date() })
    .where(eq(sites.id, siteId));
  // Menyn ("Översättningar" visas bara med fler än ett språk) läser sajten i layouten.
  revalidatePath(`/admin/sites/${siteId}`, "layout");
}

/** Lägger till ett språk (formulärfält `locale`, BCP-47). */
export async function addSiteLocale(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);
  const current = await loadSettings(siteId);
  const result = addLocale(current, readString(formData, "locale"));
  if (!result.ok) fail(siteId, result.error);

  const added = result.settings.locales[result.settings.locales.length - 1];
  await saveSettings(siteId, result.settings);
  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "site.locale_added",
    detail: t(
      `Lade till språket ${localeLabel(added).toLowerCase()} (${added})`,
      `Added the language ${localeLabel(added, "en")} (${added})`,
    ),
  });
  back(siteId, "locale=added");
}

/**
 * Tar bort ett språk och ALLA dess översättningar. Formuläret har en
 * bekräftelsedialog som anger hur många översättningar som försvinner, och
 * skickar `confirm=<kod>` — utan den görs ingenting (skydd mot felklick och
 * gamla formulär). Kundsajten får revalidate-webhooken.
 */
export async function removeSiteLocale(siteId: string, locale: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);
  const current = await loadSettings(siteId);
  const result = removeLocale(current, locale);
  if (!result.ok) fail(siteId, result.error);
  const removed = current.locales.find((code) => !result.settings.locales.includes(code))!;
  if (readString(formData, "confirm") !== removed) fail(siteId, "locale-not-found");

  await saveSettings(siteId, result.settings);
  const deleted = await deleteTranslationsForLocale(siteId, removed);
  const t = await getT();
  const noun = deleted === 1 ? t("översättning", "translation") : t("översättningar", "translations");
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "site.locale_removed",
    detail:
      deleted > 0
        ? t(
            `Tog bort språket ${localeLabel(removed).toLowerCase()} (${removed}) och ${deleted} ${noun}`,
            `Removed the language ${localeLabel(removed, "en")} (${removed}) and ${deleted} ${noun}`,
          )
        : t(
            `Tog bort språket ${localeLabel(removed).toLowerCase()} (${removed})`,
            `Removed the language ${localeLabel(removed, "en")} (${removed})`,
          ),
  });
  revalidatePath(`/admin/sites/${siteId}/oversattningar`);
  if (deleted > 0) await triggerSiteRevalidation(siteId);
  back(siteId, "locale=removed");
}

/**
 * Byter standardspråk (formulärfält `defaultLocale`). Inte tillåtet när
 * sajten har översättningar — standardspråkets text ligger i
 * live-tabellerna och skulle annars byta språk "under fötterna" på
 * översättningarna (förklaras i UI:t).
 */
export async function setSiteDefaultLocale(siteId: string, formData: FormData): Promise<void> {
  const user = await requireSiteOwnerWrite(siteId);
  const current = await loadSettings(siteId);
  const hasTranslations = await siteHasTranslations(siteId);
  const result = changeDefaultLocale(current, readString(formData, "defaultLocale"), hasTranslations ? 1 : 0);
  if (!result.ok) fail(siteId, result.error);
  if (result.settings.defaultLocale === current.defaultLocale) back(siteId, "locale=default");

  await saveSettings(siteId, result.settings);
  const t = await getT();
  await logActivity({
    userId: user.id,
    userEmail: user.email,
    siteId,
    action: "site.locale_default_changed",
    detail: t(
      `Bytte standardspråk från ${current.defaultLocale} till ${result.settings.defaultLocale}`,
      `Changed the default language from ${current.defaultLocale} to ${result.settings.defaultLocale}`,
    ),
  });
  back(siteId, "locale=default");
}
