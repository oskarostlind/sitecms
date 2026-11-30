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

/** Svenska namn för vanliga språk (språkdelen av koden). */
const LANGUAGE_NAMES: Record<string, string> = {
  sv: "svenska",
  en: "engelska",
  fi: "finska",
  no: "norska",
  nb: "norska (bokmål)",
  nn: "nynorska",
  da: "danska",
  is: "isländska",
  de: "tyska",
  fr: "franska",
  es: "spanska",
  it: "italienska",
  nl: "nederländska",
  pt: "portugisiska",
  pl: "polska",
  et: "estniska",
  lv: "lettiska",
  lt: "litauiska",
  ru: "ryska",
  uk: "ukrainska",
  cs: "tjeckiska",
  sk: "slovakiska",
  hu: "ungerska",
  ro: "rumänska",
  bg: "bulgariska",
  el: "grekiska",
  hr: "kroatiska",
  sr: "serbiska",
  bs: "bosniska",
  sl: "slovenska",
  sq: "albanska",
  tr: "turkiska",
  ar: "arabiska",
  fa: "persiska",
  ku: "kurdiska",
  so: "somaliska",
  ti: "tigrinja",
  am: "amhariska",
  he: "hebreiska",
  hi: "hindi",
  ur: "urdu",
  th: "thailändska",
  vi: "vietnamesiska",
  zh: "kinesiska",
  ja: "japanska",
  ko: "koreanska",
  se: "nordsamiska",
  smj: "lulesamiska",
  sma: "sydsamiska",
  fit: "meänkieli",
  yi: "jiddisch",
  rom: "romani",
};

/** Svenska namn för vanliga regioner. */
const REGION_NAMES: Record<string, string> = {
  SE: "Sverige",
  FI: "Finland",
  NO: "Norge",
  DK: "Danmark",
  US: "USA",
  GB: "Storbritannien",
  IE: "Irland",
  AU: "Australien",
  CA: "Kanada",
  DE: "Tyskland",
  AT: "Österrike",
  CH: "Schweiz",
  FR: "Frankrike",
  BE: "Belgien",
  ES: "Spanien",
  MX: "Mexiko",
  "419": "Latinamerika",
  PT: "Portugal",
  BR: "Brasilien",
  CN: "Kina",
  TW: "Taiwan",
  HK: "Hongkong",
};

const SCRIPT_NAMES: Record<string, string> = {
  Hans: "förenklad",
  Hant: "traditionell",
  Latn: "latinsk skrift",
  Cyrl: "kyrillisk skrift",
};

/**
 * Visningsnamn på svenska, t.ex. "engelska", "engelska (Storbritannien)",
 * "kinesiska (traditionell)". Okända koder visas som koden själv.
 */
export function localeDisplayName(code: string): string {
  const normalized = normalizeLocale(code);
  if (!normalized) return code;
  const [language, ...rest] = normalized.split("-");
  const base = LANGUAGE_NAMES[language];
  if (!base) return normalized;
  const extras = rest.map((part) => (part.length === 4 ? (SCRIPT_NAMES[part] ?? part) : (REGION_NAMES[part] ?? part)));
  return extras.length > 0 ? `${base} (${extras.join(", ")})` : base;
}

/** Visningsnamn med versal först — för rubriker och knappar. */
export function localeLabel(code: string): string {
  const name = localeDisplayName(code);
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

/** Svenska felmeddelanden för inställningssidan (`?error=<kod>`). */
export const LOCALE_ERROR_MESSAGES: Record<LocaleSettingsError, string> = {
  "locale-invalid": "Språkkoden ser inte giltig ut. Använd t.ex. en, de, en-GB eller pt-BR.",
  "locale-duplicate": "Det språket finns redan på sajten.",
  "locale-limit": `En sajt kan ha högst ${MAX_LOCALES} språk.`,
  "locale-default-missing": "Standardspråket måste vara ett av sajtens språk.",
  "locale-is-default": "Standardspråket kan inte tas bort. Byt standardspråk först.",
  "locale-not-found": "Språket finns inte på sajten.",
  "locale-default-has-translations":
    "Standardspråket kan inte bytas när det finns översättningar. Ta bort de andra språken (och deras översättningar) först.",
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
    return { kind: "error", message: `Ogiltig språkkod i ?locale. Sajtens språk: ${available}.` };
  }
  if (!settings.locales.includes(locale)) {
    return { kind: "error", message: `Språket "${locale}" finns inte på sajten. Sajtens språk: ${available}.` };
  }
  return { kind: "ok", locale, isDefault: locale === settings.defaultLocale, settings };
}
