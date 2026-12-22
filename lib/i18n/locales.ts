/**
 * Språkkoder för flera språk (docs/RELEASE-1.0.md Fas 3). Ren modul — inga
 * DB-importer — så den kan användas i API, server actions, klientkomponenter
 * och tester.
 *
 * Vi stöder en delmängd av BCP-47 som räcker för webbsajter:
 *   språk (2–3 bokstäver)  [-skript (4 bokstäver)]  [-region (2 bokstäver eller 3 siffror)]
 * t.ex. `sv`, `en`, `en-GB`, `pt-BR`, `zh-Hant`, `es-419`, `smj`.
 * Kanonisk form: språk gemener, skript Versal+gemener, region versaler.
 * `_` godtas som avskiljare (en_us → en-US). Varianter/tillägg (x-…, -u-…)
 * godtas inte — de behövs inte för en sajts språkväljare.
 */

import { translator, tx, type UiLang, type UiText } from "../ui-lang";

/** Högst så många språk per sajt (inklusive standardspråket). */
export const MAX_LOCALES = 10;

/** Standardspråket för nya och befintliga sajter (migration 0015). */
export const DEFAULT_LOCALE = "sv";

const LOCALE_PATTERN = /^([a-z]{2,3})(?:-([a-z]{4}))?(?:-([a-z]{2}|[0-9]{3}))?$/;

/** Kanonisk BCP-47-kod, eller null om koden inte är giltig. */
export function normalizeLocale(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const raw = input.trim().replace(/_/g, "-").toLowerCase();
  if (!raw || raw.length > 16) return null;
  const match = LOCALE_PATTERN.exec(raw);
  if (!match) return null;
  const [, language, script, region] = match;
  let code = language;
  if (script) code += `-${script[0].toUpperCase()}${script.slice(1)}`;
  if (region) code += `-${region.toUpperCase()}`;
  return code;
}

/** Namn på vanliga språk (språkdelen av koden). */
const LANGUAGE_NAMES: Record<string, UiText> = {
  sv: tx("svenska", "Swedish"),
  en: tx("engelska", "English"),
  fi: tx("finska", "Finnish"),
  no: tx("norska", "Norwegian"),
  nb: tx("norska (bokmål)", "Norwegian (Bokmål)"),
  nn: tx("nynorska", "Norwegian Nynorsk"),
  da: tx("danska", "Danish"),
  is: tx("isländska", "Icelandic"),
  de: tx("tyska", "German"),
  fr: tx("franska", "French"),
  es: tx("spanska", "Spanish"),
  it: tx("italienska", "Italian"),
  nl: tx("nederländska", "Dutch"),
  pt: tx("portugisiska", "Portuguese"),
  pl: tx("polska", "Polish"),
  et: tx("estniska", "Estonian"),
  lv: tx("lettiska", "Latvian"),
  lt: tx("litauiska", "Lithuanian"),
  ru: tx("ryska", "Russian"),
  uk: tx("ukrainska", "Ukrainian"),
  cs: tx("tjeckiska", "Czech"),
  sk: tx("slovakiska", "Slovak"),
  hu: tx("ungerska", "Hungarian"),
  ro: tx("rumänska", "Romanian"),
  bg: tx("bulgariska", "Bulgarian"),
  el: tx("grekiska", "Greek"),
  hr: tx("kroatiska", "Croatian"),
  sr: tx("serbiska", "Serbian"),
  bs: tx("bosniska", "Bosnian"),
  sl: tx("slovenska", "Slovenian"),
  sq: tx("albanska", "Albanian"),
  tr: tx("turkiska", "Turkish"),
  ar: tx("arabiska", "Arabic"),
  fa: tx("persiska", "Persian"),
  ku: tx("kurdiska", "Kurdish"),
  so: tx("somaliska", "Somali"),
  ti: tx("tigrinja", "Tigrinya"),
  am: tx("amhariska", "Amharic"),
  he: tx("hebreiska", "Hebrew"),
  hi: tx("hindi", "Hindi"),
  ur: tx("urdu", "Urdu"),
  th: tx("thailändska", "Thai"),
  vi: tx("vietnamesiska", "Vietnamese"),
  zh: tx("kinesiska", "Chinese"),
  ja: tx("japanska", "Japanese"),
  ko: tx("koreanska", "Korean"),
  se: tx("nordsamiska", "Northern Sami"),
  smj: tx("lulesamiska", "Lule Sami"),
  sma: tx("sydsamiska", "Southern Sami"),
  fit: tx("meänkieli", "Meänkieli"),
  yi: tx("jiddisch", "Yiddish"),
  rom: tx("romani", "Romani"),
};

/** Namn på vanliga regioner. */
const REGION_NAMES: Record<string, UiText> = {
  SE: tx("Sverige", "Sweden"),
  FI: tx("Finland", "Finland"),
  NO: tx("Norge", "Norway"),
  DK: tx("Danmark", "Denmark"),
  US: tx("USA", "United States"),
  GB: tx("Storbritannien", "United Kingdom"),
  IE: tx("Irland", "Ireland"),
  AU: tx("Australien", "Australia"),
  CA: tx("Kanada", "Canada"),
  DE: tx("Tyskland", "Germany"),
  AT: tx("Österrike", "Austria"),
  CH: tx("Schweiz", "Switzerland"),
  FR: tx("Frankrike", "France"),
  BE: tx("Belgien", "Belgium"),
  ES: tx("Spanien", "Spain"),
  MX: tx("Mexiko", "Mexico"),
  "419": tx("Latinamerika", "Latin America"),
  PT: tx("Portugal", "Portugal"),
  BR: tx("Brasilien", "Brazil"),
  CN: tx("Kina", "China"),
  TW: tx("Taiwan", "Taiwan"),
  HK: tx("Hongkong", "Hong Kong"),
};

const SCRIPT_NAMES: Record<string, UiText> = {
  Hans: tx("förenklad", "Simplified"),
  Hant: tx("traditionell", "Traditional"),
  Latn: tx("latinsk skrift", "Latin script"),
  Cyrl: tx("kyrillisk skrift", "Cyrillic script"),
};

/**
 * Visningsnamn på panelens språk (standard svenska), t.ex. "engelska",
 * "engelska (Storbritannien)", "kinesiska (traditionell)". Okända koder visas som koden själv.
 */
export function localeDisplayName(code: string, lang: UiLang = "sv"): string {
  const t = translator(lang);
  const normalized = normalizeLocale(code);
  if (!normalized) return code;
  const [language, ...rest] = normalized.split("-");
  const base = LANGUAGE_NAMES[language];
  if (!base) return normalized;
  const extras = rest.map((part) => {
    const name = part.length === 4 ? SCRIPT_NAMES[part] : REGION_NAMES[part];
    return name ? t(name) : part;
  });
  return extras.length > 0 ? `${t(base)} (${extras.join(", ")})` : t(base);
}

/** Visningsnamn med versal först — för rubriker och knappar. */
export function localeLabel(code: string, lang: UiLang = "sv"): string {
  const name = localeDisplayName(code, lang);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** Förslag i "Lägg till språk" (vanligast först). */
export const SUGGESTED_LOCALES = ["en", "fi", "no", "da", "de", "fr", "es", "ar", "so", "se", "smj", "fit"] as const;

// ---------------------------------------------------------------------------
// Sajtens språkinställning
// ---------------------------------------------------------------------------

export type LocaleSettings = { defaultLocale: string; locales: string[] };

export type LocaleSettingsError =
  | "locale-invalid"
  | "locale-duplicate"
  | "locale-limit"
  | "locale-default-missing"
  | "locale-is-default"
  | "locale-not-found"
  | "locale-default-has-translations";

/** Felmeddelanden för inställningssidan (`?error=<kod>`). */
export const LOCALE_ERROR_MESSAGES: Record<LocaleSettingsError, UiText> = {
  "locale-invalid": tx(
    "Språkkoden ser inte giltig ut. Använd t.ex. en, de, en-GB eller pt-BR.",
    "That language code doesn’t look valid. Use, for example, en, de, en-GB or pt-BR.",
  ),
  "locale-duplicate": tx("Det språket finns redan på sajten.", "The site already has that language."),
  "locale-limit": tx(`En sajt kan ha högst ${MAX_LOCALES} språk.`, `A site can have at most ${MAX_LOCALES} languages.`),
  "locale-default-missing": tx("Standardspråket måste vara ett av sajtens språk.", "The default language must be one of the site’s languages."),
  "locale-is-default": tx(
    "Standardspråket kan inte tas bort. Byt standardspråk först.",
    "The default language can’t be removed. Change the default language first.",
  ),
  "locale-not-found": tx("Språket finns inte på sajten.", "The site doesn’t have that language."),
  "locale-default-has-translations": tx(
    "Standardspråket kan inte bytas när det finns översättningar. Ta bort de andra språken (och deras översättningar) först.",
    "The default language can’t be changed while there are translations. Remove the other languages (and their translations) first.",
  ),
};

export type LocaleResult = { ok: true; settings: LocaleSettings } | { ok: false; error: LocaleSettingsError };

/**
 * Normaliserar det som ligger i databasen (eller kommer från ett formulär):
 * giltiga koder, inga dubbletter, standardspråket först om det saknades.
 * Ogiltiga koder i listan tas bort i stället för att ge fel — en trasig rad
 * ska aldrig fälla API:t. Ogiltigt standardspråk → DEFAULT_LOCALE.
 */
export function siteLocaleSettings(site: { defaultLocale?: string | null; locales?: readonly string[] | null }): LocaleSettings {
  const defaultLocale = normalizeLocale(site.defaultLocale) ?? DEFAULT_LOCALE;
  const locales: string[] = [];
  for (const raw of site.locales ?? []) {
    const code = normalizeLocale(raw);
    if (code && !locales.includes(code)) locales.push(code);
  }
  if (!locales.includes(defaultLocale)) locales.unshift(defaultLocale);
  return { defaultLocale, locales: locales.slice(0, Math.max(MAX_LOCALES, 1)) };
}

/** Kontrollerar en hel inställning (t.ex. från ett formulär). */
export function validateLocaleSettings(input: { defaultLocale: unknown; locales: readonly unknown[] }): LocaleResult {
  const defaultLocale = normalizeLocale(input.defaultLocale);
  if (!defaultLocale) return { ok: false, error: "locale-invalid" };
  const locales: string[] = [];
  for (const raw of input.locales) {
    const code = normalizeLocale(raw);
    if (!code) return { ok: false, error: "locale-invalid" };
    if (locales.includes(code)) return { ok: false, error: "locale-duplicate" };
    locales.push(code);
  }
  if (locales.length > MAX_LOCALES) return { ok: false, error: "locale-limit" };
  if (!locales.includes(defaultLocale)) return { ok: false, error: "locale-default-missing" };
  return { ok: true, settings: { defaultLocale, locales } };
}

/** Lägger till ett språk sist i listan. */
export function addLocale(current: LocaleSettings, code: unknown): LocaleResult {
  const locale = normalizeLocale(code);
  if (!locale) return { ok: false, error: "locale-invalid" };
  if (current.locales.includes(locale)) return { ok: false, error: "locale-duplicate" };
  if (current.locales.length >= MAX_LOCALES) return { ok: false, error: "locale-limit" };
  return { ok: true, settings: { defaultLocale: current.defaultLocale, locales: [...current.locales, locale] } };
}

/** Tar bort ett språk. Standardspråket kan inte tas bort. */
export function removeLocale(current: LocaleSettings, code: unknown): LocaleResult {
  const locale = normalizeLocale(code);
  if (!locale || !current.locales.includes(locale)) return { ok: false, error: "locale-not-found" };
  if (locale === current.defaultLocale) return { ok: false, error: "locale-is-default" };
  return { ok: true, settings: { defaultLocale: current.defaultLocale, locales: current.locales.filter((l) => l !== locale) } };
}

/**
 * Byter standardspråk. Bara tillåtet när sajten saknar översättningar:
 * standardspråkets text ligger i live-tabellerna, så ett byte skulle annars
 * göra den gamla standardtexten till "det nya språket" och översättningarna
 * till det nya standardspråket skulle hamna fel.
 */
export function changeDefaultLocale(current: LocaleSettings, code: unknown, translationCount: number): LocaleResult {
  const locale = normalizeLocale(code);
  if (!locale || !current.locales.includes(locale)) return { ok: false, error: "locale-default-missing" };
  if (locale === current.defaultLocale) return { ok: true, settings: current };
  if (translationCount > 0) return { ok: false, error: "locale-default-has-translations" };
  // Standardspråket först i listan, övriga i samma ordning.
  return { ok: true, settings: { defaultLocale: locale, locales: [locale, ...current.locales.filter((l) => l !== locale)] } };
}

/** Har sajten fler än ett språk? (styr menyraden "Översättningar"). */
export function hasMultipleLocales(site: { defaultLocale?: string | null; locales?: readonly string[] | null }): boolean {
  return siteLocaleSettings(site).locales.length > 1;
}

// ---------------------------------------------------------------------------
// ?locale= i API:t
// ---------------------------------------------------------------------------

export type RequestedLocale =
  | { kind: "none" }
  | { kind: "ok"; locale: string; isDefault: boolean; settings: LocaleSettings }
  | { kind: "error"; message: string };

/**
 * Tolkar `?locale=` mot sajtens språk. Saknad eller tom parameter → "none"
 * (svaret ska då vara exakt som före Fas 3). Okänd eller ogiltig kod → error
 * med svensk feltext (400 i API:t).
 */
export function resolveRequestedLocale(
  param: string | null | undefined,
  site: { defaultLocale?: string | null; locales?: readonly string[] | null },
): RequestedLocale {
  if (param === null || param === undefined || param.trim() === "") return { kind: "none" };
  const settings = siteLocaleSettings(site);
  const available = settings.locales.join(", ");
  const locale = normalizeLocale(param);
  if (!locale) {
    // ui-lang-ok: svar i API:t
    return { kind: "error", message: `Ogiltig språkkod i ?locale. Sajtens språk: ${available}.` };
  }
  if (!settings.locales.includes(locale)) {
    // ui-lang-ok: svar i API:t
    return { kind: "error", message: `Språket "${locale}" finns inte på sajten. Sajtens språk: ${available}.` };
  }
  return { kind: "ok", locale, isDefault: locale === settings.defaultLocale, settings };
}
