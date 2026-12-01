import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/lib/auth";
import { NOINDEX } from "@/lib/seo";
import { Logo } from "@/components/ui";
import { SpaceBackdrop } from "@/components/brand/SpaceBackdrop";
import { RootDocument, rootMetadata } from "./_root/document";

/**
 * 404 för URL:er som inte matchar någon route. Med två rotlayouter (route
 * groups app/(sv) och app/(en)) finns ingen gemensam rotlayout, så Next
 * renderar den här sidan med egen html/body (`experimental.globalNotFound`
 * i next.config.ts). Sajtens utseende (mörk topp med loggan, ljus läsyta som
 * kontosidorna), svensk text, `noindex` och status 404.
 *
 * Inloggade får även en länk till panelen. Sessionen läses med `auth()`;
 * fel där (t.ex. ingen databas) får aldrig fälla 404-sidan.
 */
export const metadata: Metadata = {
  ...rootMetadata,
  title: "Sidan finns inte | sitecms",
  description: "Sidan du letade efter finns inte på sitecms.se.",
  robots: NOINDEX,
};

async function isLoggedIn(): Promise<boolean> {
  try {
    const session = await auth();
    return Boolean(session?.user);
  } catch {
    return false;
  }
}

const linkClass =
  "inline-flex items-center rounded-full border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-space-950 " +
  "transition-colors hover:border-brand-600 hover:text-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50";

export default async function GlobalNotFound() {
  const loggedIn = await isLoggedIn();
  return (
    <RootDocument lang="sv">
      <div className="flex min-h-screen flex-col bg-white">
        <header className="relative isolate overflow-hidden border-b border-white/10">
          <SpaceBackdrop />
          <div className="relative mx-auto flex h-[72px] max-w-5xl items-center px-4 sm:px-10">
            <Link
              href="/"
              aria-label="sitecms – till startsidan"
              className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400/70"
            >
              <Logo tone="dark" size={28} />
            </Link>
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 py-16">
          <div className="w-full max-w-md text-center">
            <p className="text-sm font-semibold uppercase tracking-wider text-brand-700">404</p>
            <h1 className="mt-2 text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-space-950 sm:text-3xl">
              Sidan finns inte
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              Adressen kan vara felstavad, eller så har sidan flyttats eller tagits bort.
            </p>
            <nav aria-label="Vidare" className="mt-8 flex flex-wrap justify-center gap-2">
              <Link href="/" className={linkClass}>
                Till startsidan
              </Link>
              <Link href="/docs" className={linkClass}>
                Dokumentation
              </Link>
              <Link href="/funktioner" className={linkClass}>
                Funktioner
              </Link>
              {loggedIn ? (
                <Link href="/admin" className={linkClass}>
                  Till panelen
                </Link>
              ) : null}
            </nav>
          </div>
        </main>
      </div>
    </RootDocument>
  );
}
