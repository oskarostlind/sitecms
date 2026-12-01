/**
 * Språket i en redigeringsvy (`?locale=` på sida, inlägg, tjänster, SEO-rad
 * och post — docs/RELEASE-1.0.md "Integration" D). DB-läsning: sajtens språk.
 */
import { getSiteLocaleSettings } from "./store";
import { fromStoredLocale, isDefaultLocale, toStoredLocale } from "./locale-key";
import { siteLocaleSettings, type LocaleSettings } from "./locales";

export type EditorLocale = {
  settings: LocaleSettings;
  /** Valt språk (riktig kod). */
  code: string;
  /** Lagrad nyckel: '' = standardspråket. */
  stored: string;
  /** true = ett översättningsspråk är valt (visa översättningsredigeringen). */
  translation: boolean;
  /** Sajten har fler än ett språk (visa språkväljaren). */
  multiple: boolean;
};

/** Okänt eller borttaget språk → standardspråket (ingen felsida för en gammal länk). */
export async function resolveEditorLocale(siteId: string, requested: string | null | undefined): Promise<EditorLocale> {
  const settings = (await getSiteLocaleSettings(siteId)) ?? siteLocaleSettings({});
  const stored = toStoredLocale(settings, requested) ?? "";
  return {
    settings,
    code: fromStoredLocale(settings, stored),
    stored,
    translation: !isDefaultLocale(stored),
    multiple: settings.locales.length > 1,
  };
}
