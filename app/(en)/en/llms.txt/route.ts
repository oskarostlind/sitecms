import { buildEnLlmsTxt } from "@/lib/en/llms";

/** /en/llms.txt: engelsk översikt för AI-assistenter (pris, fakta, länkar, integrationsguide). */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildEnLlmsTxt(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
