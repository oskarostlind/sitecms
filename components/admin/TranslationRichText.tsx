"use client";

import { useState } from "react";
import RichTextEditor from "@/components/admin/RichTextEditor";

/**
 * Formaterad text i översättningsvyn: samma editor som i inlägg och
 * richtext-block, värdet (markdown) skickas i ett dolt fält med `name`.
 */
export function TranslationRichText({ name, defaultValue, ariaLabel }: { name: string; defaultValue: string; ariaLabel: string }) {
  const [value, setValue] = useState(defaultValue);
  return (
    <div data-testid={`translation-input-${name}`}>
      <input type="hidden" name={name} value={value} />
      <RichTextEditor value={value} onChange={setValue} ariaLabel={ariaLabel} placeholder="Skriv översättningen här…" />
    </div>
  );
}
