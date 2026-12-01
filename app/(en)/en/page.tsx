import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_HOME } from "@/lib/en/pages";
import { pageMetadata } from "@/lib/pages/meta";
import { aggregateOfferJsonLd, organizationJsonLd, SITE_NAME, SITE_URL } from "@/lib/seo";
import { EN_ENTITY_DESCRIPTION, enFeatureList } from "@/lib/en/facts";

export const dynamic = "force-static";

export const metadata: Metadata = {
  ...pageMetadata(EN_HOME),
  title: { absolute: EN_HOME.title },
};

export default function Page() {
  return (
    <GuideShell locale="en">
      <ContentPageView
        page={EN_HOME}
        trail={[{ label: "sitecms" }]}
        extraNodes={[
          {
            "@type": "SoftwareApplication",
            "@id": `${SITE_URL}/en#software`,
            name: SITE_NAME,
            url: `${SITE_URL}/en`,
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            inLanguage: "en",
            description: EN_ENTITY_DESCRIPTION,
            featureList: enFeatureList(),
            offers: aggregateOfferJsonLd(),
            publisher: { "@id": `${SITE_URL}/#organization` },
          },
          organizationJsonLd,
        ]}
      />
    </GuideShell>
  );
}
