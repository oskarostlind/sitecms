"use client";

import { createContext, useContext } from "react";
import { translator, type T, type UiLang } from "@/lib/ui-lang";

const UiLangContext = createContext<UiLang>("sv");

/** Ger klientkomponenterna panelens språk. `lang` på omslaget gäller skärmläsare. */
export function UiLangProvider({ lang, children }: { lang: UiLang; children: React.ReactNode }) {
  return (
    <UiLangContext.Provider value={lang}>
      <div lang={lang} className="contents">
        {children}
      </div>
    </UiLangContext.Provider>
  );
}

/** `const t = useT()` i klientkomponenter. */
export function useT(): T {
  return translator(useContext(UiLangContext));
}
