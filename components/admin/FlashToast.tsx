"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useToast, useT, type ToastOptions } from "@/components/ui";
import { tx, type UiText } from "@/lib/ui-lang";

type FlashKey = "saved" | "deleted" | "created";

const DEFAULT_MESSAGES: Record<FlashKey, { title: UiText; description?: UiText }> = {
  saved: { title: tx("Sparat", "Saved"), description: tx("Ändringarna syns på sajten inom kort.", "The changes will appear on the site shortly.") },
  deleted: { title: tx("Borttaget", "Deleted") },
  created: { title: tx("Tillagt", "Added") },
};

export type FlashToastProps = {
  /**
   * Byt ut standardtexterna per parameter, t.ex. `{ saved: { title: "Tjänsten sparades" } }`.
   * Egna nycklar (t.ex. `draftsaved`) fungerar likadant: `?draftsaved=1` visar den toasten.
   */
  messages?: Partial<Record<FlashKey, ToastOptions>> & Record<string, ToastOptions | undefined>;
};

/**
 * Visar en toast när sidan laddas med `?saved=1`, `?deleted=1` eller
 * `?created=1` (satt av en server action som redirectar), och tar sedan bort
 * parametern ur adressen så att toasten inte visas igen vid omladdning.
 *
 * Använder `useSearchParams()` – lägg den inom en `<Suspense>` på statiska sidor.
 */
export function FlashToast({ messages }: FlashToastProps) {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const { toast } = useToast();
  const t = useT();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const known = Array.from(new Set([...Object.keys(DEFAULT_MESSAGES), ...Object.keys(messages ?? {})]));
    const keys = known.filter((key) => searchParams.has(key));
    if (keys.length === 0) return;

    // Skydda mot dubbelkörning (StrictMode) för samma adress.
    const signature = `${pathname}?${searchParams.toString()}`;
    if (handled.current === signature) return;
    handled.current = signature;

    for (const key of keys) {
      const fallback = DEFAULT_MESSAGES[key as FlashKey];
      const defaults = fallback
        ? { title: t(fallback.title), description: fallback.description ? t(fallback.description) : undefined }
        : undefined;
      const message = { ...defaults, ...messages?.[key] } as ToastOptions;
      if (message.title) toast(message);
    }

    const rest = new URLSearchParams(searchParams.toString());
    for (const key of keys) rest.delete(key);
    const query = rest.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  }, [searchParams, pathname, router, toast, messages, t]);

  return null;
}
