/**
 * ETT ställe där en översättning sparas (docs/RELEASE-1.0.md Fas 3).
 *
 * Alla skrivvägar för översättningar går hit — i dag översättningsvyn
 * (lib/actions/translations.ts), efter integrationen även språkväljaren i
 * Fas 1:s redigeringsvyer. Anroparen har redan kontrollerat behörighet och
 * billing (requireSiteWrite). Här kontrolleras språket, att enheten hör till
 * sajten, datan saneras, raden skrivs, aktiviteten loggas och kundsajtens
 * revalidate-webhook skickas.
 *
 * INTEGRATION MED FAS 1 (utkast/publicering/historik): byt ut steget
 * "publish" nedan (markerat INTEGRATION) mot Fas 1:s motsvarighet:
 *   - sites.draft_mode = false → som i dag + skriv en content_revisions-rad
 *     (kind 'direct', locale = input.locale, data = `data`).
 *   - sites.draft_mode = true  → skriv content_drafts (locale = input.locale,
 *     data = `data`) i stället för content_translations; Fas 1:s Publicera
 *     anropar sedan publishTranslation() (= upsert + revalidate) för
 *     icke-standardspråk och live-tabellerna för standardspråket.
 * Datan har redan samma form som Fas 1:s utkast/revisioner (lib/i18n/shapes.ts).
 */
import { logActivity } from "@/lib/audit";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { loadEntity, type ViewEntityType } from "./entities";
import { translationFromForm } from "./fields";
import { localeLabel, normalizeLocale } from "./locales";
import { isTranslationLocale } from "./locale-key";
import { TranslationDataError, type TranslationData } from "./shapes";
import { getSiteLocaleSettings, getTranslation, upsertTranslation } from "./store";

export type SaveTranslationInput<T extends ViewEntityType = ViewEntityType> = {
  siteId: string;
  entityType: T;
  entityId: string;
  locale: string;
  /** Läser ett formulärvärde per fältnamn (TranslatableField.name). */
  read: (name: string) => string | null;
  user: { id: string; email: string };
};

export type SaveTranslationResult =
  | { ok: true; locale: string; data: TranslationData[ViewEntityType] }
  | { ok: false; error: "locale" | "not-found" | "invalid" };

export async function saveTranslation(input: SaveTranslationInput): Promise<SaveTranslationResult> {
  const settings = await getSiteLocaleSettings(input.siteId);
  const locale = normalizeLocale(input.locale);
  // Bara sajtens ANDRA språk — standardspråket redigeras i de vanliga vyerna (live-tabellerna).
  if (!settings || !locale || !isTranslationLocale(settings, locale)) {
    return { ok: false, error: "locale" };
  }

  const entity = await loadEntity(input.siteId, input.entityType, input.entityId);
  if (!entity) return { ok: false, error: "not-found" };

  // Fälten byggs från standardspråkets innehåll just nu: okända formulärnamn ignoreras.
  const fields = entity.fields(null);
  let data: TranslationData[ViewEntityType];
  try {
    data = translationFromForm(input.entityType, fields, input.read);
  } catch (err) {
    if (err instanceof TranslationDataError) return { ok: false, error: "invalid" };
    throw err;
  }

  try {
    await publishTranslation(input.siteId, input.entityType, entity.entityId, locale, data, input.user.id);
  } catch (err) {
    if (err instanceof TranslationDataError) return { ok: false, error: "invalid" };
    throw err;
  }

  await logActivity({
    userId: input.user.id,
    userEmail: input.user.email,
    siteId: input.siteId,
    action: "translations.save",
    detail: `Sparade översättningen till ${localeLabel(locale).toLowerCase()} av ${describeEntity(input.entityType, entity.title)}`,
  });

  return { ok: true, locale, data };
}

/**
 * INTEGRATION: publicera en översättning (skriv live + webhook). Fas 1:s
 * Publicera/schemalagd publicering för icke-standardspråk ska anropa just
 * den här funktionen, så att revalidate alltid skickas.
 */
export async function publishTranslation<T extends ViewEntityType>(
  siteId: string,
  entityType: T,
  entityId: string,
  locale: string,
  data: TranslationData[T],
  userId: string | null,
): Promise<void> {
  await upsertTranslation(siteId, entityType, entityId, locale, data, userId);
  await triggerSiteRevalidation(siteId);
}

/** Nuvarande översättning (för formulärets startvärden). */
export async function readTranslation<T extends ViewEntityType>(siteId: string, entityType: T, entityId: string, locale: string) {
  return getTranslation(siteId, entityType, entityId, locale);
}

function describeEntity(entityType: ViewEntityType, title: string): string {
  switch (entityType) {
    case "page":
      return `sidan "${title}"`;
    case "post":
      return `inlägget "${title}"`;
    case "services":
      return "tjänsterna";
    case "seo":
      return `SEO för ${title.replace(/^SEO: /, "")}`;
  }
}
