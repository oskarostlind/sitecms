/**
 * Panelens språk (svenska eller engelska), docs/PANELSPRAK.md.
 *
 * Texterna står i par där de används: `t("Spara", "Save")`. Svenskan är standard.
 * - Serverkomponenter och server actions: `const t = await getT()` (lib/ui-lang-server.ts)
 * - Klientkomponenter: `const t = useT()` (components/ui/UiLang.tsx)
 * - Konstanter på modulnivå: `tx("Spara", "Save")`, som översätts med `t(PAR)` där de visas
 *
 * Gäller bara gränssnittet. Språken för sajtens innehåll ligger i lib/i18n.
 * Utan beroenden: importeras av middleware (Edge), server och klient.
 */
export const UI_LANGS = ["sv", "en"] as const;
export type UiLang = (typeof UI_LANGS)[number];

export const UI_LANG_COOKIE = "sitecms_lang";
export const UI_LANG_MAX_AGE = 60 * 60 * 24 * 365;

/** En text på båda språken: [svenska, engelska]. */
export type UiText = readonly [sv: string, en: string];

export type T = {
  (sv: string, en: string): string;
  (text: UiText): string;
  readonly lang: UiLang;
};

export function isUiLang(value: unknown): value is UiLang {
  return value === "sv" || value === "en";
}

/** Markerar en text på modulnivå, där språket inte är känt än. */
export function tx(sv: string, en: string): UiText {
  return [sv, en];
}

function makeT(lang: UiLang): T {
  const pick = (sv: string | UiText, en?: string) => {
    const text = typeof sv === "string" ? [sv, en ?? sv] : sv;
    return lang === "en" ? text[1] : text[0];
  };
  return Object.assign(pick, { lang }) as T;
}

const TRANSLATORS: Record<UiLang, T> = { sv: makeT("sv"), en: makeT("en") };

/** Stabil funktion per språk, så att den kan stå i beroendelistor för hooks. */
export function translator(lang: UiLang | null | undefined): T {
  return TRANSLATORS[lang === "en" ? "en" : "sv"];
}
