import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_SVELTEKIT_CMS } from "@/lib/en/framework-pages";
import { enSoftwareJsonLd } from "@/lib/en/jsonld";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(EN_SVELTEKIT_CMS);

export default function Page() {
  return (
    <GuideShell locale="en" active="funktioner">
      <ContentPageView
        page={EN_SVELTEKIT_CMS}
        trail={[{ label: "sitecms", href: "/en" }, { label: "Frameworks", href: "/en/frameworks" }, { label: "SvelteKit" }]}
        extraNodes={[enSoftwareJsonLd()]}
      />
    </GuideShell>
  );
}
