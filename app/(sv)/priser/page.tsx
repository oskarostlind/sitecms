import type { Metadata } from "next";
import Link from "next/link";
import { Check } from "lucide-react";
import { JsonLd } from "@/components/JsonLd";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { PricingCards } from "@/components/public/PricingCards";
import { ByLine, FaqList, RelatedList, TrialCta } from "@/components/public/PublicBits";
import { INCLUDED_FEATURES, TRIAL_DAYS, TRIAL_MAX_SITES } from "@/lib/billing/plans";
import { plainText } from "@/lib/guides/text";
import { PRICING_FAQ, pricingAnswer } from "@/lib/pricing-content";
import {
  absoluteUrl,
  aggregateOfferJsonLd,
  articleJsonLd,
  breadcrumbJsonLd,
  faqJsonLd,
  hreflangAlternates,
  personJsonLd,
  SITE_NAME,
  SITE_URL,
  SOFTWARE_FEATURE_LIST,
} from "@/lib/seo";
import { AFTER_TRIAL, ENTITY_DESCRIPTION, LAUNCH_DATE, RELEASE_DATE } from "@/lib/site-facts";

export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Priser: 30 dagar gratis, inget kort",
  description:
    "Priser för sitecms: tre planer efter antal sajter, alla funktioner i alla planer. 30 dagar gratis utan kort, ingen bindningstid och ingen moms ovanpå.",
  alternates: { canonical: "/priser", languages: hreflangAlternates("/priser", "/en/pricing") },
  openGraph: { type: "website", url: "/priser", title: "Priser för sitecms", description: "Tre planer efter antal sajter. 30 dagar gratis, inget kort." },
};

export default function PriserPage() {
  return (
    <GuideShell active="priser">
      <main>
        <JsonLd
          nodes={[
            {
              "@type": "SoftwareApplication",
              "@id": `${SITE_URL}/priser#software`,
              name: SITE_NAME,
              url: absoluteUrl("/priser"),
              applicationCategory: "BusinessApplication",
              operatingSystem: "Webb",
              inLanguage: "sv-SE",
              description: ENTITY_DESCRIPTION,
              featureList: [...SOFTWARE_FEATURE_LIST],
              offers: aggregateOfferJsonLd(),
              publisher: { "@id": `${SITE_URL}/#organization` },
            },
            articleJsonLd({
              path: "/priser",
              headline: "Priser för sitecms",
              description: pricingAnswer(),
              published: LAUNCH_DATE,
              modified: RELEASE_DATE,
              type: "WebPage",
            }),
            personJsonLd,
            faqJsonLd("/priser", PRICING_FAQ, plainText),
            breadcrumbJsonLd([
              { name: "sitecms", path: "/" },
              { name: "Priser", path: "/priser" },
            ]),
          ]}
        />
        <SpaceHero planet="corner" innerClassName="pb-14 pt-8 sm:pb-20 sm:pt-10">
          <SpaceBreadcrumbs items={[{ label: "sitecms", href: "/" }, { label: "Priser" }]} />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Priser</p>
          <h1 className="mt-3 max-w-3xl text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-5xl sm:leading-[1.05]">
            Vad kostar sitecms?
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-relaxed text-ink-muted">{pricingAnswer()}</p>
          <div className="mt-6">
            <ByLine published={LAUNCH_DATE} modified={RELEASE_DATE} />
          </div>
          <div className="mt-10">
            <PricingCards />
          </div>
          <p className="mt-6 text-sm text-ink-muted">
            Behöver du fler än 20 sajter? <a className="font-medium text-brand-300 underline underline-offset-2" href="mailto:info@oskarostlind.se">Mejla oss</a>.
          </p>
        </SpaceHero>

        <div className="mx-auto max-w-4xl space-y-14 px-4 pb-16 pt-12 sm:px-6">
          <section id="allt-ingar" aria-labelledby="allt-ingar-h" className="scroll-mt-28">
            <h2 id="allt-ingar-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
              Vad ingår i alla planer?
            </h2>
            <p className="mt-2 text-neutral-600">
              Planerna skiljer sig bara i antal sajter. Allt annat är lika, och gränserna per sajt (språk, innehållstyper, roller) är desamma i alla planer.{" "}
              <Link className="font-medium text-brand-700 underline underline-offset-2" href="/funktioner">
                Se alla funktioner
              </Link>
              .
            </p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {INCLUDED_FEATURES.map((f) => (
                <li key={f} className="flex gap-2.5 rounded-xl border border-neutral-200 bg-white p-3.5 text-[15px] text-neutral-700">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-brand-700" />
                  {f}
                </li>
              ))}
            </ul>
          </section>

          <section id="provperiod" aria-labelledby="provperiod-h" className="scroll-mt-28">
            <h2 id="provperiod-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
              {TRIAL_DAYS} dagar gratis, inget kort. Vad händer sedan?
            </h2>
            <div className="mt-3 max-w-3xl space-y-3 text-[16.5px] leading-[1.75] text-neutral-700">
              <p>
                Du skapar ett konto och får alla funktioner i {TRIAL_DAYS} dagar, med upp till {TRIAL_MAX_SITES} sajter. Du anger ingen betalning.
              </p>
              <p>
                {AFTER_TRIAL} Ingenting raderas, och du kan välja plan när du vill för att låsa upp panelen igen.
              </p>
            </div>
          </section>

          <FaqList faq={PRICING_FAQ} />

          <TrialCta
            title="Prova på en riktig kundsajt"
            text={`${TRIAL_DAYS} dagar, alla funktioner och inget kort. Koppla sajten med ett kommando och bjud in kunden.`}
            secondary={{ href: "/docs", label: "Läs dokumentationen" }}
          />

          <RelatedList
            links={[
              { href: "/guider/vad-kostar-ett-cms-for-en-foretagssajt", label: "Vad kostar ett CMS för en företagssajt?", note: "Prismodellerna förklarade." },
              { href: "/funktioner", label: "Funktioner", note: "Utkast, språk, egna innehållstyper, roller och ramverk." },
              { href: "/jamfor", label: "Jämför med andra CMS", note: "Ärliga jämförelser, med när andra passar bättre." },
              { href: "/for-foretag", label: "För företag" },
              { href: "/for-utvecklare", label: "För utvecklare och byråer" },
            ]}
          />
          <p className="text-xs text-neutral-500">
            Prisuppgifterna hämtas från samma källa som kassan. Frågor? <Link className="underline" href="/om">Kontakt</Link>.
          </p>
        </div>
      </main>
    </GuideShell>
  );
}
