/**
 * ETT ställe där en översättning sparas (docs/RELEASE-1.0.md Fas 3 +
 * "Integration" C).
 *
 * Alla skrivvägar för översättningar går hit — översättningsvyn och
 * språkväljaren i redigeringsvyerna (lib/actions/translations.ts). Anroparen
 * har redan kontrollerat behörighet och billing (requireSiteWrite). Här
 * kontrolleras språket (ett av sajtens ICKE-standardspråk), att enheten hör
 * till sajten, datan byggs från formuläret och sparas via Fas 1:s
 * lib/content/store.ts med `locale` = språkkoden:
 *
 *   draft_mode av → content_translations + revision `direct` (atomiskt),
 *                   aktivitet `translations.save`, revalidate-webhook.
 *   draft_mode på → bara utkastet (content_drafts, locale = språkkoden).
 *                   Publicera/Schemalägg/Förkasta/Historik går via samma
 *                   actions som standardspråket (lib/actions/content.ts) och
 *                   skriver content_translations — aldrig live-tabellerna.
 *
 * Datan har samma form i utkast, revision och content_translations
 * (lib/i18n/shapes.ts).
 */
import { logActivity } from "@/lib/audit";
import { triggerSiteRevalidation } from "@/lib/revalidate";
import { getDraft, getDraftMode, saveEntity, type EntityRef } from "@/lib/content/store";
import { loadEntity, type ViewEntityType } from "./entities";
import { translationFromForm } from "./fields";
import { localeDisplayName, localeLabel, normalizeLocale } from "./locales";
import { translator, type T as Translate } from "../ui-lang";
import { isTranslationLocale } from "./locale-key";
import { TranslationDataError, type TranslationData } from "./shapes";
import { getSiteLocaleSettings, getTranslation } from "./store";

export type SaveTranslationInput<T extends ViewEntityType = ViewEntityType> = {
  siteId: string;
  entityType: T;
  entityId: string;
  locale: string;
  /** Läser ett formulärvärde per fältnamn (TranslatableField.name). */
  read: (name: string) => string | null;
  user: { id: string; email: string };
  /** Har användaren publiceringsrätt (lib/permissions/guard.ts hasPublishRight)? Utan den nollas en schemaläggning. */
  canPublish: boolean;
  /** Revisionen redigeraren laddades mot (utkastets bas, konfliktkontroll vid publicering). */
  baseRevisionId?: string | null;
  /** Den agerandes språk (aktivitetsloggens text). */
  t?: Translate;
};

export type SaveTranslationResult =
  | {
      ok: true;
      locale: string;
      data: TranslationData[ViewEntityType];
      /** "draft" = sparades som utkast, "direct" = publicerad direkt (+ revision). */
      mode: "draft" | "direct";
      /** Utkastläge: utkastets läge efteråt (null = utkastet blev likt det publicerade och togs bort). */
      draft?: { updatedAt: string; scheduledAt: string | null } | null;
    }
  | { ok: false; error: "locale" | "not-found" | "invalid" | "conflict" };

export async function saveTranslation(input: SaveTranslationInput): Promise<SaveTranslationResult> {
  const t = input.t ?? translator("sv");
  const settings = await getSiteLocaleSettings(input.siteId);
  const locale = normalizeLocale(input.locale);
  // Bara sajtens ANDRA språk — standardspråket redigeras i de vanliga vyerna (live-tabellerna).
  if (!settings || !locale || !isTranslationLocale(settings, locale)) {
    return { ok: false, error: "locale" };
  }

  const entity = await loadEntity(input.siteId, input.entityType, input.entityId, t);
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

  const ref: EntityRef = { siteId: input.siteId, type: input.entityType, entityId: entity.entityId, locale };
  const draftMode = await getDraftMode(input.siteId);
  const actor = { userId: input.user.id, email: input.user.email, t };
  let result: Awaited<ReturnType<typeof saveEntity>>;
  try {
    result = await saveEntity(ref, data as never, { draftMode, actor, canPublish: input.canPublish, baseRevisionId: input.baseRevisionId ?? null });
  } catch (err) {
    if (err instanceof TranslationDataError) return { ok: false, error: "invalid" };
    throw err;
  }
  if (!result.ok) return { ok: false, error: result.code === "not-found" ? "not-found" : result.code === "conflict" ? "conflict" : "invalid" };

  if (result.mode === "draft") {
    // content.draft_saved loggas av lib/content/store.ts (högst en per enhet och 10 min).
    return {
      ok: true,
      locale,
      data,
      mode: "draft",
      draft: result.draft ? { updatedAt: result.draft.updatedAt.toISOString(), scheduledAt: result.draft.scheduledAt?.toISOString() ?? null } : null,
    };
  }

  await logActivity({
    userId: input.user.id,
    userEmail: input.user.email,
    siteId: input.siteId,
    action: "translations.save",
    detail: t(
      `Sparade översättningen till ${localeLabel(locale).toLowerCase()} av ${describeEntity(input.entityType, entity.title, t)}`,
      `Saved the ${localeDisplayName(locale, "en")} translation of ${describeEntity(input.entityType, entity.title, t)}`,
    ),
  });
  await triggerSiteRevalidation(input.siteId);

  return { ok: true, locale, data, mode: "direct" };
}

/**
 * Formulärets startvärden på språket: utkastet om det finns (utkastläge),
 * annars den publicerade översättningen.
 */
export async function readTranslation<T extends ViewEntityType>(
  siteId: string,
  entityType: T,
  entityId: string,
  locale: string,
): Promise<TranslationData[T] | null> {
  const draft = await getDraft({ siteId, type: entityType, entityId, locale });
  if (draft?.data) return draft.data as unknown as TranslationData[T];
  return getTranslation(siteId, entityType, entityId, locale);
}

function describeEntity(entityType: ViewEntityType, title: string, t: Translate): string {
  switch (entityType) {
    case "page":
      return t(`sidan "${title}"`, `the page "${title}"`);
    case "post":
      return t(`inlägget "${title}"`, `the post "${title}"`);
    case "services":
      return t("tjänsterna", "the services");
    case "seo":
      return t(`SEO för ${title.replace(/^SEO: /, "")}`, `SEO for ${title.replace(/^SEO: /, "")}`);
    case "entry":
      return t(`posten "${title}"`, `the entry "${title}"`);
  }
}
