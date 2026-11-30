/**
 * Hur språket LAGRAS i `content_drafts.locale`, `content_revisions.locale` och
 * `publish_requests.locale` (arkitektbeslut 2026-11-30, docs/RELEASE-1.0.md
 * "Integration"):
 *
 *   ''        standardspråket — ALLTID tom sträng, aldrig sajtens faktiska
 *             kod. Då betyder ett utkast/en revision samma sak även om ägaren
 *             senare byter standardspråk, och live-tabellerna är sanningen.
 *   'en' …    ett översättningsspråk (samma kod som `content_translations.locale`).
 *
 * All kod som går från ett språk i URL/formulär/API till en lagrad nyckel (och
 * tillbaka) använder funktionerna här. Ingen annan kod jämför mot 'sv' eller
 * mot sajtens standardspråk direkt. Ren modul — inga DB-importer.
 */
import { normalizeLocale, siteLocaleSettings, type LocaleSettings } from "./locales";

/** Lagrad nyckel för standardspråket. */
export const DEFAULT_LOCALE_KEY = "";

type LocaleSite = { defaultLocale?: string | null; locales?: readonly string[] | null } | LocaleSettings;

/** Är den lagrade nyckeln standardspråket? (`''`, null och undefined räknas som standardspråket) */
export function isDefaultLocale(stored: string | null | undefined): boolean {
  return stored === null || stored === undefined || stored === DEFAULT_LOCALE_KEY;
}

/**
 * Begärt språk (kod från URL, formulär eller API; tomt = standardspråket) →
 * lagrad nyckel. `''` för standardspråket, den kanoniska koden för ett av
 * sajtens andra språk, `null` när språket inte finns på sajten.
 */
export function toStoredLocale(site: LocaleSite, requested: string | null | undefined): string | null {
  if (requested === null || requested === undefined || requested.trim() === "") return DEFAULT_LOCALE_KEY;
  const settings = siteLocaleSettings(site);
  const code = normalizeLocale(requested);
  if (!code || !settings.locales.includes(code)) return null;
  return code === settings.defaultLocale ? DEFAULT_LOCALE_KEY : code;
}

/** Lagrad nyckel → riktig språkkod (för visning, länkar och API-svar). */
export function fromStoredLocale(site: LocaleSite, stored: string | null | undefined): string {
  return isDefaultLocale(stored) ? siteLocaleSettings(site).defaultLocale : (stored as string);
}

/** Sajtens översättningsspråk (alla utom standardspråket), i sajtens ordning. */
export function translationLocales(site: LocaleSite): string[] {
  const settings = siteLocaleSettings(site);
  return settings.locales.filter((code) => toStoredLocale(settings, code) !== DEFAULT_LOCALE_KEY);
}

/** Är koden ett av sajtens översättningsspråk (inte standardspråket)? */
export function isTranslationLocale(site: LocaleSite, code: string | null | undefined): boolean {
  const stored = toStoredLocale(site, code);
  return stored !== null && !isDefaultLocale(stored);
}
