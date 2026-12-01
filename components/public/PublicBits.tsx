import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { RichText } from "@/components/guides/RichText";
import { pillClassName } from "@/components/guides/GuideShell";
import { AUTHOR } from "@/lib/site-facts";
import { formatGuideDate } from "@/lib/guides/text";
import { TRIAL_DAYS } from "@/lib/billing/plans";

export type Lang = "sv" | "en";

/** Gränssnittstexter på de publika sidorna. Innehållet i sig är skrivet per språk. */
export const UI = {
  sv: { answer: "Kort svar", by: "Av", updated: "Uppdaterad", published: "Publicerad", faq: "Vanliga frågor", sources: "Källor", related: "Läs vidare", crumbs: "Brödsmulor", trial: `Prova ${TRIAL_DAYS} dagar gratis`, prices: "Se priser" },
  en: { answer: "Short answer", by: "By", updated: "Updated", published: "Published", faq: "Frequently asked questions", sources: "Sources", related: "Read more", crumbs: "Breadcrumbs", trial: `Try free for ${TRIAL_DAYS} days`, prices: "See pricing" },
} as const;

const enDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });
export function formatDate(iso: string, lang: Lang = "sv"): string {
  return lang === "en" ? enDate.format(new Date(`${iso}T12:00:00Z`)) : formatGuideDate(iso);
}
import type { GuideFaq, GuideSource } from "@/lib/pages/types";
import { prose } from "@/components/guides/GuideArticle";

/** Fristående svar överst: det en AI och en snabb läsare ska kunna ta rakt av. */
export function DirectAnswer({ label = "Kort svar", children }: { label?: string; children: React.ReactNode }) {
  return (
    <section
      aria-label={label}
      className="rounded-2xl border border-neutral-200 border-l-4 border-l-brand-500 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)] sm:p-6"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-500">{label}</h2>
      <div className={`mt-3 ${prose}`}>{children}</div>
    </section>
  );
}

/** Författare och datum: synliga signaler för både läsare och crawlers. */
export function ByLine({ published, modified, reviewedLabel, lang = "sv" }: { published: string; modified: string; reviewedLabel?: string; lang?: Lang }) {
  const t = UI[lang];
  return (
    <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-muted">
      <span>
        {t.by}{" "}
        <Link href="/om" rel="author" className="font-medium text-ink underline decoration-white/30 underline-offset-2 hover:decoration-white">
          {AUTHOR.name}
        </Link>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarDays aria-hidden className="size-4 text-brand-400" />
        {reviewedLabel ?? t.updated} <time dateTime={modified}>{formatDate(modified, lang)}</time>
      </span>
      {published !== modified ? (
        <span>
          {t.published} <time dateTime={published}>{formatDate(published, lang)}</time>
        </span>
      ) : null}
    </p>
  );
}

export function FaqList({ faq, id = "vanliga-fragor", title }: { faq: GuideFaq[]; id?: string; title?: string }) {
  if (!faq.length) return null;
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-28">
      <h2 id={`${id}-h`} className="text-2xl font-semibold tracking-tight text-neutral-900">
        {title ?? "Vanliga frågor"}
      </h2>
      <div className="mt-4 divide-y divide-neutral-200 rounded-2xl border border-neutral-200 bg-white">
        {faq.map((f, i) => (
          <div key={i} className="p-5 sm:p-6">
            <h3 className="text-base font-semibold text-neutral-900">{f.q}</h3>
            <p className={`mt-2 ${prose} text-[15.5px]`}>
              <RichText text={f.a} />
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function SourceList({ sources, label = "Källor" }: { sources?: GuideSource[]; label?: string }) {
  if (!sources?.length) return null;
  return (
    <section aria-labelledby="kallor-h">
      <h2 id="kallor-h" className="text-sm font-semibold uppercase tracking-wider text-neutral-500">
        {label}
      </h2>
      <ul className="mt-2 space-y-1 text-sm text-neutral-600">
        {sources.map((s) => (
          <li key={s.url}>
            <a
              href={s.url}
              rel="noopener"
              target="_blank"
              className="underline decoration-neutral-300 underline-offset-2 hover:text-brand-800 hover:decoration-brand-800"
            >
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RelatedList({ links, title = "Läs vidare" }: { links: { href: string; label: string; note?: string }[]; title?: string }) {
  if (!links.length) return null;
  return (
    <section aria-labelledby="lasvidare-h" className="border-t border-neutral-200 pt-8">
      <h2 id="lasvidare-h" className="text-xl font-semibold tracking-tight text-neutral-900">
        {title}
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {links.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              className="group flex h-full flex-col rounded-2xl border border-neutral-200 bg-white p-4 shadow-[0_1px_2px_rgba(4,6,15,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-brand-500/50"
            >
              <span className="font-semibold text-neutral-900 group-hover:text-brand-700">{l.label}</span>
              {l.note ? <span className="mt-1 text-sm text-neutral-600">{l.note}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function TrialCta({
  title,
  text,
  primary = { href: "/signup", label: "Prova 30 dagar gratis" },
  secondary = { href: "/priser", label: "Se priser" },
}: {
  title: string;
  text: string;
  primary?: { href: string; label: string };
  secondary?: { href: string; label: string };
}) {
  return (
    <aside className="relative isolate overflow-hidden rounded-2xl border border-white/10 bg-space-900 p-6 text-ink shadow-[0_30px_80px_-40px_rgba(4,6,15,0.8)] sm:p-8">
      <div aria-hidden className="sc-stars pointer-events-none absolute inset-0 -z-10 opacity-40" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(120%_140%_at_50%_0%,rgba(93,240,168,0.12),transparent_55%)]"
      />
      <h2 className="text-xl font-extrabold tracking-[-0.02em] sm:text-2xl">{title}</h2>
      <p className="mt-2 max-w-2xl text-[15.5px] leading-relaxed text-ink-muted">{text}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={primary.href} className={pillClassName({ size: "md" })}>
          {primary.label}
          <ArrowRight aria-hidden />
        </Link>
        <Link href={secondary.href} className={pillClassName({ variant: "outline", size: "md" })}>
          {secondary.label}
        </Link>
      </div>
    </aside>
  );
}
