/**
 * Läsbara etiketter för trafikdimensionerna i panelen (docs/SEO-TRAFIK.md §2/§8).
 * Ren modul utan db-import.
 */

import { tx, type T, type UiLang, type UiText } from "@/lib/ui-lang";

const SOURCE_NAMES: Record<string, string> = {
  google: "Google",
  bing: "Bing",
  duckduckgo: "DuckDuckGo",
  ecosia: "Ecosia",
  yahoo: "Yahoo",
  startpage: "Startpage",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  instagram: "Instagram",
  x: "X (Twitter)",
  reddit: "Reddit",
  github: "GitHub",
  npm: "npm",
  "ai:chatgpt": "ChatGPT",
  "ai:perplexity": "Perplexity",
  "ai:claude": "Claude",
  "ai:gemini": "Gemini",
};

/** `direkt` → "Direkt", `utm:nyhetsbrev` → "nyhetsbrev (kampanj)", `ref:example.com` → "example.com", `ai:chatgpt` → "ChatGPT". */
export function sourceLabel(value: string, t: T): string {
  if (value === "direkt") return t("Direkt", "Direct");
  const named = SOURCE_NAMES[value];
  if (named) return named;
  if (value.startsWith("utm:")) return `${value.slice(4) || t("okänd", "unknown")} (${t("kampanj", "campaign")})`;
  if (value.startsWith("ref:")) return value.slice(4) || t("Okänd hänvisning", "Unknown referrer");
  if (value.startsWith("ai:")) {
    const name = value.slice(3);
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : t("AI-assistent", "AI assistant");
  }
  return value || t("Okänd", "Unknown");
}

function createRegionNames(lang: string) {
  try {
    return new Intl.DisplayNames([lang], { type: "region" });
  } catch {
    return null;
  }
}

const regionNames = { sv: createRegionNames("sv"), en: createRegionNames("en-GB") };

/** "SE" → "Sverige", "ZZ"/okänt → "Okänt". */
export function countryName(code: string, lang: UiLang = "sv"): string {
  const upper = (code || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper) || upper === "ZZ") return lang === "en" ? "Unknown" : "Okänt"; // ui-lang-ok
  try {
    const name = regionNames[lang]?.of(upper);
    return name && name !== upper ? name : upper;
  } catch {
    return upper;
  }
}

/** "SE" → 🇸🇪 via regional indicator symbols. Okänt → 🌐. */
export function countryFlag(code: string): string {
  const upper = (code || "").toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper) || upper === "ZZ") return "🌐";
  const base = 0x1f1e6 - 65;
  return String.fromCodePoint(base + upper.charCodeAt(0), base + upper.charCodeAt(1));
}

const DEVICE_NAMES: Record<string, UiText> = {
  mobile: tx("Mobil", "Mobile"),
  tablet: tx("Surfplatta", "Tablet"),
  desktop: tx("Dator", "Computer"),
};

/** `mobile` → "Mobil", `tablet` → "Surfplatta", `desktop` → "Dator". */
export function deviceLabel(value: string, t: T): string {
  const name = DEVICE_NAMES[value];
  return name ? t(name) : value || t("Okänd", "Unknown");
}

/** Sökväg: "/" → "/ (startsidan)", "/…" (överflöd) → "Övriga sidor". */
export function pathLabel(value: string, t: T): string {
  if (value === "/") return t("/ (startsidan)", "/ (home page)");
  if (value === "/…") return t("Övriga sidor", "Other pages");
  return value || "/";
}
