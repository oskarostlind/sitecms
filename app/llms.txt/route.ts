import { buildLlmsTxt } from "@/lib/llms-text";

/**
 * /llms.txt: integrationen, priserna, nyckelfakta och en länklista beskrivna
 * för AI-assistenter enligt llms.txt-konventionen. Statisk text. Innehållet
 * byggs i lib/llms-text.ts.
 */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildLlmsTxt(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
