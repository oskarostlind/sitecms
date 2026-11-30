import Link from "next/link";
import { Check } from "lucide-react";
import { pillClassName } from "@/components/guides/GuideShell";
import { cn } from "@/lib/cn";
import { formatKr, PLANS, TRIAL_DAYS } from "@/lib/billing/plans";

/**
 * Tre plankort med månad/år-växel. Växeln är ren CSS (radioknappar + :has), så
 * sidan är statisk och båda priserna finns alltid i texten även utan CSS-stöd.
 * `compact` används på startsidan (utan växel, med länk till /priser).
 */
export function PricingCards({ compact = false }: { compact?: boolean }) {
  return (
    <div className="group/pricing">
      {compact ? null : (
        <fieldset className="mx-auto mb-8 flex w-fit items-center gap-1 rounded-full border border-white/15 bg-white/5 p-1 text-sm font-semibold">
          <legend className="sr-only">Betalperiod</legend>
          <input type="radio" name="iv" id="iv-month" defaultChecked className="peer/month sr-only" />
          <label
            htmlFor="iv-month"
            className="cursor-pointer rounded-full px-4 py-1.5 text-ink-muted transition-colors peer-checked/month:bg-brand-400 peer-checked/month:text-brand-950 peer-focus-visible/month:ring-2 peer-focus-visible/month:ring-brand-400"
          >
            Per månad
          </label>
          <input type="radio" name="iv" id="iv-year" className="peer/year sr-only" />
          <label
            htmlFor="iv-year"
            className="cursor-pointer rounded-full px-4 py-1.5 text-ink-muted transition-colors peer-checked/year:bg-brand-400 peer-checked/year:text-brand-950 peer-focus-visible/year:ring-2 peer-focus-visible/year:ring-brand-400"
          >
            Per år (två månader gratis)
          </label>
        </fieldset>
      )}
      <ul className="grid gap-4 lg:grid-cols-3">
        {PLANS.map((p) => (
          <li
            key={p.id}
            className={cn(
              "relative flex flex-col rounded-2xl border bg-white/[0.04] p-6 backdrop-blur",
              p.highlighted ? "border-brand-400/50 shadow-[0_20px_60px_-30px_rgba(93,240,168,0.45)]" : "border-white/10",
            )}
          >
            {p.highlighted ? (
              <span className="absolute -top-3 left-6 rounded-full bg-brand-400 px-3 py-0.5 text-xs font-semibold text-brand-950">
                För flera kunder
              </span>
            ) : null}
            <h3 className="text-lg font-bold text-ink">{p.name}</h3>
            <p className="mt-1 min-h-[3rem] text-sm leading-relaxed text-ink-muted">{p.tagline}</p>
            <p className="mt-5 text-ink">
              <span className="group-has-[#iv-year:checked]/pricing:hidden">
                <span className="text-4xl font-extrabold tracking-tight">{formatKr(p.monthly)}</span>
                <span className="ml-1 text-sm text-ink-muted">i månaden</span>
              </span>
              <span className="hidden group-has-[#iv-year:checked]/pricing:inline">
                <span className="text-4xl font-extrabold tracking-tight">{formatKr(p.yearly)}</span>
                <span className="ml-1 text-sm text-ink-muted">per år</span>
              </span>
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              <span className="group-has-[#iv-year:checked]/pricing:hidden">
                eller {formatKr(p.yearly)} per år, tio månader i stället för tolv
              </span>
              <span className="hidden group-has-[#iv-year:checked]/pricing:inline">
                eller {formatKr(p.monthly)} i månaden. Tio månader i stället för tolv
              </span>
            </p>
            <p className="mt-0.5 text-xs text-ink-subtle">Ingen moms tillkommer</p>
            <ul className="mt-5 space-y-2 text-sm text-ink">
              <li className="flex gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-400" />
                <span>
                  <strong className="font-semibold">
                    {p.maxSites} {p.maxSites === 1 ? "sajt" : "sajter"}
                  </strong>
                </span>
              </li>
              <li className="flex gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-400" />
                <span>Alla funktioner</span>
              </li>
              <li className="flex gap-2">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-400" />
                <span>Obegränsat antal redaktörer</span>
              </li>
            </ul>
            <div className="mt-6 flex-1" />
            <Link
              href="/signup"
              className={pillClassName({ variant: p.highlighted ? "primary" : "outline", size: "md", className: "w-full" })}
            >
              Prova {TRIAL_DAYS} dagar gratis
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
