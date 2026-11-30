import { GUIDES, getGuide } from "@/lib/guides";
import { guideToMarkdown, markdownResponse } from "@/lib/markdown-export";

/** Nås som /guider/<slug>.md via en rewrite i next.config.ts. */
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((g) => ({ slug: g.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const guide = getGuide((await params).slug);
  if (!guide) return new Response("Not found", { status: 404 });
  return markdownResponse(guideToMarkdown(guide), `/guider/${guide.slug}`);
}
