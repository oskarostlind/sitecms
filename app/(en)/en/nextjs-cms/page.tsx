import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_NEXTJS_CMS } from "@/lib/en/framework-pages";
import { enSoftwareJsonLd } from "@/lib/en/jsonld";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(EN_NEXTJS_CMS);

export default function Page() {
  return (
    <GuideShell locale="en" active="funktioner">
      <ContentPageView
        page={EN_NEXTJS_CMS}
        trail={[{ label: "sitecms", href: "/en" }, { label: "Frameworks", href: "/en/frameworks" }, { label: "Next.js" }]}
        extraNodes={[enSoftwareJsonLd()]}
      />
    </GuideShell>
  );
}
