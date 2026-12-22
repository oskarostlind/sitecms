import type { QuoteCustomerType, QuoteStatus } from "@/lib/db/schema";
import { tx, type T, type UiLang, type UiText } from "@/lib/ui-lang";

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, UiText> = {
  ny: tx("Ny", "New"),
  besvarad: tx("Besvarad", "Answered"),
  arkiverad: tx("Arkiverad", "Archived"),
};

export const QUOTE_STATUS_CLASS: Record<QuoteStatus, string> = {
  ny: "bg-amber-100 text-amber-800",
  besvarad: "bg-green-100 text-green-800",
  arkiverad: "bg-neutral-200 text-neutral-600",
};

export const QUOTE_CUSTOMER_TYPE_LABEL: Record<QuoteCustomerType, UiText> = {
  privat: tx("Privat", "Private"),
  foretag: tx("Företag", "Business"),
};

/** "Ja" / "Nej" / "–" for the optional ROT flag. */
export function formatRot(rot: boolean | null | undefined, t: T): string {
  return rot === true ? t("Ja", "Yes") : rot === false ? t("Nej", "No") : "–";
}

/** "Luleå (972 31)", "Luleå", "972 31" or "" depending on what was given. */
export function formatPlace(location: string | null, postalCode: string | null): string {
  if (location && postalCode) return `${location} (${postalCode})`;
  return location || postalCode || "";
}

export function formatFileSize(bytes: number, lang: UiLang = "sv"): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} kB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", lang === "en" ? "." : ",")} MB`;
}

export function formatDateTime(date: Date | string, lang: UiLang = "sv"): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat(lang === "en" ? "en-GB" : "sv-SE", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Europe/Stockholm",
  }).format(d);
}
