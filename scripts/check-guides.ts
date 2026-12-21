/**
 * Validerar guider: npx tsx scripts/check-guides.ts [slug ...]
 * Utan argument kontrolleras alla filer i lib/guides/content/.
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { Guide } from "../lib/guides/types";
import { wordCount } from "../lib/guides/text";

const dir = join(process.cwd(), "lib/guides/content");
/** Alla guider i content/ räknas som kända (våg 1 och 2). */
const WAVE_SLUGS = readdirSync(dir)
  .filter((f) => f.endsWith(".ts") && f !== "index.ts")
  .map((f) => f.replace(/\.ts$/, ""));
/** Interna sidor som guiderna får länka till. */
const STATIC_PATHS = [
  "/guider",
  "/docs",
  "/signup",
  "/priser",
  "/jamfor",
  "/om",
  "/fakta",
  "/ordlista",
  "/vad-ar-ett-cms",
  "/for-foretag",
  "/for-utvecklare",
  "/basta-cms-for-nextjs",
  "/basta-cms-for-smaforetag",
  "/basta-cms-for-astro",
  "/basta-cms-for-nuxt",
  "/basta-cms-for-sveltekit",
  "/for",
  "/for-byraer",
  "/cms-for-hobbyprojekt",
  "/byta",
  "/funktioner",
];
const COMPARE_SLUGS = readdirSync(join(process.cwd(), "lib/compare/content"))
  .filter((f) => f.endsWith(".ts"))
  .map((f) => f.replace(/\.ts$/, ""));

const wanted = process.argv.slice(2);
const files = readdirSync(dir).filter((f) => f.endsWith(".ts") && f !== "index.ts");
let failed = 0;

async function main() {
for (const file of files) {
  const slug = file.replace(/\.ts$/, "");
  if (wanted.length && !wanted.includes(slug)) continue;
  const mod = (await import(pathToFileURL(join(dir, file)).href)) as { default?: Guide };
  const g = mod.default;
  const problems: string[] = [];
  const warn: string[] = [];
  if (!g) {
    console.log(`✖ ${file}: saknar default-export`);
    failed++;
    continue;
  }
  if (g.slug !== slug) problems.push(`slug "${g.slug}" matchar inte filnamnet`);
  if (!/^[a-z0-9-]+$/.test(g.slug)) problems.push("slug får bara innehålla a–z, 0–9 och -");
  if ((g.title + " | sitecms").length > 60) problems.push(`title + suffix = ${(g.title + " | sitecms").length} tecken (max 60)`);
  if (g.description.length < 110 || g.description.length > 160)
    problems.push(`description är ${g.description.length} tecken (110–160)`);
  if (!g.intro.length) problems.push("intro saknas");
  if (g.sections.length < 4) problems.push(`bara ${g.sections.length} avsnitt (minst 4)`);
  const ids = g.sections.map((s) => s.id);
  if (new Set(ids).size !== ids.length) problems.push("avsnitts-id är inte unika");
  for (const id of ids) if (!/^[a-z0-9-]+$/.test(id)) problems.push(`ogiltigt avsnitts-id "${id}"`);
  if (g.faq.length < 4) problems.push(`bara ${g.faq.length} FAQ (minst 4)`);
  if (g.related.length < 2) problems.push("minst 2 relaterade guider");
  for (const r of g.related) if (!WAVE_SLUGS.includes(r)) problems.push(`okänd relaterad slug "${r}"`);
  const words = wordCount(g);
  if (words < 750) problems.push(`${words} ord (minst 750)`);
  if (words > 2200) warn.push(`${words} ord (lång – stäm av att allt behövs)`);
  const text = JSON.stringify(g);
  const internal = (text.match(/\]\(\/[^)]*\)/g) ?? []).length + (g.seeAlso?.length ?? 0);
  for (const m of text.matchAll(/\]\((\/[^)#?\s]*)/g)) {
    const path = m[1];
    const ok =
      STATIC_PATHS.includes(path) ||
      /^\/(byta|docs|for|funktioner)\/[a-z0-9-]+$/.test(path) ||
      (path.startsWith("/guider/") && WAVE_SLUGS.includes(path.slice(8))) ||
      (path.startsWith("/jamfor/") && COMPARE_SLUGS.some((c) => path === `/jamfor/${c === "bygga-eget" ? "bygga-eget-cms" : c}`));
    if (!ok) problems.push(`länk till okänd sida ${path}`);
  }
  for (const l of g.seeAlso ?? []) if (!STATIC_PATHS.includes(l.href) && !/^\/(byta|docs|for|funktioner)\/[a-z0-9-]+$/.test(l.href) && !l.href.startsWith("/jamfor/") && !l.href.startsWith("/guider/")) problems.push(`seeAlso till okänd sida ${l.href}`);
  if (internal < 3) problems.push(`bara ${internal} interna länkar i texten (minst 3)`);
  const tables = g.sections.flatMap((s) => s.blocks).filter((b) => b.type === "table").length;
  if (tables < 1) problems.push("minst en tabell");
  if (/—/.test(text) && (text.match(/—/g) ?? []).length > 12) warn.push("många tankstreck (—) – variera");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(g.modified)) problems.push("modified ska vara YYYY-MM-DD");

  if (problems.length) {
    failed++;
    console.log(`✖ ${slug} (${words} ord)`);
    for (const p of problems) console.log(`   • ${p}`);
  } else {
    console.log(`✔ ${slug} — ${words} ord, ${g.sections.length} avsnitt, ${g.faq.length} FAQ, ${tables} tabell(er)`);
  }
  for (const w of warn) console.log(`   ⚠ ${w}`);
}
}

main().then(() => process.exit(failed ? 1 : 0));
