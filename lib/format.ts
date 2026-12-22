import type { UiLang } from "./ui-lang";

/**
 * Datum- och namnformatering för panelen (Europe/Stockholm). Språket är sista
 * argumentet (`t.lang`), standard svenska.
 * Datumfunktionerna tar `Date | string | null | undefined` och returnerar
 * "Aldrig" när värdet saknas eller är ogiltigt.
 */

type DateInput = Date | string | null | undefined;

const LOCALES: Record<UiLang, string> = { sv: "sv-SE", en: "en-GB" };
const TIME_ZONE = "Europe/Stockholm";
const NEVER: Record<UiLang, string> = { sv: "Aldrig", en: "Never" };

function perLang<F>(create: (locale: string) => F): Record<UiLang, F> {
  return { sv: create(LOCALES.sv), en: create(LOCALES.en) };
}

function toDate(value: DateInput): Date | null {
  if (value === null || value === undefined || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

const dateFormatter = perLang((locale) => new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: TIME_ZONE,
}));

const dateTimeFormatter = perLang((locale) => new Intl.DateTimeFormat(locale, {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
}));

const timeFormatter = perLang((locale) => new Intl.DateTimeFormat(locale, {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: TIME_ZONE,
}));

const dayKeyFormatter = new Intl.DateTimeFormat("en-CA", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  timeZone: TIME_ZONE,
});

/** "3 mars 2026" */
export function formatDate(value: DateInput, lang: UiLang = "sv"): string {
  const date = toDate(value);
  return date ? dateFormatter[lang].format(date) : NEVER[lang];
}

/** "3 mars 2026 14:32" */
export function formatDateTime(value: DateInput, lang: UiLang = "sv"): string {
  const date = toDate(value);
  return date ? dateTimeFormatter[lang].format(date).replace(" kl. ", " ") : NEVER[lang];
}

/** Kalenderdag (YYYY-MM-DD) i svensk tid – för att avgöra "i går". */
function dayKey(date: Date): string {
  return dayKeyFormatter.format(date);
}

/**
 * "nyss", "för 5 min sedan", "för 2 timmar sedan", "i går 14:32",
 * annars `formatDate`. Datum i framtiden visas som fullt datum.
 */
export function relativeTime(value: DateInput, now: Date = new Date(), lang: UiLang = "sv"): string {
  const date = toDate(value);
  if (!date) return NEVER[lang];

  const diffMs = now.getTime() - date.getTime();
  const en = lang === "en";
  const justNow = en ? "just now" : "nyss";
  if (diffMs < 0) {
    // Liten klockskillnad mellan server och klient → "nyss".
    return diffMs > -60_000 ? justNow : formatDate(date, lang);
  }

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return justNow;
  if (minutes < 60) return en ? `${minutes} min ago` : `för ${minutes} min sedan`;

  const today = dayKey(now);
  const yesterday = dayKey(new Date(now.getTime() - 24 * 60 * 60 * 1000));
  const key = dayKey(date);

  const hours = Math.floor(minutes / 60);
  if (key === today) {
    if (en) return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
    return hours === 1 ? "för 1 timme sedan" : `för ${hours} timmar sedan`;
  }
  if (key === yesterday) return `${en ? "yesterday" : "i går"} ${timeFormatter[lang].format(date)}`;

  return formatDate(date, lang);
}

const numberFormatter = perLang((locale) => new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }));

/** 12345 → "12 345" (sv-SE, mellanslag som tusentalsavgränsare). Ogiltigt → "0". */
export function formatNumber(value: number | null | undefined, lang: UiLang = "sv"): string {
  return Number.isFinite(value) ? numberFormatter[lang].format(value as number) : "0";
}

/**
 * Förändring mot föregående period: "+12 %", "−3 %", "±0 %". Returnerar null
 * när föregående värde är 0 (ingen jämförelse möjlig – visa "–" i gränssnittet).
 */
export function formatPercentChange(current: number, previous: number, lang: UiLang = "sv"): string | null {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return null;
  const change = Math.round(((current - previous) / previous) * 100);
  const percent = lang === "en" ? "%" : " %";
  if (change === 0) return `±0${percent}`;
  return change > 0 ? `+${change}${percent}` : `−${Math.abs(change)}${percent}`;
}

/** "Anna-Karin Svensson" → "AS", "info@firma.se" → "IN", "" → "?" */
export function initials(name: string | null | undefined): string {
  const cleaned = (name ?? "").trim();
  if (!cleaned) return "?";
  const base = cleaned.includes("@") ? cleaned.split("@")[0] : cleaned;
  const parts = base.split(/[\s._-]+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
