import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { auth } from "./auth";
import { db } from "./db";
import { users } from "./db/schema";
import { isUiLang, translator, UI_LANG_COOKIE, type T, type UiLang } from "./ui-lang";

/** Kakan avgör. Saknas den (ny enhet) gäller valet som sparats på kontot, annars svenska. */
export const getUiLang = cache(async (): Promise<UiLang> => {
  const cookie = (await cookies()).get(UI_LANG_COOKIE)?.value;
  if (isUiLang(cookie)) return cookie;
  try {
    const session = await auth();
    if (!session?.user?.id) return "sv";
    const [row] = await db.select({ uiLang: users.uiLang }).from(users).where(eq(users.id, session.user.id)).limit(1);
    return isUiLang(row?.uiLang) ? row.uiLang : "sv";
  } catch (err) {
    console.error("ui-lang: kunde inte läsa språkvalet", err instanceof Error ? err.message : err);
    return "sv";
  }
});

/** `const t = await getT()` i serverkomponenter och server actions. */
export async function getT(): Promise<T> {
  return translator(await getUiLang());
}
