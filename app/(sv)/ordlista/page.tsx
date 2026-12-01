import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { GlossaryList, glossaryJsonLd } from "@/components/public/CmsExtras";
import { ByLine, DirectAnswer, RelatedList } from "@/components/public/PublicBits";
import { GuideShell, SpaceBreadcrumbs, SpaceHero } from "@/components/guides/GuideShell";
import { GLOSSARY } from "@/lib/glossary";
import { articleJsonLd, breadcrumbJsonLd, personJsonLd } from "@/lib/seo";
import { RELEASE_DATE } from "@/lib/site-facts";

export const dynamic = "force-static";

const PUBLISHED = "2026-11-30";

export const metadata: Metadata = {
  title: "Ordlista: CMS, headless, API och deploy",
  description:
    "Korta, enkla definitioner av ord du möter när du ska ändra en hemsida själv: CMS, headless CMS, API, deploy, redaktör, block, publicera och SEO.",
  alternates: { canonical: "/ordlista" },
};

export default function Ordlista() {
  return (
    <GuideShell>
      <main>
        <JsonLd
          nodes={[
            glossaryJsonLd(GLOSSARY, "/ordlista"),
            articleJsonLd({
              path: "/ordlista",
              headline: "Ordlista om CMS och hemsidor",
              description: "Korta definitioner av ord om CMS och hemsidor.",
              published: PUBLISHED,
              modified: RELEASE_DATE,
              type: "WebPage",
            }),
            personJsonLd,
            breadcrumbJsonLd([
              { name: "sitecms", path: "/" },
              { name: "Ordlista", path: "/ordlista" },
            ]),
          ]}
        />
        <SpaceHero innerClassName="pb-12 pt-8 sm:pb-16 sm:pt-10">
          <SpaceBreadcrumbs items={[{ label: "sitecms", href: "/" }, { label: "Ordlista" }]} />
          <header className="mt-8 max-w-3xl space-y-5">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-400">Ordlista</p>
            <h1 className="text-balance text-3xl font-extrabold tracking-[-0.02em] text-ink sm:text-[2.6rem] sm:leading-[1.1]">
              Ordlista: vad betyder CMS, headless, API och deploy?
            </h1>
            <ByLine published={PUBLISHED} modified={RELEASE_DATE} />
          </header>
        </SpaceHero>
        <div className="mx-auto max-w-4xl space-y-10 px-4 pb-16 pt-10 sm:px-6 sm:pt-12">
          <DirectAnswer>
            <p>
              Här förklaras orden du möter när du ska ändra en hemsida själv, med en kort definition per ord. Börja med{" "}
              <Link href="#cms">CMS</Link>, <Link href="#headless-cms">headless CMS</Link> och <Link href="#api">API</Link>. Vill du ha
              helheten finns den i <Link href="/vad-ar-ett-cms">vad är ett CMS</Link>.
            </p>
          </DirectAnswer>
          <GlossaryList terms={GLOSSARY} headingLevel={2} />
          <RelatedList
            links={[
              { href: "/vad-ar-ett-cms", label: "Vad är ett CMS?" },
              { href: "/guider", label: "Guider" },
              { href: "/for-foretag", label: "sitecms för företag" },
              { href: "/for-utvecklare", label: "sitecms för utvecklare" },
            ]}
          />
        </div>
      </main>
    </GuideShell>
  );
}
