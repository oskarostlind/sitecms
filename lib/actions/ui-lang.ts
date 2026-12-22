"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isUiLang, UI_LANG_COOKIE, UI_LANG_MAX_AGE } from "@/lib/ui-lang";

/** Byter panelens språk. Sparas i en kaka och, för inloggade, på kontot (styr mejlen). */
export async function setUiLangAction(formData: FormData): Promise<void> {
  const lang = formData.get("lang");
  if (!isUiLang(lang)) return;
  (await cookies()).set(UI_LANG_COOKIE, lang, {
    maxAge: UI_LANG_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !process.env.SITECMS_E2E,
    path: "/",
  });
  const session = await auth();
  if (session?.user?.id) {
    await db.update(users).set({ uiLang: lang, updatedAt: new Date() }).where(eq(users.id, session.user.id));
  }
  revalidatePath("/", "layout");
}
