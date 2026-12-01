/**
 * Rena hjälpfunktioner för CLI:t (ingen I/O utom `readSourceFiles`), så att de kan testas direkt.
 * Ingår inte i paketets publika API.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export const ASTRO_CONFIG_NAMES = ["astro.config.mjs", "astro.config.ts", "astro.config.js", "astro.config.mts", "astro.config.cjs"];
export const INTEGRATION_IMPORT_SOURCE = "sitecms-astro/integration";

// ---------------------------------------------------------------------------
// astro.config: lägg in integrationen
// ---------------------------------------------------------------------------

export type AstroConfigEdit =
  | { result: "added"; text: string }
  | { result: "already" }
  | { result: "manual"; reason: string };

/** true när configen redan importerar och anropar `sitecms()` från sitecms-astro. */
export function hasSitecmsIntegration(text: string): boolean {
  return /from\s+["']sitecms-astro(\/integration)?["']/.test(text) && /\bsitecms\s*\(/.test(text);
}

/** Radslut som filen redan använder. */
function eolOf(text: string): string {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

/** Slutpositionen för den sista importsatsen på toppnivå, eller -1. */
function lastImportEnd(text: string): number {
  let end = -1;
  const named = /^import\s[\s\S]*?\sfrom\s+(["'])[^"'\n]+\1[ \t]*;?[ \t]*$/gm;
  const bare = /^import\s+(["'])[^"'\n]+\1[ \t]*;?[ \t]*$/gm;
  for (const re of [named, bare]) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) end = Math.max(end, m.index + m[0].length);
  }
  return end;
}

/**
 * Lägger `import sitecms from "sitecms-astro/integration"` och `sitecms()` i `integrations` med så
 * liten ändring som möjligt. Hittar den inte ett entydigt ställe returneras `manual` — då skriver
 * CLI:t ut exakt vad som ska läggas till i stället för att gissa.
 */
export function addIntegrationToAstroConfig(text: string): AstroConfigEdit {
  if (hasSitecmsIntegration(text)) return { result: "already" };
  const eol = eolOf(text);
  const importEnd = lastImportEnd(text);
  if (importEnd < 0) return { result: "manual", reason: "inga importer hittades" };

  // Stil: citattecken och semikolon från astro/config-importen (annars den sista importen).
  const styleLine = /^import[^\n]*from\s+(["'])astro\/config\1(;?)/m.exec(text) ?? /from\s+(["'])[^"'\n]+\1(;?)/.exec(text.slice(0, importEnd));
  const quote = styleLine?.[1] ?? '"';
  const semi = styleLine?.[2] ?? ";";
  const importLine = `import sitecms from ${quote}${INTEGRATION_IMPORT_SOURCE}${quote}${semi}`;

  const occurrences = text.match(/\bintegrations\s*:/g)?.length ?? 0;
  let body = text;
  if (occurrences > 1) return { result: "manual", reason: "flera `integrations` i filen" };
  if (occurrences === 1) {
    const m = /\bintegrations\s*:\s*\[/.exec(body);
    if (!m) return { result: "manual", reason: "`integrations` är inte en lista" };
    const open = m.index + m[0].length;
    const after = body.slice(open);
    const rest = /^(\s*)(\]?)/.exec(after)!;
    if (rest[2] === "]") {
      body = `${body.slice(0, open)}sitecms()${body.slice(open + rest[1].length)}`;
    } else if (rest[1].includes("\n")) {
      // Flerradig lista: samma indrag som första elementet.
      const indent = rest[1].slice(rest[1].lastIndexOf("\n") + 1);
      body = `${body.slice(0, open)}${eol}${indent}sitecms(),${body.slice(open)}`;
    } else {
      body = `${body.slice(0, open)}sitecms(), ${body.slice(open)}`;
    }
  } else {
    const d = /\bdefineConfig\(\s*\{/.exec(body);
    if (!d) return { result: "manual", reason: "ingen `defineConfig({ … })` hittades" };
    const open = d.index + d[0].length;
    // Indrag från nästa egenskap om det finns, annars två mellanslag.
    const next = /^[ \t]*\r?\n([ \t]+)\S/.exec(body.slice(open));
    const indent = next?.[1] ?? "  ";
    const empty = /^\s*\}/.exec(body.slice(open));
    if (empty) {
      // Tomt objekt (`defineConfig({})`, Astros minimal-mall): egen rad och `})` på nästa rad.
      const ws = empty[0].length - 1;
      body = `${body.slice(0, open)}${eol}${indent}integrations: [sitecms()],${eol}${body.slice(open + ws)}`;
    } else {
      body = `${body.slice(0, open)}${eol}${indent}integrations: [sitecms()],${body.slice(open)}`;
    }
  }

  // Importen läggs in sist så att positionerna ovan stämde.
  const end = lastImportEnd(body);
  const out = `${body.slice(0, end)}${eol}${importLine}${body.slice(end)}`;
  return { result: "added", text: out };
}

/** Texten som skrivs ut när configen inte går att ändra automatiskt. */
export function manualIntegrationSnippet(): string[] {
  return [
    `import sitecms from "${INTEGRATION_IMPORT_SOURCE}";`,
    "",
    "export default defineConfig({",
    "  integrations: [sitecms()],",
    "});",
  ];
}

/** Grov läsning av astro.config: adapter och output. Läser texten, kör inte filen. */
export function describeAstroConfig(text: string): { adapter: string | null; output: "server" | "static" | "unknown" } {
  const adapterMatch = /\badapter\s*:\s*([A-Za-z_$][\w$]*)\s*\(/.exec(text);
  const output = /\boutput\s*:\s*["']server["']/.test(text) ? "server" : /\boutput\s*:\s*["']static["']/.test(text) ? "static" : "unknown";
  return { adapter: adapterMatch?.[1] ?? null, output };
}

// ---------------------------------------------------------------------------
// sitecms.config: gissa sidor och fält ur koden
// ---------------------------------------------------------------------------

export type GuessedBlock = { key: string; type: "text" | "richtext" | "image" };
export type GuessedPage = { slug: string; title: string; blocks: GuessedBlock[] };

const TYPE_RANK = { text: 0, richtext: 1, image: 2 } as const;

/** "om-oss" → "Om oss", "home" → "Startsida". */
export function humanizeSlug(slug: string): string {
  if (slug === "home" || slug === "index" || slug === "start") return "Startsida";
  const words = slug.replace(/[._-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : slug;
}

/**
 * Gissar sidor och fält ur anropen i koden: `text(content, "home", "hero.title")`,
 * `image(…)`, `block(…)`, `seo(content, "home")` och `editable("home", "hero.title")`. Bara
 * strängliteraler räknas. `image()` ger en bildruta; `block(…).html` en richtext; resten text.
 * Sidor och fält kommer i den ordning de förekommer i `files`.
 */
export function guessPagesFromSources(files: { path: string; text: string }[]): GuessedPage[] {
  const pages = new Map<string, Map<string, GuessedBlock>>();
  const touch = (slug: string) => pages.get(slug) ?? pages.set(slug, new Map()).get(slug)!;
  const call = /\b(text|image|block|editable)\(\s*(?:[A-Za-z_$][\w$.]*\s*,\s*)?(["'])([A-Za-z0-9._-]+)\2\s*,\s*(["'])([A-Za-z0-9._-]+)\4/g;
  const seoCall = /\bseo\(\s*[A-Za-z_$][\w$.]*\s*,\s*(["'])([A-Za-z0-9._-]+)\1/g;
  for (const file of files) {
    // Kommentarer räknas inte (grov rensning av rad- och blockkommentarer utanför strängar räcker här).
    const code = file.text.replace(/\/\*[\s\S]*?\*\//g, " ").replace(/(^|[^:"'])\/\/[^\n]*/g, "$1");
    for (const m of code.matchAll(call)) {
      const [, fn, , slug, , key] = m;
      let type: GuessedBlock["type"] = fn === "image" ? "image" : "text";
      if (fn === "block" && /^\s*\)\s*\.html\b/.test(code.slice(m.index! + m[0].length))) type = "richtext";
      const blocks = touch(slug);
      const existing = blocks.get(key);
      if (!existing || TYPE_RANK[type] > TYPE_RANK[existing.type]) blocks.set(key, { key, type });
    }
    for (const m of code.matchAll(seoCall)) touch(m[2]);
  }
  return [...pages].map(([slug, blocks]) => ({ slug, title: humanizeSlug(slug), blocks: [...blocks.values()] }));
}

/** Texten i `sitecms.config.ts`/`.mjs` för gissade sidor. */
export function renderGuessedConfig(pages: GuessedPage[], bin = "sitecms-astro"): string {
  const s = (v: string) => JSON.stringify(v);
  const out = [
    'import { defineConfig } from "sitecms-astro";',
    "",
    `// Skapad av \`${bin} init\` från anropen i koden (text(), image(), block(), editable()).`,
    "// Granska den: lägg till etiketter, hjälptexter och standardvärden. Fält som bara hämtas",
    "// dynamiskt (variabler som sidnamn) hittas inte.",
    `// \`${bin} sync\` (körs före varje bygge) skapar det som saknas i sitecms.`,
    "// Kundens innehåll skrivs aldrig över.",
    "export default defineConfig({",
    "  pages: [",
  ];
  for (const page of pages) {
    out.push("    {", `      slug: ${s(page.slug)},`, `      title: ${s(page.title)},`, "      blocks: [");
    for (const b of page.blocks) out.push(`        { key: ${s(b.key)}${b.type !== "text" ? `, type: ${s(b.type)}` : ""} },`);
    out.push("      ],", "    },");
  }
  out.push("  ],", "});", "");
  return out.join("\n");
}

const SOURCE_EXT = /\.(astro|ts|tsx|js|jsx|mjs|mts)$/;
const SKIP_DIRS = new Set(["node_modules", ".astro", "dist", ".git", ".vercel", ".netlify"]);

/** Källfilerna under `src/` (högst 2000 filer, högst 300 kB var). */
export function readSourceFiles(cwd: string): { path: string; text: string }[] {
  const files: { path: string; text: string }[] = [];
  const walk = (dir: string, depth: number) => {
    if (depth > 8 || files.length >= 2000) return;
    let entries: string[];
    try {
      entries = readdirSync(dir).sort();
    } catch {
      return;
    }
    for (const name of entries) {
      const full = join(dir, name);
      let st;
      try {
        st = statSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        if (!SKIP_DIRS.has(name)) walk(full, depth + 1);
      } else if (SOURCE_EXT.test(name) && st.size <= 300_000) {
        try {
          files.push({ path: relative(cwd, full).split("\\").join("/"), text: readFileSync(full, "utf8") });
        } catch {
          // Hoppa över filer som inte går att läsa.
        }
      }
    }
  };
  walk(join(cwd, "src"), 0);
  return files;
}
