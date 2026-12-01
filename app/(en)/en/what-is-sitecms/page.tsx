import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { EN_WHAT_IS } from "@/lib/en/pages";
import { pageMetadata } from "@/lib/pages/meta";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(EN_WHAT_IS);

export default function Page() {
  return (
    <GuideShell locale="en" active="fakta">
      <ContentPageView page={EN_WHAT_IS} trail={[{ label: "sitecms", href: "/en" }, { label: "What is sitecms?" }]} />
    </GuideShell>
  );
}
