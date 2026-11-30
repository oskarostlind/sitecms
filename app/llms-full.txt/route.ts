import { buildLlmsFull } from "@/lib/llms-text";

/**
 * /llms-full.txt: priser, fakta, hörnstenssidor, ordlista, jämförelser, guider
 * och utvecklardokumentation som ren Markdown i en fil.
 */
export const dynamic = "force-static";

export function GET(): Response {
  return new Response(buildLlmsFull(), {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
