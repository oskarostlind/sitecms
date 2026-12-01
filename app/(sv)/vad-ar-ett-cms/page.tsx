import type { Metadata } from "next";
import { CmsFlowDiagram, GlossaryList, glossaryJsonLd } from "@/components/public/CmsExtras";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { CORE_TERMS } from "@/lib/glossary";
import { getPage } from "@/lib/pages";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

const page = getPage("vad-ar-ett-cms");

export const metadata: Metadata = pageMetadata(page);

export default function Page() {
  return (
    <GuideShell>
      <ContentPageView
        page={page}
        before={<CmsFlowDiagram />}
        extraNodes={[glossaryJsonLd(CORE_TERMS, "/vad-ar-ett-cms")]}
        after={
          <section id="ordlista" aria-labelledby="ordlista-h" className="scroll-mt-28">
            <h2 id="ordlista-h" className="text-2xl font-semibold tracking-tight text-neutral-900">
              Vad betyder orden? Kort ordlista
            </h2>
            <p className="mt-2 text-neutral-600">
              Fler termer finns i den <a className="font-medium text-brand-700 underline" href="/ordlista">fullständiga ordlistan</a>.
            </p>
            <div className="mt-4">
              <GlossaryList terms={CORE_TERMS} />
            </div>
          </section>
        }
      />
    </GuideShell>
  );
}
