/**
 * Språket på 404-sidan. app/global-not-found.tsx renderas utanför route-grupperna
 * och ser inte sökvägen, så middleware.ts skickar med språket i en request-header:
 * "en" för /en och allt under /en, annars ingen header (svenska).
 *
 * Utan beroenden: importeras av middleware (Edge) och av 404-sidan.
 */
export const NOT_FOUND_LANG_HEADER = "x-sitecms-404-lang";

export type NotFoundLang = "sv" | "en";

/** "en" för /en och /en/…, annars "sv" (även /english, /enkel …). */
export function notFoundLangForPath(pathname: string): NotFoundLang {
  return pathname === "/en" || pathname.startsWith("/en/") ? "en" : "sv";
}

/** Headerns värde → språk. Allt utom "en" ger svenska. */
export function notFoundLangFromHeader(value: string | null | undefined): NotFoundLang {
  return value === "en" ? "en" : "sv";
}
