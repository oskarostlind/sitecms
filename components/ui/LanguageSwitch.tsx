"use client";

import { Languages } from "lucide-react";
import { setUiLangAction } from "@/lib/actions/ui-lang";
import { useT } from "./UiLang";

/** Knapp som byter till det andra språket, skriven på det språket. */
export function LanguageSwitch({ className }: { className?: string }) {
  const other = useT().lang === "en" ? "sv" : "en";
  return (
    <form action={setUiLangAction}>
      <input type="hidden" name="lang" value={other} />
      <button type="submit" lang={other} className={className} data-testid="language-switch">
        <Languages aria-hidden className="size-4 opacity-70" />
        {other === "en" ? "English" : "Svenska"}
      </button>
    </form>
  );
}
