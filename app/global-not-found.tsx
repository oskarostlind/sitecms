import type { Metadata } from "next";
import { headers } from "next/headers";
import { NOINDEX } from "@/lib/seo";
import { NOT_FOUND_LANG_HEADER, notFoundLangFromHeader, type NotFoundLang } from "@/lib/not-found-lang";
import { RootDocument, rootMetadata } from "./_root/document";
import { NOT_FOUND_TITLE, NotFoundView, isLoggedIn } from "./_root/not-found-view";

/**
 * 404 för URL:er som inte matchar någon route. Med två rotlayouter (route
 * groups app/(sv) och app/(en)) finns ingen gemensam rotlayout, så Next
 * renderar den här sidan med egen html/body (`experimental.globalNotFound`
 * i next.config.ts). `noindex` och status 404; utseendet i
 * app/_root/not-found-view.tsx. Inloggade får även en länk till panelen.
 *
 * Språket följer adressen: under /en sätter middleware.ts headern
 * NOT_FOUND_LANG_HEADER, och sidan blir engelsk med `<html lang="en">` och
 * länkar till /en, /en/docs och /en/features. Annars svenska som förut.
 * (En catch-all under app/(en)/en med notFound() + not-found.tsx ger i Next
 * 15.5 ett felskal utan sidans innehåll i server-HTML:en, därför den här vägen.)
 */
async function currentLang(): Promise<NotFoundLang> {
  try {
    return notFoundLangFromHeader((await headers()).get(NOT_FOUND_LANG_HEADER));
  } catch {
    return "sv";
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const lang = await currentLang();
  return {
    ...rootMetadata,
    title: `${NOT_FOUND_TITLE[lang]} | sitecms`,
    description:
      lang === "en" ? "The page you were looking for does not exist on sitecms.se." : "Sidan du letade efter finns inte på sitecms.se.",
    ...(lang === "en" ? { openGraph: { ...rootMetadata.openGraph, locale: "en_US" } } : {}),
    robots: NOINDEX,
  };
}

export default async function GlobalNotFound() {
  const [lang, loggedIn] = await Promise.all([currentLang(), isLoggedIn()]);
  return (
    <RootDocument lang={lang}>
      <NotFoundView lang={lang} panelLink={loggedIn} />
    </RootDocument>
  );
}
