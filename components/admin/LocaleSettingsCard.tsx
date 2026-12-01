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

const FLASH_TEXT: Record<string, string> = {
  added: "Språket har lagts till. Översätt innehållet under Översättningar.",
  removed: "Språket har tagits bort.",
  default: "Standardspråket har sparats.",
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
export function LocaleSettingsCard({ siteId, settings, translationCounts, error, flash }: LocaleSettingsCardProps) {
  const totalTranslations = [...translationCounts.values()].reduce((sum, n) => sum + n, 0);
  const canChangeDefault = totalTranslations === 0;
  const atLimit = settings.locales.length >= MAX_LOCALES;
  const suggestions = SUGGESTED_LOCALES.filter((code) => !settings.locales.includes(code));

  return (
    <Card id="sprak" data-testid="locale-settings">
      <CardHeader>
        <CardTitle>Språk</CardTitle>
        <CardDescription>
          Sajtens språk. Standardspråket är det du redigerar under Sidor, Inlägg, Tjänster och SEO. Andra språk
          översätts under{" "}
          {settings.locales.length > 1 ? (
            <Link href={`/admin/sites/${siteId}/oversattningar`} className="text-brand-600 underline-offset-2 hover:text-brand-700 hover:underline">
              Översättningar
            </Link>
          ) : (
            "Översättningar"
          )}{" "}
          — saknas en översättning visar sajten standardspråkets text.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {isLocaleError(error) ? <Alert tone="danger">{LOCALE_ERROR_MESSAGES[error]}</Alert> : null}
        {flash && FLASH_TEXT[flash] ? <Alert tone="success">{FLASH_TEXT[flash]}</Alert> : null}

        <ul className="divide-y divide-neutral-200 rounded-lg border border-neutral-200" data-testid="locale-list">
          {settings.locales.map((code) => {
            const isDefault = isDefaultLocale(toStoredLocale(settings, code));
            const count = translationCounts.get(code) ?? 0;
            return (
              <li key={code} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3" data-testid={`locale-row-${code}`}>
                <div className="flex min-w-0 items-center gap-2">
                  <Languages aria-hidden className="size-4 shrink-0 text-neutral-400" />
                  <span className="text-sm font-medium text-neutral-900">{localeLabel(code)}</span>
                  <code className="font-mono text-xs text-neutral-500">{code}</code>
                  {isDefault ? <Badge tone="brand">Standardspråk</Badge> : null}
                  {!isDefault ? (
                    <span className="text-xs text-neutral-500">
                      {count === 0 ? "Inga översättningar" : `${count} ${count === 1 ? "översatt enhet" : "översatta enheter"}`}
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
                          ? `Ta bort ${localeLabel(code).toLowerCase()}? ${count} ${count === 1 ? "översättning" : "översättningar"} raderas permanent och sajten visar inte längre språket.`
                          : `Ta bort ${localeLabel(code).toLowerCase()} från sajten?`
                      }
                    >
                      Ta bort
                    </ConfirmButton>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ul>

        {atLimit ? (
          <p className="text-sm text-neutral-500">Sajten har {MAX_LOCALES} språk, vilket är max.</p>
        ) : (
          <form action={addSiteLocale.bind(null, siteId)} className="flex flex-wrap items-end gap-3" data-testid="locale-add-form">
            <Field
              htmlFor="newLocale"
              label="Lägg till språk"
              hint={`Språkkod enligt BCP-47, t.ex. en, de, fi eller en-GB. Högst ${MAX_LOCALES} språk.`}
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
                placeholder="T.ex. en"
                className="font-mono"
                invalid={error === "locale-invalid" || error === "locale-duplicate"}
              />
              <datalist id="locale-suggestions">
                {suggestions.map((code) => (
                  <option key={code} value={code}>
                    {localeLabel(code)}
                  </option>
                ))}
              </datalist>
            </Field>
            <SubmitButton variant="secondary" pendingText="Lägger till…">
              Lägg till språk
            </SubmitButton>
          </form>
        )}

        {settings.locales.length > 1 ? (
          <form action={setSiteDefaultLocale.bind(null, siteId)} className="space-y-3" data-testid="locale-default-form">
            <Field
              htmlFor="defaultLocale"
              label="Standardspråk"
              hint={
                canChangeDefault
                  ? "Språket som texterna under Sidor, Inlägg, Tjänster och SEO är skrivna på."
                  : undefined
              }
            >
              <Select id="defaultLocale" name="defaultLocale" defaultValue={settings.defaultLocale} disabled={!canChangeDefault}>
                {settings.locales.map((code) => (
                  <option key={code} value={code}>
                    {localeLabel(code)} ({code})
                  </option>
                ))}
              </Select>
            </Field>
            {canChangeDefault ? (
              <SubmitButton variant="secondary" pendingText="Sparar…">
                Spara standardspråk
              </SubmitButton>
            ) : (
              <Alert tone="info" data-testid="locale-default-locked">
                Standardspråket kan inte bytas när det finns översättningar. Texterna under Sidor, Inlägg, Tjänster och SEO
                är skrivna på {localeLabel(settings.defaultLocale).toLowerCase()} och översättningarna är gjorda från dem
                — byter du standardspråk skulle sajten visa fel text på fel språk. Ta bort de andra språken (och deras
                översättningar) först om du verkligen vill byta.
              </Alert>
            )}
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
