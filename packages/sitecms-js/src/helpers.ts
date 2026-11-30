/**
 * Rena hjälpare för att läsa innehåll och markera redigerbara element.
 * Inga beroenden, fungerar överallt (server, Edge, webbläsare).
 */
import { isDev, warnOnce } from "./env.js";
import type { Content, ResolvedBlock, Seo } from "./types.js";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/**
 * Ett block som alltid går att rendera: tomma strängar i stället för null.
 * `html` är färdig HTML för richtext och HTML-escapad text för övriga typer.
 */
export function block(content: Content, pageSlug: string, key: string): ResolvedBlock {
  const found = content.pages.find((p) => p.slug === pageSlug)?.blocks.find((b) => b.key === key);
  const value = found?.value ?? "";
  return {
    value,
    html: found?.html ?? escapeHtml(value),
    alt: found?.alt ?? "",
  };
}

/** Textvärdet för ett block, eller `fallback` om det är tomt. */
export function text(content: Content, pageSlug: string, key: string, fallback = ""): string {
  return block(content, pageSlug, key).value || fallback;
}

/** Bild-URL + alt-text för ett image-block, eller null om ingen bild är vald. */
export function image(content: Content, pageSlug: string, key: string): { src: string; alt: string } | null {
  const { value, alt } = block(content, pageSlug, key);
  return value ? { src: value, alt } : null;
}

/** SEO-uppgifter för en sida (passar i metadata/head). */
export function seo(content: Content, pageSlug: string): Seo | null {
  return content.seo.find((s) => s.pageSlug === pageSlug) ?? null;
}

const EDITABLE_PART = /^[A-Za-z0-9._-]+$/;

/**
 * Markerar ett element som redigerbart i förhandsgranskningen:
 *
 *   <h1 {...editable("home", "hero.title")}>…</h1>          // JSX
 *   <h1 data-sitecms={editable("home", "hero.title")["data-sitecms"]}>  // övriga mallspråk
 *   // → <h1 data-sitecms="home:hero.title">
 *
 * Attributet renderas alltid (ofarligt i produktion). Ogiltiga värden
 * (annat än a–z, 0–9, punkt, bindestreck, understreck) ger en varning i
 * utvecklingsläge men kastar aldrig.
 */
export function editable(page: string, key: string): { "data-sitecms": string } {
  const p = String(page ?? "");
  const k = String(key ?? "");
  if ((!EDITABLE_PART.test(p) || !EDITABLE_PART.test(k)) && isDev()) {
    warnOnce(
      `sitecms: editable(${JSON.stringify(p)}, ${JSON.stringify(k)}) — sida och fält får bara innehålla a–z, 0–9, punkt, bindestreck och understreck. Elementet går inte att klicka på i förhandsgranskningen.`,
    );
  }
  return { "data-sitecms": `${p}:${k}` };
}
