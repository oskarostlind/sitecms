import Link from "next/link";
import { Languages } from "lucide-react";
import { addSiteLocale, removeSiteLocale, setSiteDefaultLocale } from "@/lib/actions/locales";
import {
  LOCALE_ERROR_MESSAGES,
  MAX_LOCALES,
  SUGGESTED_LOCALES,
  localeLabel,
  type LocaleSettings,
  type LocaleSettingsError,
} from "@/lib/i18n/locales";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { isDefaultLocale, toStoredLocale } from "@/lib/i18n/locale-key";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  Select,
  SubmitButton,
} from "@/components/ui";
import { tx, type UiText } from "@/lib/ui-lang";
import { getT } from "@/lib/ui-lang-server";

export type LocaleSettingsCardProps = {
  siteId: string;
  settings: LocaleSettings;
  /** Antal översättningsrader per språk (för bekräftelsetexten). */
  translationCounts: Map<string, number>;
  /** `?error=` från inställningssidan — bara locale-*-koder visas här. */
  error?: string;
  /** `?locale=added|removed|default`. */
  flash?: string;
};

const FLASH_TEXT: Record<string, UiText> = {
  added: tx("Språket har lagts till. Översätt innehållet under Översättningar.", "The language has been added. Translate the content under Translations."),
  removed: tx("Språket har tagits bort.", "The language has been removed."),
  default: tx("Standardspråket har sparats.", "The default language has been saved."),
};

/** Är `error` en av språkavsnittets felkoder? */
export function isLocaleError(error: string | undefined): error is LocaleSettingsError {
  return Boolean(error && error in LOCALE_ERROR_MESSAGES);
}

/**
 * Avsnittet "Språk" på inställningssidan (docs/RELEASE-1.0.md Fas 3): lägg
 * till/ta bort språk och välj standardspråk. Ägare/admin (sidan är redan
 * ägarskyddad); skrivningarna går genom requireSiteOwnerWrite.
 */
export async function LocaleSettingsCard({ siteId, settings, translationCounts, error, flash }: LocaleSettingsCardProps) {
  const t = await getT();
  const totalTranslations = [...translationCounts.values()].reduce((sum, n) => sum + n, 0);
  const canChangeDefault = totalTranslations === 0;
  const atLimit = settings.locales.length >= MAX_LOCALES;
  const suggestions = SUGGESTED_LOCALES.filter((code) => !settings.locales.includes(code));

  return (
    <Card id="sprak" data-testid="locale-settings">
      <CardHeader>
        <CardTitle>{t("Språk", "Languages")}</CardTitle>
        <CardDescription>
          {t(
            "Sajtens språk. Standardspråket är det du redigerar under Sidor, Inlägg, Tjänster och SEO. Andra språk översätts under",
            "The site's languages. The default language is the one you edit under Pages, Posts, Services and SEO. Other languages are translated under",
          )}{" "}
          {settings.locales.length > 1 ? (
            <Link href={`/admin/sites/${siteId}/oversattningar`} className="text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline">
              {t("Översättningar", "Translations")}
            </Link>
          ) : (
            t("Översättningar", "Translations")
          )}{" "}
          {t("— saknas en översättning visar sajten standardspråkets text.", "— if a translation is missing, the site shows the default language text.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {isLocaleError(error) ? <Alert tone="danger">{t(LOCALE_ERROR_MESSAGES[error])}</Alert> : null}
        {flash && FLASH_TEXT[flash] ? <Alert tone="success">{t(FLASH_TEXT[flash])}</Alert> : null}

        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200" data-testid="locale-list">
          {settings.locales.map((code) => {
            const isDefault = isDefaultLocale(toStoredLocale(settings, code));
            const count = translationCounts.get(code) ?? 0;
            return (
              <li key={code} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid={`locale-row-${code}`}>
                <div className="flex min-w-0 items-center gap-2">
                  <Languages aria-hidden className="size-4 shrink-0 text-neutral-400" />
                  <span className="text-sm font-medium text-neutral-900">{localeLabel(code, t.lang)}</span>
                  <code className="font-mono text-xs text-neutral-500">{code}</code>
                  {isDefault ? <Badge tone="brand">{t("Standardspråk", "Default language")}</Badge> : null}
                  {!isDefault ? (
                    <span className="text-xs text-neutral-500">
                      {count === 0
                        ? t("Inga översättningar", "No translations")
                        : `${count} ${count === 1 ? t("översatt enhet", "translated item") : t("översatta enheter", "translated items")}`}
                    </span>
                  ) : null}
                </div>
                {!isDefault ? (
                  <form action={removeSiteLocale.bind(null, siteId, code)} data-testid={`locale-remove-${code}`}>
                    <input type="hidden" name="confirm" value={code} />
                    <ConfirmButton
                      size="sm"
                      confirmText={
                        count > 0
                          ? t(
                              `Ta bort ${localeLabel(code).toLowerCase()}? ${count} ${count === 1 ? t("översättning", "translation") : t("översättningar", "translations")} raderas permanent och sajten visar inte längre språket.`,
                              `Remove ${localeLabel(code, "en")}? ${count} ${count === 1 ? "translation" : "translations"} will be permanently deleted and the site will no longer show the language.`,
                            )
                          : t(`Ta bort ${localeLabel(code).toLowerCase()} från sajten?`, `Remove ${localeLabel(code, "en")} from the site?`)
                      }
                    >
                      {t("Ta bort", "Remove")}
                    </ConfirmButton>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>

        {atLimit ? (
          <p className="text-sm text-neutral-500">
            {t(`Sajten har ${MAX_LOCALES} språk, vilket är max.`, `The site has ${MAX_LOCALES} languages, which is the maximum.`)}
          </p>
        ) : (
          <form action={addSiteLocale.bind(null, siteId)} className="flex flex-wrap items-end gap-3" data-testid="locale-add-form">
            <Field
              htmlFor="newLocale"
              label={t("Lägg till språk", "Add language")}
              hint={t(
                `Språkkod enligt BCP-47, t.ex. en, de, fi eller en-GB. Högst ${MAX_LOCALES} språk.`,
                `A BCP-47 language code, e.g. en, de, fi or en-GB. At most ${MAX_LOCALES} languages.`,
              )}
              className="min-w-[220px] flex-1"
            >
              <Input
                id="newLocale"
                name="locale"
                type="text"
                required
                list="locale-suggestions"
                autoComplete="off"
                spellCheck={false}
                placeholder={t("T.ex. en", "E.g. en")}
                className="font-mono"
                invalid={error === "locale-invalid" || error === "locale-duplicate"}
              />
              <datalist id="locale-suggestions">
                {suggestions.map((code) => (
                  <option key={code} value={code}>
                    {localeLabel(code, t.lang)}
                  </option>
                ))}
              </datalist>
            </Field>
            <SubmitButton variant="secondary" pendingText={t("Lägger till…", "Adding…")}>
              {t("Lägg till språk", "Add language")}
            </SubmitButton>
          </form>
        )}

        {settings.locales.length > 1 ? (
          <form action={setSiteDefaultLocale.bind(null, siteId)} className="space-y-3" data-testid="locale-default-form">
            <Field
              htmlFor="defaultLocale"
              label={t("Standardspråk", "Default language")}
              hint={
                canChangeDefault
                  ? t("Språket som texterna under Sidor, Inlägg, Tjänster och SEO är skrivna på.", "The language the texts under Pages, Posts, Services and SEO are written in.")
                  : undefined
              }
            >
              <Select id="defaultLocale" name="defaultLocale" defaultValue={settings.defaultLocale} disabled={!canChangeDefault}>
                {settings.locales.map((code) => (
                  <option key={code} value={code}>
                    {localeLabel(code, t.lang)} ({code})
                  </option>
                ))}
              </Select>
            </Field>
            {canChangeDefault ? (
              <SubmitButton variant="secondary" pendingText={t("Sparar…", "Saving…")}>
                {t("Spara standardspråk", "Save default language")}
              </SubmitButton>
            ) : (
              <Alert tone="info" data-testid="locale-default-locked">
                {t(
                  `Standardspråket kan inte bytas när det finns översättningar. Texterna under Sidor, Inlägg, Tjänster och SEO är skrivna på ${localeLabel(settings.defaultLocale).toLowerCase()} och översättningarna är gjorda från dem — byter du standardspråk skulle sajten visa fel text på fel språk. Ta bort de andra språken (och deras översättningar) först om du verkligen vill byta.`,
                  `The default language can't be changed while there are translations. The texts under Pages, Posts, Services and SEO are written in ${localeLabel(settings.defaultLocale, "en")} and the translations are made from them — changing the default language would make the site show the wrong text in the wrong language. Remove the other languages (and their translations) first if you really want to change it.`,
                )}
              </Alert>
            )}
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
