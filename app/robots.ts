import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

/**
 * Panelen, API:t och engångslänkar har inget att ranka. Samma lista gäller alla
 * grupper: en crawler som matchar en namngiven grupp ignorerar `*`-gruppen
 * (Google och Anthropic dokumenterar det), så listan måste upprepas.
 */
const DISALLOW = ["/admin", "/api/", "/md/", "/verify", "/reset", "/invite", "/logout"];

/**
 * AI-crawlers, enligt respektive leverantörs egen dokumentation (kontrollerad 2026-11-30):
 * - OpenAI: OAI-SearchBot (sök i ChatGPT), GPTBot (träning), ChatGPT-User (användarstyrda besök)
 *   https://developers.openai.com/api/docs/bots
 * - Anthropic: ClaudeBot (träning), Claude-SearchBot (sök), Claude-User (användarstyrda besök)
 *   https://support.claude.com/en/articles/8896518-anthropic-crawlers
 * - Perplexity: PerplexityBot (sök), Perplexity-User (användarstyrda besök)
 *   https://docs.perplexity.ai/guides/bots
 * - Google: Google-Extended är en kontrolltoken utan egen user agent (Googlebot hämtar sidorna)
 *   https://developers.google.com/search/docs/crawling-indexing/google-common-crawlers
 * - Apple: Applebot (Spotlight, Siri, Safari) och Applebot-Extended (kontrollerar träning, hämtar inget)
 *   https://support.apple.com/en-us/119829
 * - Microsoft: bingbot. DuckDuckGo: DuckAssistBot (https://duckduckgo.com/duckduckgo-help-pages/results/duckassistbot)
 * Att tillåta dem är ett medvetet val: vi vill bli nämnda av AI-assistenter. Vill man vägra träning
 * räcker det att ta bort GPTBot, ClaudeBot, Google-Extended och Applebot-Extended härifrån och
 * lägga dem i en egen grupp med `disallow: "/"`. Sökvisning påverkas inte av det.
 */
const AI_AND_SEARCH_AGENTS = [
  "Googlebot",
  "Bingbot",
  "OAI-SearchBot",
  "GPTBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot",
  "Applebot-Extended",
  "DuckAssistBot",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      { userAgent: AI_AND_SEARCH_AGENTS, allow: "/", disallow: DISALLOW },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
