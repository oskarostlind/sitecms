import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_HOME } from "@/lib/en/pages";
import { enSoftwareJsonLd } from "@/lib/en/jsonld";
import { pageMetadata } from "@/lib/pages/meta";
import { organizationJsonLd } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = {
  ...pageMetadata(EN_HOME),
  title: { absolute: EN_HOME.title },
};

export default function Page() {
  return (
    <GuideShell locale="en">
      <ContentPageView page={EN_HOME} trail={[{ label: "sitecms" }]} extraNodes={[enSoftwareJsonLd(), organizationJsonLd]} />
    </GuideShell>
  );
}
