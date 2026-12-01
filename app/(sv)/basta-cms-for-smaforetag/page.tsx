import type { Metadata } from "next";
import { ContentPageView } from "@/components/public/ContentPageView";
import { GuideShell } from "@/components/guides/GuideShell";
import { pageMetadata } from "@/lib/pages/meta";
import { getPage } from "@/lib/pages";

export const dynamic = "force-static";

const page = getPage("basta-cms-for-smaforetag");

export const metadata: Metadata = pageMetadata(page);

export default function Page() {
  return (
    <GuideShell>
      <ContentPageView page={page} />
    </GuideShell>
  );
}
