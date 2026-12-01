import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_FEATURES } from "@/lib/en/pages";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(EN_FEATURES);

export default function Page() {
  return (
    <GuideShell locale="en" active="funktioner">
      <ContentPageView page={EN_FEATURES} trail={[{ label: "sitecms", href: "/en" }, { label: "Features" }]} />
    </GuideShell>
  );
}
