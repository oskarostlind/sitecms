import { COMPARISONS, getComparison } from "@/lib/compare";
import { compareToMarkdown, markdownResponse } from "@/lib/markdown-export";

/** Nås som /jamfor/<slug>.md via en rewrite i next.config.ts. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return COMPARISONS.map((c) => ({ slug: c.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const entry = getComparison((await params).slug);
  if (!entry) return new Response("Not found", { status: 404 });
  return markdownResponse(compareToMarkdown(entry), `/jamfor/${entry.slug}`);
}
