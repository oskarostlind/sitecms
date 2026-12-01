/**
 * Kontrollerar att den publika texten (sidor, guider, jämförelser, docs,
 * engelska sidor, llms.txt, sitemap, README:er) stämmer med release 1.0.
 *
 *   npm run test:public                      alla grupper
 *   npm run test:public -- --only=docs,en    bara vissa grupper
 *   npm run test:public -- --list            visa grupperna och deras filer
 *
 * Grupperna följer ägarskapet i fas 6 (/home/claude/fas6-plan.md):
 *   facts    agent A  site-facts, plans, seo, glossary, startsidan, priser, integritet, fakta/om, README/PROJECT/CHANGELOG, docs/*.md, paketens README
 *   compare  agent B  lib/compare/**, /jamfor, /en/compare, CompareView
 *   pages    agent C  lib/pages/content (for-*, branscher, basta-*, vad-ar-ett-cms, byta-*, funktioner-*), /byta
 *   guides   agent C  lib/guides/content/**
 *   docs     agent D  app/(sv)/docs/**, integration-snippets, llms-integration, lib/pages/content/docs-*.ts
 *   en       agent E  lib/en/**, app/(en)/** utom compare
 *   shared   förarbetet: sitemap, llms-text, lib/pages/index.ts, GuideShell, check-guides (ska alltid vara 0)
 *
 * Kontroller:
 *   - förbjudna fraser (det som slutade vara sant med 1.0) rad för rad i källfilerna
 *   - varje URL i sitemap.xml är en känd route; varje känd sida finns i sitemap
 *   - varje intern länk i PAGES, GUIDES, COMPARISONS, EN_PAGES, EN_COMPARISONS pekar på en känd sida
 *   - varje sida, guide och jämförelse finns i /llms.txt (linkList/enLinks) och /llms-full.txt
 *   - title + " | sitecms" ≤ 60 tecken, description 110–160 tecken, datum ÅÅÅÅ-MM-DD (modified ≥ published)
 *   - sv↔en-par (pair/hreflang) är ömsesidiga och pekar på sidor som finns
 *   - ENTITY_DESCRIPTION läses av regexen i packages/scripts/readmes.mjs; FRAMEWORKS stämmer med paketens package.json
 *     (version, bin, engines ordagrant, peerDependencies-majorer i `requires`)
 *   - varje länk med #ankare till /docs, en sida, guide eller jämförelse pekar på ett id som finns
 *   - title, description och h1 är unika (sidor, guider, jämförelser, engelska sidor och statiska sidors metadata)
 *   - statiska sidors metadata: title + " | sitecms" ≤ 60 och description 110–160 tecken
 *   - featureList i SoftwareApplication har lika många punkter på svenska och engelska
 *   - begränsningslistorna US_LIMITS och EN_LIMITS har lika många punkter
 *
 * Varje träff skrivs som `grupp  fil:rad  [regel] text`. Exit 1 om någon träff finns i de valda grupperna.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { pathToFileURL } from "node:url";
import sitemap from "../app/sitemap";
import { COMPARISONS } from "../lib/compare";
import { EN_COMPARISONS } from "../lib/compare/en";
import type { CompareEntry } from "../lib/compare/types";
import { INCLUDED_FEATURES } from "../lib/billing/plans";
import { EN_ENTITY_DESCRIPTION, EN_INCLUDED, EN_LIMITS, enFeatureList } from "../lib/en/facts";
import { US_LIMITS } from "../lib/compare/us";
import { buildEnLlmsTxt } from "../lib/en/llms";
import { EN_DOCS, EN_PAGES } from "../lib/en/pages";
import { GUIDES } from "../lib/guides";
import type { Guide } from "../lib/guides/types";
import { INTEGRATION_DOCS } from "../lib/llms-integration";
import { buildLlmsFull, buildLlmsTxt } from "../lib/llms-text";
import { BYTA_PAGES, DOCS_PAGES, FEATURE_PAGES, FOR_PAGES, PAGES } from "../lib/pages";
import type { ContentPage } from "../lib/pages/types";
import { absoluteUrl, softwareJsonLd } from "../lib/seo";
import { ENTITY_DESCRIPTION, FRAMEWORKS } from "../lib/site-facts";

const ROOT = process.cwd();
const rel = (p: string) => relative(ROOT, p).split(sep).join("/");

// ---------------------------------------------------------------------------
// Grupper
// ---------------------------------------------------------------------------

const GROUPS = ["facts", "compare", "pages", "guides", "docs", "en", "shared"] as const;
type Group = (typeof GROUPS)[number];

/** Första regeln som matchar vinner. Sökvägar relativt repots rot med "/". */
const OWNERS: [RegExp, Group][] = [
  [/^lib\/pages\/content\/docs-/, "docs"],
  [/^lib\/pages\/content\/(fakta|om)\.ts$/, "facts"],
  [/^lib\/pages\/content\//, "pages"],
  [/^app\/\(sv\)\/byta\//, "pages"],
  [/^lib\/guides\/content\//, "guides"],
  [/^lib\/compare\//, "compare"],
  [/^app\/\(sv\)\/jamfor\//, "compare"],
  [/^app\/\(en\)\/en\/compare\//, "compare"],
  [/^components\/public\/Compare/, "compare"],
  [/^app\/\(sv\)\/docs\//, "docs"],
  [/^lib\/(integration-snippets|llms-integration)\.ts$/, "docs"],
  [/^lib\/en\//, "en"],
  [/^app\/\(en\)\//, "en"],
  [/^(app\/sitemap\.ts|lib\/llms-text\.ts|lib\/pages\/index\.ts|components\/guides\/GuideShell\.tsx|scripts\/check-guides\.ts|app\/\(sv\)\/funktioner\/)/, "shared"],
  [/./, "facts"],
];

function groupOf(file: string): Group {
  return OWNERS.find(([re]) => re.test(file))![1];
}

/** Filer med publik text som skannas efter förbjudna fraser. */
function publicFiles(): string[] {
  const out: string[] = [];
  const walk = (dir: string, filter: (f: string) => boolean) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (name === "node_modules" || name === "admin" || name === "api" || name === "dist") continue;
        walk(full, filter);
      } else if (filter(name)) out.push(rel(full));
    }
  };
  const code = (f: string) => /\.(ts|tsx)$/.test(f);
  walk(join(ROOT, "app/(sv)"), code);
  walk(join(ROOT, "app/(en)"), code);
  for (const f of ["app/sitemap.ts", "app/llms.txt/route.ts", "app/llms-full.txt/route.ts"]) out.push(f);
  walk(join(ROOT, "lib/pages"), code);
  walk(join(ROOT, "lib/guides"), code);
  walk(join(ROOT, "lib/compare"), code);
  walk(join(ROOT, "lib/en"), code);
  for (const f of [
    "lib/site-facts.ts",
    "lib/billing/plans.ts",
    "lib/pricing-content.ts",
    "lib/seo.ts",
    "lib/glossary.ts",
    "lib/markdown-export.ts",
    "lib/llms-text.ts",
    "lib/llms-integration.ts",
    "lib/integration-snippets.ts",
  ])
    out.push(f);
  walk(join(ROOT, "components/public"), code);
  walk(join(ROOT, "components/guides"), code);
  walk(join(ROOT, "components/landing"), code);
  for (const f of ["README.md", "PROJECT.md", "CHANGELOG.md"]) out.push(f);
  // docs/*.md utom kontraktet och fasrapporterna, som beskriver historiken.
  for (const f of readdirSync(join(ROOT, "docs"))) {
    if (f.endsWith(".md") && f !== "RELEASE-1.0.md") out.push(`docs/${f}`);
  }
  for (const p of ["sitecms-js", "sitecms-next", "sitecms-astro", "sitecms-nuxt", "sitecms-sveltekit"]) out.push(`packages/${p}/README.md`);
  return [...new Set(out)].filter((f) => existsSync(join(ROOT, f))).sort();
}

// ---------------------------------------------------------------------------
// Träffar
// ---------------------------------------------------------------------------

type Hit = { group: Group; where: string; rule: string; text: string; full: string };
const hits: Hit[] = [];
const fileCache = new Map<string, string[]>();
const lines = (file: string) => {
  if (!fileCache.has(file)) fileCache.set(file, readFileSync(join(ROOT, file), "utf8").split("\n"));
  return fileCache.get(file)!;
};

function hit(where: string, rule: string, text: string, group?: Group) {
  hits.push({ group: group ?? groupOf(where.split(":")[0]), where, rule, text: text.trim().slice(0, 160), full: text });
}

/** fil:rad för första raden i någon av filerna som innehåller nålen (annars bara första filen). */
function locate(files: string[], needle: string): string {
  for (const f of files) {
    const i = lines(f).findIndex((l) => l.includes(needle));
    if (i >= 0) return `${f}:${i + 1}`;
  }
  return files[0] ?? "?";
}

// ---------------------------------------------------------------------------
// 1. Förbjudna fraser
// ---------------------------------------------------------------------------

type Phrase = {
  rule: string;
  re: RegExp;
  /** Rader som matchar detta är tillåtna (t.ex. "skriv aldrig …"). */
  unless?: RegExp;
  /** Bara filer som matchar detta skannas (standard: alla publika filer). */
  files?: RegExp;
};

/** Texten på sajten och i paketen, inte historik och interna specar (CHANGELOG, docs/*.md). */
const SITE_TEXT = /^(app|lib|components)\/|^README\.md$|^packages\//;

const NEGATED = /aldrig|never|ALDRIG|NEVER|inte `npx sitecms`|finns inte på npm|doesNotMatch/;

export const FORBIDDEN: Phrase[] = [
  { rule: "npx-sitecms", re: /npx sitecms(?![-\w])/, unless: NEGATED },
  { rule: "cli-utan-suffix", re: /(?<![-\w./@])sitecms (init|sync|doctor|check|pull)\b/, unless: NEGATED },
  { rule: "ett-sprak", re: /Inga flera språk|(inte stöd för|stöder inte|saknar stöd för|inget stöd för|inget CMS med) flera språk|Stöds inte\. Ett innehåll har ett språk|bara ett språk|ett språk per (sajt|innehåll)/i },
  { rule: "inga-utkast", re: /Inga utkast|Det finns inga utkast|Spara går live direkt|utan utkast(?!läge)/i },
  { rule: "innehallstyper", re: /Inga egna innehållstyper|fasta byggstenar|inga egna (innehålls)?typer/i },
  { rule: "bara-nextjs", re: /bara (för |med )?Next\.?js|bara sajter byggda i Next|måste vara byggd[a]? i Next\.?js|endast (för |med )?Next\.?js|Andra ramverk (kan )?(hämta|hämtar)[^.]*REST/i },
  {
    rule: "bara-nextjs-underforstatt",
    re: /((byggt|gjort|byggd) för (sajter (byggda )?i )?Next\.?js|CMS för Next\.?js-sajter|built (in|for) Next\.?js|CMS for Next\.?js sites)(?!,? (Astro|Nuxt|SvelteKit))/i,
  },
  { rule: "roller", re: /Ägare och redaktörer per sajt|(bara|endast) ägare och redaktörer|roller(na)? är ägare och redaktör/i },
  {
    rule: "sekunder-utan-utkast",
    re: /(inom (några )?sekunder|within (a few )?seconds)/i,
    // Bara rader som säger att det syns när kunden sparar, utan att nämna publicering/utkast (arkitektbeslutet).
    unless: /^(?![\s\S]*(spara|sparar|sparat|saves?\b))|publicer|publish|utkast|draft/i,
  },
  { rule: "historik", re: /kan ångra senaste ändringen|Ångra senaste ändringen|ingen versionshistorik|inga versioner/i },
  { rule: "schema-v1", re: /Alltid 1\b|"version": 1 }/ },
  { rule: "provad-hos-webbhotell", re: /(provad|testad|verifierad)e? (hos|mot|på) (riktiga )?(Vercel|Netlify|Cloudflare)/i },
  { rule: "en-ett-sprak", re: /no multiple languages|one language per|single language only|only one language/i },
  { rule: "en-inga-utkast", re: /\bno drafts\b|saving goes live (immediately|directly)|there are no drafts/i },
  { rule: "en-bara-nextjs", re: /only (works with |for )?Next\.?js|Next\.js only|must be built (in|with) Next\.?js|Other frameworks can fetch[^.]*REST/i },
  { rule: "en-innehallstyper", re: /no custom content types|fixed building blocks|fixed set of blocks/i },
  { rule: "en-historik", re: /no version history|undo the (latest|last) change only/i },
  // Rättat i slutredigeringen (fas 6): lat publicering sker även vid anrop till samlings-API:t.
  { rule: "lat-publicering-utan-collections", re: /content- och posts-API|content-\/posts-API|content or posts API|content and posts API/i, files: SITE_TEXT },
  // SvelteKit-kravet följer peerDependencies (^2 || ^3) i packages/sitecms-sveltekit.
  { rule: "sveltekit-krav", re: /SvelteKit 2 (med|with) Svelte 5|SvelteKit 2 \(Svelte 5\)/ },
  // Schemaläggningen behålls bara för den som har publiceringsrätt.
  { rule: "schema-behalls", re: /tiden behålls när någon sparar|time is kept when (someone|anyone) saves/i },
  // Överdrifter som koden inte håller.
  { rule: "overdrift", re: /\b(omedelbart|garanterat|garanterar|instantly|guaranteed?)\b|obegränsat? (antal )?(sajter|språk|samlingar|poster|roller|versioner|historik)|unlimited (sites|languages|collections|entries|roles|versions|history)/i, unless: /aldrig|never|garanterar inte|inte garanter|not guarantee|no guarantee/i, files: SITE_TEXT },
];

function scanPhrases() {
  for (const file of publicFiles()) {
    lines(file).forEach((line, i) => {
      for (const p of FORBIDDEN) {
        if (p.files && !p.files.test(file)) continue;
        if (p.re.test(line) && !(p.unless && p.unless.test(line))) hit(`${file}:${i + 1}`, p.rule, line);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// 2. Kända routes
// ---------------------------------------------------------------------------

/** Dynamiska segment → kända värden. En ny dynamisk route utan rad här blir en träff i "shared". */
const DYNAMIC: Record<string, () => string[]> = {
  "/byta/[slug]": () => BYTA_PAGES.map((p) => p.slug.slice("byta/".length)),
  "/docs/[slug]": () => DOCS_PAGES.map((p) => p.slug.slice("docs/".length)),
  "/for/[slug]": () => FOR_PAGES.map((p) => p.slug.slice("for/".length)),
  "/funktioner/[slug]": () => FEATURE_PAGES.map((p) => p.slug.slice("funktioner/".length)),
  "/guider/[slug]": () => GUIDES.map((g) => g.slug),
  "/jamfor/[slug]": () => COMPARISONS.map((c) => c.slug),
  "/en/compare/[slug]": () => EN_COMPARISONS.map((c) => c.slug),
  "/md/guider/[slug]": () => GUIDES.map((g) => g.slug),
  "/md/jamfor/[slug]": () => COMPARISONS.map((c) => c.slug),
};

function knownRoutes(): Set<string> {
  const routes = new Set<string>(["/sitemap.xml", "/robots.txt"]);
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) {
        if (name.startsWith("_") || name === "node_modules" || name === "admin") continue;
        walk(full);
        continue;
      }
      if (name !== "page.tsx" && name !== "route.ts") continue;
      const segs = rel(dir).split("/").slice(1).filter((s) => !/^\(.*\)$/.test(s));
      const path = "/" + segs.join("/");
      if (path.startsWith("/api") ) continue;
      if (!path.includes("[")) {
        routes.add(path === "/" ? "/" : path.replace(/\/$/, ""));
        continue;
      }
      const values = DYNAMIC[path];
      if (!values) {
        hit(rel(full), "okand-dynamisk-route", `${path}: lägg till en rad i DYNAMIC i scripts/check-public.ts`, "shared");
        continue;
      }
      for (const v of values()) routes.add(path.replace("[slug]", v));
    }
  };
  walk(join(ROOT, "app"));
  // Markdown-varianterna /guider/<slug>.md och /jamfor/<slug>.md (rewrite i middleware).
  for (const g of GUIDES) routes.add(`/guider/${g.slug}.md`);
  for (const c of COMPARISONS) routes.add(`/jamfor/${c.slug}.md`);
  return routes;
}

/** Sökväg utan #ankare och ?query; "/" behålls. */
function cleanPath(href: string): string {
  const p = href.replace(/[#?].*$/, "");
  return p.length > 1 ? p.replace(/\/$/, "") : p || "/";
}

function isKnown(routes: Set<string>, href: string): boolean {
  const p = cleanPath(href);
  if (p === "" || p === "/") return true;
  if (p.startsWith("/admin")) return true; // panelen (kräver inloggning, länkas i text som /admin/abonnemang)
  return routes.has(p);
}

// ---------------------------------------------------------------------------
// Datafiler: var ligger ett objekt?
// ---------------------------------------------------------------------------

const PAGE_FILES = readdirSync(join(ROOT, "lib/pages/content")).map((f) => `lib/pages/content/${f}`);
const GUIDE_FILES = readdirSync(join(ROOT, "lib/guides/content")).map((f) => `lib/guides/content/${f}`);
const COMPARE_FILES = readdirSync(join(ROOT, "lib/compare/content")).map((f) => `lib/compare/content/${f}`);

function fileForSlug(files: string[], slug: string): string[] {
  const needle = `slug: "${slug}"`;
  const own = files.filter((f) => lines(f).some((l) => l.includes(needle)));
  return own.length ? own : files;
}

type Doc = { kind: "page" | "guide" | "compare" | "en-page" | "en-compare"; path: string; files: string[]; obj: ContentPage | Guide | CompareEntry };

function allDocs(): Doc[] {
  return [
    ...PAGES.map((p): Doc => ({ kind: "page", path: `/${p.slug}`, files: fileForSlug(PAGE_FILES, p.slug), obj: p })),
    ...GUIDES.map((g): Doc => ({ kind: "guide", path: `/guider/${g.slug}`, files: fileForSlug(GUIDE_FILES, g.slug), obj: g })),
    ...COMPARISONS.map((c): Doc => ({ kind: "compare", path: `/jamfor/${c.slug}`, files: fileForSlug(COMPARE_FILES, c.slug), obj: c })),
    ...EN_PAGES.map((p): Doc => ({ kind: "en-page", path: `/${p.slug}`, files: ["lib/en/pages.ts"], obj: p })),
    ...EN_COMPARISONS.map((c): Doc => ({ kind: "en-compare", path: `/en/compare/${c.slug}`, files: ["lib/compare/en.ts"], obj: c })),
  ];
}

// ---------------------------------------------------------------------------
// 3. Sitemap
// ---------------------------------------------------------------------------

function checkSitemap(routes: Set<string>) {
  const entries = sitemap();
  const urls = new Set<string>();
  for (const e of entries) {
    const path = new URL(e.url).pathname.replace(/\/$/, "") || "/";
    if (urls.has(path)) hit(locate(["app/sitemap.ts"], "absoluteUrl"), "sitemap-dubblett", path);
    urls.add(path);
    if (!routes.has(path)) hit(locate(["app/sitemap.ts"], path.split("/")[1] ?? "absoluteUrl"), "sitemap-okand-route", path);
    const lm = String(e.lastModified ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lm)) hit("app/sitemap.ts", "sitemap-datum", `${path}: lastModified "${lm}"`);
  }
  for (const d of allDocs()) {
    if (!urls.has(d.path)) hit("app/sitemap.ts", "saknas-i-sitemap", d.path, "shared");
  }
}

// ---------------------------------------------------------------------------
// 4. Interna länkar
// ---------------------------------------------------------------------------

function linksIn(obj: unknown): string[] {
  const text = JSON.stringify(obj);
  const out: string[] = [];
  for (const m of text.matchAll(/\]\((\/[^)\s]*)\)/g)) out.push(m[1]);
  for (const m of text.matchAll(/"href":"(\/[^"]*)"/g)) out.push(m[1]);
  return out;
}

function checkLinks(routes: Set<string>) {
  for (const d of allDocs()) {
    for (const href of linksIn(d.obj)) {
      if (!isKnown(routes, href)) hit(locate(d.files, href), "lank-okand-sida", `${d.path} → ${href}`);
    }
  }
  for (const r of ["/funktioner", "/en/features", "/en/frameworks"]) {
    if (!routes.has(r)) hit("app", "route-saknas", r, "shared");
  }
}

// ---------------------------------------------------------------------------
// 5. llms-täckning
// ---------------------------------------------------------------------------

function checkLlms() {
  const txt = buildLlmsTxt();
  const full = buildLlmsFull();
  const en = buildEnLlmsTxt();
  for (const d of allDocs()) {
    const url = absoluteUrl(d.path);
    if (d.kind === "en-page" || d.kind === "en-compare") {
      if (!en.includes(`(${url})`)) hit("lib/en/llms.ts", "saknas-i-en-llms", d.path, "shared");
    } else if (!txt.includes(`(${url})`)) {
      hit("lib/llms-text.ts", "saknas-i-llms-txt", d.path, "shared");
    }
    if (!full.includes(url) && d.path !== "/fakta") hit("lib/llms-text.ts", "saknas-i-llms-full", d.path, "shared");
  }
  for (const [name, text, file] of [
    ["/llms.txt", txt, "lib/llms-text.ts"],
    ["/llms-full.txt", full, "lib/llms-text.ts"],
    ["/en/llms.txt", en, "lib/en/llms.ts"],
  ] as const) {
    text.split("\n").forEach((line, i) => {
      for (const p of FORBIDDEN) {
        const m = line.match(p.re);
        if (!m || (p.unless && p.unless.test(line))) continue;
        // Redan rapporterad från källfilen? Annars: peka ut källfilen om frasen står ordagrant där.
        const phrase = m[0];
        if (hits.some((h) => h.rule === p.rule && h.full.toLowerCase().includes(phrase.toLowerCase()))) continue;
        const src = publicFiles().find((f) => lines(f).some((l) => l.includes(phrase)));
        hit(src ? locate([src], phrase) : file, `utdata-${p.rule}`, `${name}:${i + 1} ${line}`);
      }
    });
  }
}

// ---------------------------------------------------------------------------
// 6. Längder och datum
// ---------------------------------------------------------------------------

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (s: string) => DATE.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);

function checkMeta() {
  for (const d of allDocs()) {
    const o = d.obj as { title: string; description: string; published: string; modified: string; reviewed?: string };
    const t = `${o.title} | sitecms`;
    if (t.length > 60) hit(locate(d.files, o.title), "title-langd", `${d.path}: title + " | sitecms" = ${t.length} tecken (max 60)`);
    const n = o.description.length;
    if (n < 110 || n > 160) hit(locate(d.files, o.description.slice(0, 40)), "description-langd", `${d.path}: description ${n} tecken (110–160)`);
    for (const k of ["published", "modified", "reviewed"] as const) {
      const v = o[k];
      if (v === undefined) continue;
      if (!validDate(v)) hit(locate(d.files, `${k}:`), "datum", `${d.path}: ${k} "${v}"`);
    }
    if (validDate(o.published) && validDate(o.modified) && o.modified < o.published) hit(locate(d.files, "modified:"), "datum", `${d.path}: modified före published`);
  }
}

// ---------------------------------------------------------------------------
// 7. sv↔en-par
// ---------------------------------------------------------------------------

function literalPairs(): Set<string> {
  const set = new Set<string>();
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/\.tsx?$/.test(name)) for (const m of readFileSync(full, "utf8").matchAll(/hreflangAlternates\("([^"]+)",\s*"([^"]+)"\)/g)) set.add(`${m[1]}|${m[2]}`);
    }
  };
  walk(join(ROOT, "app"));
  return set;
}

function checkPairs(routes: Set<string>) {
  const literal = literalPairs();
  const pages = [...PAGES, ...EN_PAGES];
  const byPath = new Map(pages.map((p) => [`/${p.slug}`, p]));
  const filesFor = (p: ContentPage) => (p.lang === "en" ? ["lib/en/pages.ts"] : fileForSlug(PAGE_FILES, p.slug));
  for (const p of pages) {
    if (!p.pair) continue;
    const own = `/${p.slug}`;
    const lang = p.lang ?? "sv";
    const where = locate(filesFor(p), "pair:");
    if (p.pair[lang] !== own) hit(where, "pair-egen-sokvag", `${own}: pair.${lang} är ${p.pair[lang]}`);
    const otherLang = lang === "sv" ? "en" : "sv";
    const other = p.pair[otherLang];
    if (!routes.has(other)) {
      hit(where, "pair-okand-sida", `${own} → ${other}`);
      continue;
    }
    const counterpart = byPath.get(other);
    if (counterpart) {
      if (!counterpart.pair || counterpart.pair.sv !== p.pair.sv || counterpart.pair.en !== p.pair.en)
        hit(locate(filesFor(counterpart), "slug:"), "pair-inte-omsesidig", `${other} saknar pair ${JSON.stringify(p.pair)} (finns på ${own})`);
    } else if (!literal.has(`${p.pair.sv}|${p.pair.en}`)) {
      hit(where, "pair-inte-omsesidig", `${other} har ingen hreflangAlternates("${p.pair.sv}", "${p.pair.en}")`);
    }
  }
  // Funktionssidornas par åt båda håll.
  for (const [sv, en] of [["/funktioner", "/en/features"], ["/funktioner/ramverk", "/en/frameworks"]]) {
    const a = byPath.get(sv);
    const b = byPath.get(en);
    if (!a?.pair || a.pair.en !== en) hit("lib/pages/index.ts", "pair-saknas", `${sv} ska ha pair.en ${en}`, "shared");
    if (!b?.pair || b.pair.sv !== sv) hit("lib/en/pages.ts", "pair-saknas", `${en} ska ha pair.sv ${sv}`, "shared");
  }
}

// ---------------------------------------------------------------------------
// 8. Fakta: entitetsbeskrivningen och ramverken
// ---------------------------------------------------------------------------

async function checkFacts() {
  const readmes = (await import(pathToFileURL(join(ROOT, "packages/scripts/readmes.mjs")).href)) as { entityDescription: () => string };
  let parsed = "";
  try {
    parsed = readmes.entityDescription();
  } catch (e) {
    hit(locate(["lib/site-facts.ts"], "ENTITY_DESCRIPTION"), "entity-regex", String(e));
  }
  if (parsed && parsed !== ENTITY_DESCRIPTION) hit(locate(["lib/site-facts.ts"], "ENTITY_DESCRIPTION ="), "entity-regex", "readmes.mjs läser en annan text än ENTITY_DESCRIPTION (måste vara EN dubbelciterad sträng)");
  for (const f of FRAMEWORKS) {
    const pj = join(ROOT, "packages", f.pkg, "package.json");
    const where = locate(["lib/site-facts.ts"], `pkg: "${f.pkg}"`);
    if (!existsSync(pj)) {
      hit(where, "ramverk-paket", `${f.pkg}: packages/${f.pkg}/package.json saknas`);
      continue;
    }
    const pkg = JSON.parse(readFileSync(pj, "utf8")) as {
      version: string;
      bin?: Record<string, string>;
      engines?: { node?: string };
      peerDependencies?: Record<string, string>;
    };
    if (pkg.version !== f.version) hit(where, "ramverk-version", `${f.pkg}: FRAMEWORKS säger ${f.version}, package.json ${pkg.version}`);
    if (f.init !== `npx ${f.pkg} init` || !pkg.bin?.[f.pkg]) hit(where, "ramverk-init", `${f.pkg}: init "${f.init}" matchar inte bin i package.json`);
    if (!pkg.engines?.node?.includes(f.node)) hit(where, "ramverk-node", `${f.pkg}: node ${f.node} finns inte i engines "${pkg.engines?.node}"`);
    if (pkg.engines?.node !== f.engines) hit(where, "ramverk-engines", `${f.pkg}: FRAMEWORKS.engines "${f.engines}" ≠ engines "${pkg.engines?.node}"`);
    // Ramverkets majorversioner i peerDependencies ska stå i `requires` (t.ex. "^2.0.0 || ^3.0.0" → 2 och 3).
    const peer = { nextjs: "next", astro: "astro", nuxt: "nuxt", sveltekit: "@sveltejs/kit", js: "" }[f.key];
    if (peer) {
      const range = pkg.peerDependencies?.[peer] ?? "";
      const majors = [...range.matchAll(/(?:\^|>=)\s*(\d+)(?:\.(\d+))?/g)].map((m) => (m[0].startsWith(">=") && m[2] && m[2] !== "0" ? `${m[1]}.${m[2]}` : m[1]));
      if (!majors.length) hit(where, "ramverk-peer", `${f.pkg}: hittar ingen version av ${peer} i peerDependencies`);
      for (const v of majors) {
        if (!new RegExp(`\\b${v.replace(".", "\\.")}\\b`).test(f.requires)) hit(where, "ramverk-peer", `${f.pkg}: requires "${f.requires}" nämner inte ${peer} ${v} (peerDependencies "${range}")`);
      }
    }
  }
}

/** Listorna "ingår i alla planer" och entitetsbeskrivningarna ska nämna det som kom i 1.0. */
const FEATURE_WORDS_SV: [string, RegExp][] = [
  ["utkast", /utkast/i],
  ["schemaläggning", /schemal/i],
  ["versionshistorik", /historik/i],
  ["flera språk", /språk/i],
  ["egna innehållstyper", /innehållstyp|samling/i],
  ["egna roller", /roll/i],
  ["fler ramverk", /Astro|ramverk/i],
];
const FEATURE_WORDS_EN: [string, RegExp][] = [
  ["drafts", /draft/i],
  ["scheduling", /schedul/i],
  ["version history", /histor/i],
  ["languages", /language/i],
  ["custom content types", /content type|collection/i],
  ["custom roles", /role/i],
  ["frameworks", /Astro|framework/i],
];

function checkFeatureLists() {
  const sv = INCLUDED_FEATURES.join(" ");
  for (const [name, re] of FEATURE_WORDS_SV) if (!re.test(sv)) hit(locate(["lib/billing/plans.ts"], "INCLUDED_FEATURES"), "ingar-saknar", `INCLUDED_FEATURES nämner inte ${name}`);
  const en = EN_INCLUDED.join(" ");
  for (const [name, re] of FEATURE_WORDS_EN) if (!re.test(en)) hit(locate(["lib/en/facts.ts"], "EN_INCLUDED"), "ingar-saknar", `EN_INCLUDED does not mention ${name}`);
  const feature = (softwareJsonLd as Record<string, unknown>).featureList;
  if (!Array.isArray(feature) && typeof feature !== "string") hit(locate(["lib/seo.ts"], "softwareJsonLd"), "featurelist-saknas", "softwareJsonLd saknar featureList");
  if (Array.isArray(feature) && feature.length !== enFeatureList().length)
    hit(locate(["lib/en/facts.ts"], "export function enFeatureList"), "featurelist-sv-en", `featureList: ${feature.length} punkter på svenska, ${enFeatureList().length} på engelska`);
  if (US_LIMITS.length !== EN_LIMITS.length)
    hit(locate(["lib/en/facts.ts"], "export const EN_LIMITS"), "begransningar-sv-en", `US_LIMITS har ${US_LIMITS.length} punkter, EN_LIMITS ${EN_LIMITS.length}`);
  for (const f of FRAMEWORKS) {
    const name = f.key === "js" ? "JavaScript" : f.name;
    if (!ENTITY_DESCRIPTION.includes(name)) hit(locate(["lib/site-facts.ts"], "ENTITY_DESCRIPTION ="), "entity-ramverk", `ENTITY_DESCRIPTION nämner inte ${name}`);
    if (!EN_ENTITY_DESCRIPTION.includes(name)) hit(locate(["lib/en/facts.ts"], "EN_ENTITY_DESCRIPTION ="), "entity-ramverk", `EN_ENTITY_DESCRIPTION does not mention ${name}`);
  }
}

/** Dokumentationen ska täcka det som kom i 1.0 (plan: "/docs får avsnitt …"). */
const DOCS_TERMS: [string, RegExp][] = [
  ["sitecms-astro", /sitecms-astro/],
  ["sitecms-nuxt", /sitecms-nuxt/],
  ["sitecms-sveltekit", /sitecms-sveltekit/],
  ["sitecms-js", /sitecms-js/],
  ["?locale=", /\?locale=/],
  ["locale_unknown", /locale_unknown/],
  ["collections-API:t", /\/collections/],
  ["schema version 2", /version"?:?\s*2|version 2|v2/],
  ["utkastläge/drafts", /utkast|draft/i],
  ["roller/roles", /roll|role/i],
];

function checkDocsCoverage() {
  const sources: [string, string, Group][] = [
    ["app/(sv)/docs/page.tsx", readFileSync(join(ROOT, "app/(sv)/docs/page.tsx"), "utf8"), "docs"],
    ["lib/llms-integration.ts", INTEGRATION_DOCS, "docs"],
    ["lib/en/pages.ts", JSON.stringify(EN_DOCS), "en"],
  ];
  for (const [file, text, group] of sources) {
    for (const [name, re] of DOCS_TERMS) {
      if (!re.test(text)) hit(file === "lib/en/pages.ts" ? locate([file], "export const EN_DOCS") : file, "docs-tackning", `${file === "lib/en/pages.ts" ? "EN_DOCS" : file} nämner inte ${name}`, group);
    }
  }
}


// ---------------------------------------------------------------------------
// 9. Ankare (#…) som finns
// ---------------------------------------------------------------------------

/** id-attribut i en källfil (id="…" och id: "…"). */
function idsInFile(file: string): Set<string> {
  const text = readFileSync(join(ROOT, file), "utf8");
  return new Set([...text.matchAll(/\bid(?:=|:\s*)"([a-z0-9][a-z0-9_-]*)"/gi)].map((m) => m[1]));
}

/** Ankarens mål per sökväg: /docs ur page.tsx, sidor/guider/jämförelser ur sina avsnitt. */
function anchorTargets(): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>();
  const withSuffix = (ids: string[], extra: string[] = []) => new Set([...ids, ...ids.map((i) => `${i}-h`), ...extra]);
  map.set("/docs", idsInFile("app/(sv)/docs/page.tsx"));
  // Statiska sidor: id:n i sidans egen fil (komponenter som sätter id själva räknas inte).
  for (const file of publicFiles()) {
    if (!/^app\/\((sv|en)\)\/(.*\/)?page\.tsx$/.test(file) || file.includes("[") || file.includes("/docs/")) continue;
    const segs = file.split("/").slice(1, -1).filter((s) => !/^\(.*\)$/.test(s));
    map.set("/" + segs.join("/"), idsInFile(file));
  }
  for (const d of allDocs()) {
    const o = d.obj as { sections?: { id: string }[] };
    const ids = (o.sections ?? []).map((s) => s.id);
    map.set(d.path, withSuffix(ids, ["vanliga-fragor", "faq", "kallor-h", "lasvidare-h", "lasocksa-h"]));
  }
  return map;
}

/** Alla länkar med ankare i källfilerna och i llms-utdata: [källa, sökväg, ankare]. */
function anchorLinks(): [string, string, string][] {
  const out: [string, string, string][] = [];
  const re = /(?:\]\(|href=["{`]*|https:\/\/sitecms\.se|\$\{DOCS_URL\})(\/[a-z0-9/_-]*)?#([a-z0-9][a-z0-9_-]*)/gi;
  for (const file of publicFiles()) {
    lines(file).forEach((line, i) => {
      for (const m of line.matchAll(re)) {
        let path = m[1] ?? "";
        if (m[0].startsWith("${DOCS_URL}")) path = "/docs";
        if (!path) {
          // Ankare på samma sida: bara /docs-sidan kontrolleras (där finns alla id i samma fil).
          if (file === "app/(sv)/docs/page.tsx") path = "/docs";
          else continue;
        }
        out.push([`${file}:${i + 1}`, cleanPath(path), m[2]]);
      }
    });
  }
  return out;
}

function checkAnchors() {
  const targets = anchorTargets();
  for (const [where, path, anchor] of anchorLinks()) {
    const ids = targets.get(path);
    if (!ids) continue; // statiska sidor utan avsnitt (t.ex. /priser) kontrolleras inte här
    if (!ids.has(anchor)) hit(where, "ankare-saknas", `${path}#${anchor} finns inte`);
  }
}

// ---------------------------------------------------------------------------
// 10. Unika titlar, beskrivningar och h1; statiska sidors metadata
// ---------------------------------------------------------------------------

type Meta = { path: string; where: string; title?: string; description?: string; h1?: string; absolute?: boolean };

/** Statiska sidor: `export const metadata` med strängliteraler (template literals utan ${} räknas också). */
function staticMetas(): Meta[] {
  const out: Meta[] = [];
  const lit = `("(?:[^"\\\\]|\\\\.)*"|\`[^\`$]*\`)`;
  for (const file of publicFiles()) {
    if (!/^app\/\((sv|en)\)\/.*page\.tsx$/.test(file) || file.includes("[")) continue;
    // Inloggning, registrering och engångslänkar är noindex (inte i sitemap) och räknas inte.
    if (/\/(login|logout|signup|forgot|reset|verify|invite)\//.test(file)) continue;
    const text = readFileSync(join(ROOT, file), "utf8");
    const block = text.match(/export const metadata(?:: Metadata)? = \{([\s\S]*?)\n\};/);
    if (!block) continue;
    const segs = file.split("/").slice(1, -1).filter((s) => !/^\(.*\)$/.test(s));
    const path = "/" + segs.join("/");
    const abs = block[1].match(new RegExp(`title:\\s*\\{\\s*absolute:\\s*${lit}`));
    const title = abs ?? block[1].match(new RegExp(`^\\s{2}title:\\s*${lit}`, "m"));
    const desc = block[1].match(new RegExp(`^\\s{2}description:\\s*${lit}`, "m"));
    const h1 = text.match(/<h1[^>]*>\s*([^<{]+?)\s*<\/h1>/);
    const unq = (s?: string) => (s ? (JSON.parse(s.startsWith("`") ? JSON.stringify(s.slice(1, -1)) : s) as string) : undefined);
    out.push({ path: path === "/" ? "/" : path, where: file, title: unq(title?.[1]), description: unq(desc?.[1]), h1: h1?.[1], absolute: !!abs });
  }
  return out;
}

function checkUnique() {
  const metas: Meta[] = [
    ...allDocs().map((d) => {
      const o = d.obj as { title: string; description: string; h1: string };
      return { path: d.path, where: locate(d.files, o.title), title: o.title, description: o.description, h1: o.h1 };
    }),
    ...staticMetas(),
  ];
  for (const m of metas.filter((x) => x.where.startsWith("app/"))) {
    if (m.title) {
      const t = m.absolute ? m.title : `${m.title} | sitecms`;
      if (t.length > 60) hit(locate([m.where], m.title), "title-langd", `${m.path}: titel ${t.length} tecken (max 60)`);
    }
    if (m.description && (m.description.length < 110 || m.description.length > 160))
      hit(locate([m.where], m.description.slice(0, 40)), "description-langd", `${m.path}: description ${m.description.length} tecken (110–160)`);
  }
  for (const key of ["title", "description", "h1"] as const) {
    const seen = new Map<string, Meta>();
    for (const m of metas) {
      const v = m[key]?.trim().toLowerCase();
      if (!v) continue;
      const first = seen.get(v);
      if (first) hit(locate([m.where.split(":")[0]], m[key]!.slice(0, 40)), `${key}-dubblett`, `${m.path} har samma ${key} som ${first.path}: "${m[key]}"`);
      else seen.set(v, m);
    }
  }
}

// ---------------------------------------------------------------------------
// Körning
// ---------------------------------------------------------------------------

async function main() {
  const args = process.argv.slice(2);
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const only = onlyArg ? (onlyArg.slice(7).split(",").filter(Boolean) as Group[]) : [...GROUPS];
  for (const g of only) {
    if (!GROUPS.includes(g)) {
      console.error(`Okänd grupp "${g}". Grupper: ${GROUPS.join(", ")}`);
      process.exit(2);
    }
  }
  if (args.includes("--list")) {
    const files = publicFiles();
    for (const g of GROUPS) console.log(`${g}:\n${files.filter((f) => groupOf(f) === g).map((f) => `  ${f}`).join("\n")}`);
    return;
  }

  scanPhrases();
  const routes = knownRoutes();
  checkSitemap(routes);
  checkLinks(routes);
  checkLlms();
  checkMeta();
  checkPairs(routes);
  await checkFacts();
  checkFeatureLists();
  checkDocsCoverage();
  checkAnchors();
  checkUnique();

  const seen = new Set<string>();
  const shown = hits.filter((h) => {
    const key = `${h.where}|${h.rule}|${h.text}`;
    if (seen.has(key) || !only.includes(h.group)) return false;
    seen.add(key);
    return true;
  });
  shown.sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || a.where.localeCompare(b.where, "sv", { numeric: true }));
  for (const h of shown) console.log(`${h.group.padEnd(7)}  ${h.where}  [${h.rule}] ${h.text}`);
  console.log("");
  for (const g of only) {
    const n = shown.filter((h) => h.group === g).length;
    console.log(`${n === 0 ? "✔" : "✖"} ${g.padEnd(7)} ${n} träff${n === 1 ? "" : "ar"}`);
  }
  if (shown.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
