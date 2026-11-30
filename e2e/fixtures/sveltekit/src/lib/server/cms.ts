// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import type { RequestEvent } from "@sveltejs/kit";
import type { Content, PostSummary } from "sitecms-sveltekit";
import { isPreview, sitecms } from "sitecms-sveltekit/server";

/**
 * Ett litet cache i minnet (60 s) runt innehållet — som en riktig sajt kan ha — som
 * revalidate-endpointen tömmer via `onRevalidate`. Förhandsgranskning cachas aldrig.
 */
const TTL_MS = 60_000;
type Site = { content: Content; posts: PostSummary[] };
let cache: { at: number; site: Site } | null = null;

export function clearCache(): void {
  cache = null;
}

export async function loadSite(event: RequestEvent): Promise<Site> {
  const preview = isPreview(event);
  if (!preview && cache && Date.now() - cache.at < TTL_MS) return cache.site;
  const cms = sitecms(event);
  const [content, posts] = await Promise.all([cms.getContent(), cms.getPosts()]);
  const site = { content, posts };
  if (!preview) cache = { at: Date.now(), site };
  return site;
}
