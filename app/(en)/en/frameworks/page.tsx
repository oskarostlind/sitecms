import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_FRAMEWORKS } from "@/lib/en/pages";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(EN_FRAMEWORKS);

export default function Page() {
  return (
    <GuideShell locale="en" active="funktioner">
      <ContentPageView page={EN_FRAMEWORKS} trail={[{ label: "sitecms", href: "/en" }, { label: "Features", href: "/en/features" }, { label: "Frameworks" }]} />
    </GuideShell>
  );
}
