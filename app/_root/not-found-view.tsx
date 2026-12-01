import Link from "next/link";
import { auth } from "@/lib/auth";
import { Logo } from "@/components/ui";
import { SpaceBackdrop } from "@/components/brand/SpaceBackdrop";

/**
 * Innehållet i 404-sidan (utan html/body), på svenska eller engelska.
 * Används av app/global-not-found.tsx, som väljer språk utifrån adressen
 * (lib/not-found-lang.ts). Sajtens utseende: mörk topp med loggan, ljus
 * läsyta som kontosidorna. `panelLink`: länk till panelen för inloggade.
 */
const TEXT = {
  sv: {
    home: "/",
    homeLabel: "sitecms – till startsidan",
    heading: "Sidan finns inte",
    body: "Adressen kan vara felstavad, eller så har sidan flyttats eller tagits bort.",
    nav: "Vidare",
    links: [
      { href: "/", label: "Till startsidan" },
      { href: "/docs", label: "Dokumentation" },
      { href: "/funktioner", label: "Funktioner" },
    ],
    panel: "Till panelen",
  },
  en: {
    home: "/en",
    homeLabel: "sitecms – to the home page",
    heading: "Page not found",
    body: "The address may be misspelled, or the page has been moved or removed.",
    nav: "Continue",
    links: [
      { href: "/en", label: "Home" },
      { href: "/en/docs", label: "Documentation" },
      { href: "/en/features", label: "Features" },
    ],
    panel: "Go to the panel",
  },
} as const;

export const NOT_FOUND_TITLE = { sv: "Sidan finns inte", en: "Page not found" } as const;

/** Inloggad? Fel i `auth()` (t.ex. ingen databas) får aldrig fälla 404-sidan. */
export async function isLoggedIn(): Promise<boolean> {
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

export function NotFoundView({ lang, panelLink = false }: { lang: "sv" | "en"; panelLink?: boolean }) {
  const t = TEXT[lang];
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <header className="relative isolate overflow-hidden border-b border-white/10">
        <SpaceBackdrop />
        <div className="relative mx-auto flex h-[72px] max-w-5xl items-center px-4 sm:px-10">
          <Link
            href={t.home}
            aria-label={t.homeLabel}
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
            {t.heading}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-neutral-600">{t.body}</p>
          <nav aria-label={t.nav} className="mt-8 flex flex-wrap justify-center gap-2">
            {t.links.map((link) => (
              <Link key={link.href} href={link.href} className={linkClass}>
                {link.label}
              </Link>
            ))}
            {panelLink ? (
              <Link href="/admin" className={linkClass}>
                {t.panel}
              </Link>
            ) : null}
          </nav>
        </div>
      </main>
    </div>
  );
}
