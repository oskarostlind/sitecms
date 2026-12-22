import Link from "next/link";
import { Languages } from "lucide-react";
import { cn } from "@/lib/cn";
import { localeLabel } from "@/lib/i18n/locales";
import { isDefaultLocale, toStoredLocale } from "@/lib/i18n/locale-key";
import type { LocaleSettings } from "@/lib/i18n/locales";
import { getT } from "@/lib/ui-lang-server";

/**
 * Språkväljaren överst i redigeringsvyerna (docs/RELEASE-1.0.md
 * "Integration" D). Visas bara när sajten har fler än ett språk. Vanliga
 * länkar (fungerar utan JS): `?locale=<kod>` för ett översättningsspråk,
 * utan parameter för standardspråket.
 *
 * data-testid: `locale-switcher`, `locale-option-<kod>` (aria-current på valt).
 */
export async function LocaleSwitcher({
  settings,
  current,
  hrefFor,
  className,
}: {
  settings: LocaleSettings;
  /** Valt språk (riktig kod). */
  current: string;
  /** Länk för ett språk: `null` = standardspråket. */
  hrefFor: (locale: string | null) => string;
  className?: string;
}) {
  if (settings.locales.length < 2) return null;
  const t = await getT();
  return (
    <nav aria-label={t("Språk", "Language")} data-testid="locale-switcher" className={cn("mb-6 flex flex-wrap items-center gap-2", className)}>
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-neutral-500">
        <Languages aria-hidden className="size-3.5" />
        {t("Språk", "Language")}
      </span>
      <ul className="flex flex-wrap gap-1 rounded-lg border border-neutral-200 bg-white p-1">
        {settings.locales.map((code) => {
          const isDefault = isDefaultLocale(toStoredLocale(settings, code));
          const active = code === current;
          return (
            <li key={code}>
              <Link
                href={hrefFor(isDefault ? null : code)}
                data-testid={`locale-option-${code}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50",
                  active ? "bg-brand-600 font-medium text-white" : "text-neutral-700 hover:bg-neutral-100",
                )}
              >
                {localeLabel(code, t.lang)}
                {isDefault ? <span className={cn("text-xs", active ? "text-white/80" : "text-neutral-500")}>{t("(standard)", "(default)")}</span> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Lägger till/tar bort `locale` i en sökväg (bevarar andra parametrar). */
export function withLocaleParam(path: string, locale: string | null): string {
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  if (locale) params.set("locale", locale);
  else params.delete("locale");
  const search = params.toString();
  return search ? `${pathname}?${search}` : pathname;
}
