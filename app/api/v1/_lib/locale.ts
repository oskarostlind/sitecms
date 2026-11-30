import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, sites } from "@/lib/db";
import { CONTENT_CACHE_HEADERS, type ApiSite } from "@/app/api/v1/_lib/auth";
import { resolveRequestedLocale, type LocaleSettings } from "@/lib/i18n/locales";

/**
 * `?locale=xx` på content/posts (docs/RELEASE-1.0.md Fas 3).
 *
 * Saknas parametern (eller är tom) returneras null UTAN databasfråga — då
 * ska svaret vara byte-identiskt med före Fas 3 (Järnregel 1). Annars läses
 * sajtens språk och koden kontrolleras: okänt/ogiltigt språk → 400 med
 * svensk feltext och `code: "locale_unknown"`.
 */
export type ApiLocale = {
  locale: string;
  isDefault: boolean;
  settings: LocaleSettings;
};

export type ApiLocaleResult = { ok: true; locale: ApiLocale | null } | { ok: false; response: Response };

export async function resolveApiLocale(site: ApiSite, request: Request | undefined): Promise<ApiLocaleResult> {
  const param = request ? new URL(request.url).searchParams.get("locale") : null;
  if (param === null || param.trim() === "") return { ok: true, locale: null };

  const [row] = await db
    .select({ defaultLocale: sites.defaultLocale, locales: sites.locales })
    .from(sites)
    .where(eq(sites.id, site.id))
    .limit(1);
  const resolved = resolveRequestedLocale(param, row ?? {});
  if (resolved.kind === "error") {
    return {
      ok: false,
      response: NextResponse.json({ error: resolved.message, code: "locale_unknown" }, { status: 400, headers: CONTENT_CACHE_HEADERS }),
    };
  }
  if (resolved.kind === "none") return { ok: true, locale: null };
  return { ok: true, locale: { locale: resolved.locale, isDefault: resolved.isDefault, settings: resolved.settings } };
}

/** De tre fälten som läggs SIST i svaret när ?locale anges. */
export function localeFields(locale: ApiLocale): { locale: string; locales: string[]; defaultLocale: string } {
  return { locale: locale.locale, locales: locale.settings.locales, defaultLocale: locale.settings.defaultLocale };
}
