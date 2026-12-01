/**
 * CLI:ts motor: `init`, `sync`, `pull`, `check` och `doctor`. Ramverksoberoende;
 * adaptrarna (sitecms-next, sitecms-astro …) anropar `runCli()` med sina egna
 * namn och init-steg (routes, layout-instruktioner). Bara Node.
 *
 *   #!/usr/bin/env node
 *   import { runCli } from "sitecms-js/cli";
 *   runCli({ bin: "sitecms-astro", packageName: "sitecms-astro", version, cliFile, … });
 *
 * Det enda som krävs är CMS_API_KEY. CMS_API_URL (default https://sitecms.se)
 * och CMS_SITE (äldre slug-routes) är valfria. Variablerna läses från
 * miljön, eller från .env.local / .env i projektroten (adapterns `envFile` först).
 */
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { DEFAULT_API_URL, apiBase } from "../client.js";
import type { Health } from "../types.js";
import type { SitecmsConfig } from "../config.js";
import {
  addSyncToPrebuild,
  envFileValues,
  findSyncScript,
  maskRevalidateUrl,
  maskUrlsInText,
  parseEnvValue,
  parsePackageJson,
  resolveSiteUrl,
  shortKey,
  upsertEnvText,
} from "./helpers.js";
import type { JsonObject } from "./helpers.js";

export const CONFIG_NAMES = [
  "sitecms.config.ts",
  "sitecms.config.mts",
  "sitecms.config.mjs",
  "sitecms.config.js",
  "sitecms.config.json",
];

export const DOCS_URL = "https://sitecms.se/docs";
/** Abonnemangssidan i panelen som CMS_API_URL pekar på (default https://sitecms.se). */
export function billingUrl(apiUrl: string = DEFAULT_API_URL): string {
  return `${(apiUrl.trim() || DEFAULT_API_URL).replace(/\/+$/, "")}/admin/abonnemang`;
}

export type CliColors = {
  dim(s: string): string;
  bold(s: string): string;
  green(s: string): string;
  red(s: string): string;
  yellow(s: string): string;
  yellowErr(s: string): string;
};

/** Det `init` vet om projektet; skickas till adapterns steg. */
export type InitContext = {
  cwd: string;
  /** package.json (null med --force utan package.json). */
  pkg: JsonObject | null;
  /** dependencies + devDependencies. */
  dependencies: Record<string, string>;
  /** tsconfig.json finns. */
  useTs: boolean;
  /** Sajten nyckeln gäller (svaret från /health). */
  info: Health;
  /** Rader i sammanfattningen. */
  done: string[];
  skipped: string[];
  notes: string[];
  /** Fri yta för adapterns egna värden mellan stegen. */
  state: Record<string, unknown>;
  log(s?: string): void;
  c: CliColors;
  /** Sökväg relativt projektroten, med `/`. */
  rel(path: string): string;
  flag(name: string): boolean;
};

export type CliAdapter = {
  /** Kommandot i package.json-scripts, t.ex. "sitecms" eller "sitecms-next". */
  bin: string;
  /** Det som står efter `npx` i instruktioner (default `bin`), t.ex. "sitecms-js". */
  npx?: string;
  /** npm-paketet som installeras i projektet och som configen importerar `defineConfig` från. */
  packageName: string;
  /** Adapterns version (för `npm install <paket>@^<version>`). */
  version: string;
  /** Absolut sökväg till filen som körs (för omstart med --experimental-strip-types och för sync i init). */
  cliFile: string;
  /** Rubriken i hjälptexten, t.ex. "sitecms-next — koppla en sajt till sitecms". */
  title?: string;
  /** Hjälptextens beskrivning av init (indragna rader). */
  initHelp?: string[];
  /** Byggkommandot i Yarn 2+-tipset, t.ex. "next build". */
  buildCommand?: string;
  /**
   * Env-filen som `init` sparar CMS_API_KEY i och lägger i .gitignore, och som
   * läses först. Default ".env.local"; Nuxt läser bara ".env".
   */
  envFile?: string;
  /**
   * Fler pre-scripts som ska köra `<bin> sync` utöver prebuild, t.ex.
   * `["pregenerate"]` (Nuxt: `nuxt generate` kör inte prebuild). Läggs före
   * huvudscriptet (`generate`) och hoppas över om det redan kör sync.
   */
  syncScripts?: string[];
  /** true om paketversionen i package.json är för gammal och ska uppgraderas. */
  isOutdated?(range: string): boolean;
  /** Ramverkets filer (routes o.s.v.), efter installationen. Skriv aldrig över befintliga filer. */
  writeFiles?(ctx: InitContext): void | Promise<void>;
  /** Utskrift efter sammanfattningen (revalidate-URL, deploy hook …). */
  printSummary?(ctx: InitContext): void;
  /** Utskrift efter "Nästa steg" (layout, komponenter …). */
  printNextSteps?(ctx: InitContext): void;
};

class CliError extends Error {}

const CI_VARS = [
  "CI",
  "CONTINUOUS_INTEGRATION",
  "BUILD_NUMBER",
  "VERCEL",
  "NETLIFY",
  "CF_PAGES",
  "RENDER",
  "GITHUB_ACTIONS",
  "GITLAB_CI",
  "CIRCLECI",
  "BUILDKITE",
  "TRAVIS",
  "JENKINS_URL",
  "TEAMCITY_VERSION",
  "BITBUCKET_BUILD_NUMBER",
  "CODEBUILD_BUILD_ID",
  "TF_BUILD",
  "RAILWAY_ENVIRONMENT",
  "DIGITALOCEAN_APP_ID",
  "AMPLIFY_APP_ID",
];

/** Radbryter vid ord så att varningsrutan inte blir bredare än en vanlig byggloggsrad. */
export function wrapText(text: string, width: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(" ")) {
    if (line && line.length + 1 + word.length > width) {
      lines.push(line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * Texten i varningen när sync svarar `locked: true`. Serverns `message` används om den finns.
 * Länken går till den konfigurerade panelens abonnemangssida (`apiUrl` = CMS_API_URL).
 */
export function lockedWarningLines(serverMessage?: string, apiUrl: string = DEFAULT_API_URL): string[] {
  const clean = (serverMessage ?? "")
    .replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 300);
  const reason = clean ? maskUrlsInText(clean) : "Kontot som äger sajten saknar aktivt abonnemang, så panelen är låst.";
  return [
    "⚠  sitecms: sajtens panel är låst — inga fält synkades.",
    "",
    ...wrapText(reason, 70),
    ...wrapText("Sajten fortsätter visa det innehåll som sparades senast, och bygget påverkas inte.", 70),
    "",
    `Aktivera ett abonnemang: ${billingUrl(apiUrl)}`,
  ];
}

/** Schemaversionen som skickas vid sync: configens egen, 2 när samlingar används, annars 1. */
export function schemaVersionFor(config: Partial<SitecmsConfig>): number {
  if (typeof config.version === "number") return config.version;
  return Array.isArray(config.collections) && config.collections.length > 0 ? 2 : 1;
}

const COLLECTION_KEYS = ["key", "label", "singular", "description", "titleField", "slug", "sortable"] as const;
const FIELD_KEYS = ["key", "type", "label", "help", "required", "options", "maxLength", "multiline", "min", "max", "integer"] as const;

function pick(source: unknown, keys: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!source || typeof source !== "object") return out;
  for (const key of keys) {
    const value = (source as Record<string, unknown>)[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

/**
 * `collections` i det JSON-format sitecms dokumenterat för schema-sync v2
 * (docs/RELEASE-1.0.md Fas 2): bara kända nycklar, i deklarationens ordning,
 * utan `undefined`. Värdena skickas som de är — sitecms validerar och svarar
 * med svenska fel per fält. Saknas `collections` i configen skickas inget
 * (då rör sitecms inte befintliga samlingar, inte ens med --prune).
 */
export function collectionsForSync(collections: unknown): Record<string, unknown>[] | undefined {
  if (!Array.isArray(collections)) return undefined;
  return collections.map((collection) => {
    const out = pick(collection, COLLECTION_KEYS);
    const fields = (collection as { fields?: unknown } | null)?.fields;
    out.fields = Array.isArray(fields) ? fields.map((field) => pick(field, FIELD_KEYS)) : fields;
    return out;
  });
}

/** Rader som beskriver `collections` i svaret från POST …/schema (tom lista om fältet saknas). */
/** `ok` = klart, `warn` = varning, `item` = rad i en varningslista. */
export type SyncLine = { kind: "ok" | "warn" | "item"; text: string };

export function collectionSyncLines(report: unknown): SyncLine[] {
  if (!report || typeof report !== "object") return [];
  const r = report as {
    created?: number;
    updated?: number;
    pruned?: { collections?: number; fields?: number };
    orphans?: { collection: string; field: string }[];
    orphanCollections?: string[];
  };
  const n = (value: unknown) => (typeof value === "number" ? value : 0);
  const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const prunedCollections = n(r.pruned?.collections);
  const prunedFields = n(r.pruned?.fields);
  const lines: SyncLine[] = [
    {
      kind: "ok",
      text:
        `Samlingar: skapade ${n(r.created)}, uppdaterade ${n(r.updated)}` +
        (prunedCollections || prunedFields
          ? `, tog bort ${plural(prunedCollections, "samling", "samlingar")} och ${plural(prunedFields, "fält", "fält")}`
          : "") +
        ".",
    },
  ];
  const orphans = Array.isArray(r.orphans) ? r.orphans : [];
  if (orphans.length) {
    lines.push({
      kind: "warn",
      text: `${plural(orphans.length, "fält", "fält")} i samlingar finns i sitecms men inte i configen (döljs, datat behålls; kör med --prune för att ta bort):`,
    });
    for (const o of orphans.slice(0, 20)) lines.push({ kind: "item", text: `  • ${o.collection} / ${o.field}` });
    if (orphans.length > 20) lines.push({ kind: "item", text: `  … och ${orphans.length - 20} till` });
  }
  const orphanCollections = Array.isArray(r.orphanCollections) ? r.orphanCollections : [];
  if (orphanCollections.length) {
    lines.push({
      kind: "warn",
      text: `${plural(orphanCollections.length, "samling", "samlingar")} finns i sitecms men inte i configen (behålls; kör med --prune för att ta bort): ${orphanCollections.join(", ")}`,
    });
  }
  return lines;
}

/** Dagens datum (lokal tid) som YYYY-MM-DD, t.ex. i kommentaren när en nyckel ersätts. */
export function today(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Enkel .gitignore-matchning för filer i projektroten: true om mönstret (en
 * rad ur .gitignore) täcker `file`. Stöder `*`, `?` och inledande `/` eller `**`-prefix;
 * mönster med `/` i mitten eller som slutar på `/` (kataloger) matchar inte.
 */
export function gitignoreMatches(pattern: string, file: string): boolean {
  if (pattern.endsWith("/")) return false;
  const p = pattern.replace(/^\//, "").replace(/^\*\*\//, "");
  if (p.includes("/")) return false;
  const source = p
    .split("")
    .map((ch) => (ch === "*" ? "[^/]*" : ch === "?" ? "[^/]" : ch.replace(/[.+^${}()|[\]\\]/g, "\\$&")))
    .join("");
  return new RegExp(`^${source}$`).test(file);
}

type SchemaPageLike = {
  slug: string;
  title: string;
  description?: string | null;
  blocks?: { key: string; type?: string; label?: string | null; help?: string | null; default?: string }[];
};

/** En samling i svaret från GET …/schema (Fas 2). `hidden` = fält som inte längre deklareras. */
type SchemaCollectionLike = {
  key: string;
  label: string;
  singular?: string | null;
  description?: string | null;
  titleField?: string | null;
  slug?: boolean;
  sortable?: boolean;
  fields?: {
    key: string;
    type?: string;
    label?: string | null;
    help?: string | null;
    required?: boolean;
    options?: { value: string; label?: string | null }[];
    maxLength?: number | null;
    multiline?: boolean;
    min?: number | null;
    max?: number | null;
    integer?: boolean;
    hidden?: boolean;
  }[];
};

/**
 * Samlingarna som rader i sitecms.config (indrag 4), så att en `sync` direkt
 * efter init inte ändrar något: bara satta värden skrivs (sitecms fyller i
 * samma standardvärden igen), dolda fält utelämnas (de är redan orphans i
 * sitecms och förblir det), och ordningen är densamma som i sitecms.
 */
export function renderCollections(collections: SchemaCollectionLike[]): string[] {
  const s = (v: unknown) => JSON.stringify(v);
  const out: string[] = [];
  for (const col of collections) {
    out.push("    {", `      key: ${s(col.key)},`, `      label: ${s(col.label)},`);
    if (col.singular && col.singular !== col.label) out.push(`      singular: ${s(col.singular)},`);
    if (col.description) out.push(`      description: ${s(col.description)},`);
    if (col.titleField) out.push(`      titleField: ${s(col.titleField)},`);
    if (col.slug) out.push("      slug: true,");
    if (col.sortable) out.push("      sortable: true,");
    out.push("      fields: [");
    for (const f of col.fields ?? []) {
      if (f.hidden) continue;
      const parts = [`key: ${s(f.key)}`];
      if (f.type && f.type !== "text") parts.push(`type: ${s(f.type)}`);
      if (f.label) parts.push(`label: ${s(f.label)}`);
      if (f.help) parts.push(`help: ${s(f.help)}`);
      if (f.required) parts.push("required: true");
      if (Array.isArray(f.options)) {
        const plain = f.options.every((o) => !o.label || o.label === o.value);
        const options = f.options.map((o) => (plain ? s(o.value) : `{ value: ${s(o.value)}, label: ${s(o.label ?? o.value)} }`));
        parts.push(`options: [${options.join(", ")}]`);
      }
      if (typeof f.maxLength === "number") parts.push(`maxLength: ${f.maxLength}`);
      if (f.multiline) parts.push("multiline: true");
      if (typeof f.min === "number") parts.push(`min: ${f.min}`);
      if (typeof f.max === "number") parts.push(`max: ${f.max}`);
      if (f.integer) parts.push("integer: true");
      out.push(`        { ${parts.join(", ")} },`);
    }
    out.push("      ],", "    },");
  }
  return out;
}

const EXAMPLE_PAGES: SchemaPageLike[] = [
  {
    slug: "home",
    title: "Startsida",
    blocks: [
      { key: "hero.title", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
      { key: "hero.image", type: "image", label: "Hero-bild" },
      { key: "intro.body", type: "richtext", label: "Ingress" },
    ],
  },
];

type Env = { apiUrl: string; site: string; apiKey: string };

/**
 * Kör CLI:t med adapterns namn och steg. Läser argumenten från
 * `process.argv` (eller `argv`), skriver till stdout/stderr och sätter
 * `process.exitCode` (vid fel `process.exit(1)`).
 */
export async function runCli(adapter: CliAdapter, argv: string[] = process.argv.slice(2)): Promise<void> {
  const bin = adapter.bin;
  const npx = adapter.npx ?? bin;
  const envFile = adapter.envFile?.trim() || ".env.local";
  /** Env-filerna som läses, i prioritetsordning (adapterns först). */
  const envFiles = [...new Set([envFile, ".env.local", ".env"])];
  const cwd = process.cwd();
  const args = argv;
  /** Variabler som var satta innan env-filerna lästes in. */
  const shellEnv = new Set(Object.keys(process.env).filter((k) => (process.env[k] ?? "").trim() !== ""));
  const VALUE_OPTIONS = new Set(["config"]);
  const positionals: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      if (VALUE_OPTIONS.has(a.slice(2))) i++;
      continue;
    }
    if (a.startsWith("-")) continue;
    positionals.push(a);
  }
  const command = args.includes("--help") || args.includes("-h") ? "help" : (positionals[0] ?? "help");
  const flag = (name: string) => args.includes(`--${name}`);
  const option = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };

  const c: CliColors = {
    dim: (s) => (process.stdout.isTTY ? `\x1b[2m${s}\x1b[0m` : s),
    bold: (s) => (process.stdout.isTTY ? `\x1b[1m${s}\x1b[0m` : s),
    green: (s) => (process.stdout.isTTY ? `\x1b[32m${s}\x1b[0m` : s),
    red: (s) => (process.stderr.isTTY ? `\x1b[31m${s}\x1b[0m` : s),
    yellow: (s) => (process.stdout.isTTY ? `\x1b[33m${s}\x1b[0m` : s),
    yellowErr: (s) => (process.stderr.isTTY ? `\x1b[33m${s}\x1b[0m` : s),
  };
  const log = (s = "") => console.log(s);
  const fail = (s: string): never => {
    throw new CliError(s);
  };
  const rel = (path: string) => relative(cwd, path).split("\\").join("/") || ".";
  const envVar = (name: string) => (process.env[name] ?? "").trim();

  /** Laddar env-filerna (adapterns `envFile`, .env.local, .env) utan att skriva över befintliga variabler. */
  function loadEnvFiles() {
    for (const file of envFiles) {
      const path = resolve(cwd, file);
      if (!existsSync(path)) continue;
      for (const raw of readFileSync(path, "utf8").split(/\r?\n/)) {
        const line = raw.trim();
        if (!line || line.startsWith("#")) continue;
        const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
        if (!m) continue;
        const [, key, rawValue] = m;
        if (process.env[key] !== undefined) continue;
        process.env[key] = parseEnvValue(rawValue);
      }
    }
  }

  /** CMS_API_KEY krävs; CMS_API_URL och CMS_SITE är valfria. null om nyckeln saknas. */
  function readEnv(): Env | null {
    const apiKey = envVar("CMS_API_KEY");
    if (!apiKey) return null;
    return { apiUrl: (envVar("CMS_API_URL") || DEFAULT_API_URL).replace(/\/+$/, ""), site: envVar("CMS_SITE"), apiKey };
  }

  const describeTarget = (env: Env) => (env.site ? `${env.apiUrl} (${env.site})` : env.apiUrl);

  async function api(env: Env, method: "GET" | "POST", path: string, body?: unknown) {
    const res = await fetch(`${apiBase(env.apiUrl, env.site)}${path}`, {
      method,
      headers: { "x-api-key": env.apiKey, "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    }).catch((err: unknown) => fail(`Kunde inte nå ${env.apiUrl}: ${err instanceof Error ? err.message : String(err)}`));
    const json = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { status: res.status, json };
  }

  function isCI(): boolean {
    return CI_VARS.some((name) => {
      const value = envVar(name).toLowerCase();
      return value !== "" && value !== "false" && value !== "0";
    });
  }

  /** Tydlig ruta på stderr, syns även i långa bygg-loggar. */
  function warnBox(lines: string[]) {
    const width = Math.max(...lines.map((l) => l.length));
    const border = "─".repeat(width + 2);
    const out = [`┌${border}┐`, ...lines.map((l) => `│ ${l.padEnd(width)} │`), `└${border}┘`];
    console.error(c.yellowErr(out.join("\n")));
  }

  function findConfigPath(): string | null {
    for (const name of CONFIG_NAMES) {
      const path = resolve(cwd, name);
      if (existsSync(path)) return path;
    }
    return null;
  }

  function findConfig(): string {
    const explicit = option("config");
    if (explicit) {
      const path = resolve(cwd, explicit);
      if (!existsSync(path)) fail(`Hittar inte ${explicit}.`);
      return path;
    }
    return findConfigPath() ?? fail(`Hittar ingen ${CONFIG_NAMES[0]} (eller .mjs/.js/.json) i ${cwd}. Kör \`npx ${npx} init\`.`);
  }

  async function loadConfig(path: string): Promise<SitecmsConfig> {
    if (path.endsWith(".json")) return JSON.parse(readFileSync(path, "utf8")) as SitecmsConfig;

    // En .ts-fil i ett projekt utan "type": "module" ger annars en varning från
    // Node. En tillfällig .mts-kopia bredvid originalet läses alltid som ESM
    // och löser importer från samma node_modules.
    let importPath = path;
    let tempCopy: string | null = null;
    if (path.endsWith(".ts")) {
      tempCopy = resolve(dirname(path), `.sitecms.config.${process.pid}.mts`);
      writeFileSync(tempCopy, readFileSync(path, "utf8"));
      importPath = tempCopy;
    }

    try {
      const mod = (await import(pathToFileURL(importPath).href)) as { default?: SitecmsConfig };
      if (!mod.default) fail(`${rel(path)} måste ha en default-export (export default defineConfig({...})).`);
      return mod.default!;
    } catch (err) {
      const code = (err as { code?: string }).code;
      // Äldre Node utan inbyggt TypeScript-stöd: kör om med --experimental-strip-types.
      if (code === "ERR_UNKNOWN_FILE_EXTENSION" && /\.m?ts$/.test(path) && !process.env.__SITECMS_REEXEC) {
        if (tempCopy) rmSync(tempCopy, { force: true });
        const r = spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", adapter.cliFile, ...args], {
          stdio: "inherit",
          env: { ...process.env, __SITECMS_REEXEC: "1" },
        });
        process.exit(r.status ?? 1);
      }
      throw err;
    } finally {
      if (tempCopy) rmSync(tempCopy, { force: true });
    }
  }

  // -------------------------------------------------------------------------
  // sync / pull / check
  // -------------------------------------------------------------------------

  async function sync() {
    const env = readEnv();
    if (!env) {
      if (isCI()) {
        warnBox([
          "⚠  sitecms: CMS_API_KEY saknas i byggmiljön.",
          "",
          "Innehållsstrukturen (sitecms.config) synkades INTE till sitecms,",
          "och sajten kan inte hämta innehåll från sitecms utan nyckeln.",
          "",
          "Lägg in CMS_API_KEY som miljövariabel hos ditt webbhotell",
          "(Vercel, Netlify, Cloudflare, egen server …) och deploya om.",
          "Nyckeln finns under Integration för sajten i sitecms-panelen.",
        ]);
      } else {
        console.error(c.yellowErr(`⚠ CMS_API_KEY saknas (miljövariabel eller ${envFile}).`));
      }
      if (flag("strict")) fail("Avbryter (--strict).");
      log(c.dim(`Hoppar över schema-sync. Kör \`npx ${npx} init\`, eller använd --strict för att låta bygget faila.`));
      return;
    }
    const configPath = findConfig();
    const config = await loadConfig(configPath);
    // Sajtens adress skickas bara från produktionsbyggen: sitecms sätter
    // revalidate-URL:en från den när den är tom, och en preview-adress skulle
    // annars bli kvar för alltid.
    const { siteUrl: site, skipped } = resolveSiteUrl(process.env);
    const collections = collectionsForSync(config.collections);
    const body = {
      version: schemaVersionFor(config),
      ...config,
      ...(collections ? { collections } : {}),
      ...(flag("prune") ? { prune: true } : {}),
      ...(site ? { siteUrl: site.url } : {}),
    };

    log(c.dim(`sitecms: synkar ${rel(configPath)} → ${describeTarget(env)}`));
    if (site) log(c.dim(`sitecms: sajtens adress ${site.url} (från ${site.source})`));
    for (const s of skipped) log(c.dim(`sitecms: ${s.source} skickas inte som sajtens adress (${s.reason}).`));
    const previewSkipped = !site && skipped.some((s) => s.reason !== "ogiltig adress");
    const { status, json } = await api(env, "POST", "/schema", body);

    if (status !== 200 || !json?.ok) {
      const issues = Array.isArray(json?.issues) ? (json!.issues as unknown[]) : [];
      const lines = issues.map((issue) => `  • ${typeof issue === "string" ? issue : JSON.stringify(issue)}`);
      fail([`Schema-sync misslyckades (HTTP ${status}): ${String(json?.error ?? "okänt fel")}`, ...lines].join("\n"));
    }

    // Låst sajt (kontot saknar abonnemang): servern svarar 200 med locked: true och skriver inget.
    // Varna tydligt men avsluta med exit 0 — kundens bygge får aldrig brytas av en obetald faktura.
    if (json!.locked === true) {
      warnBox(lockedWarningLines(typeof json!.message === "string" ? json!.message : undefined, env.apiUrl));
      return;
    }

    const created = json!.created as { pages: number; blocks: number };
    const updated = json!.updated as { pages: number; blocks: number };
    const pruned = (json!.pruned as { pages: number; blocks: number } | undefined) ?? { pages: 0, blocks: 0 };
    const orphans = (json!.orphans as { pageSlug: string; key: string }[] | undefined) ?? [];

    log(
      c.green("✔ ") +
        `Skapade ${created.pages} sidor och ${created.blocks} fält, uppdaterade ${updated.pages} sidor och ${updated.blocks} fält` +
        (pruned.pages || pruned.blocks ? `, tog bort ${pruned.pages} sidor och ${pruned.blocks} fält` : "") +
        ".",
    );
    if (orphans.length) {
      log(c.yellow(`⚠ ${orphans.length} fält finns i sitecms men inte i configen (behålls; kör med --prune för att ta bort):`));
      for (const o of orphans.slice(0, 20)) log(c.yellow(`  • ${o.pageSlug} / ${o.key}`));
      if (orphans.length > 20) log(c.yellow(`  … och ${orphans.length - 20} till`));
    }
    // Fas 2: `collections` finns i svaret bara när configen deklarerade samlingar.
    for (const line of collectionSyncLines(json!.collections)) {
      log(line.kind === "ok" ? c.green("✔ ") + line.text : c.yellow(line.kind === "warn" ? `⚠ ${line.text}` : line.text));
    }

    if (typeof json!.revalidateUrl === "string" && json!.revalidateUrl) {
      // Maskas: en deploy hook-URL är en hemlighet och byggloggar kan vara publika.
      log(c.green("✔ ") + `Revalidate-URL: ${maskRevalidateUrl(json!.revalidateUrl)}`);
    } else if (json!.revalidateUrl === null && (site || isCI())) {
      log(c.yellow("⚠ Ingen revalidate-URL i sitecms — ändringar syns först vid nästa deploy."));
      log(
        c.dim(
          site
            ? `  ${site.url} godtogs inte (måste vara en publik https-adress). Fyll i URL:en under Integration i panelen.`
            : previewSkipped
              ? "  Preview-bygge: sajtens adress skickas bara från produktionsbygget. Sätt SITE_URL=https://din-domän.se\n" +
                "  i produktionsmiljön, eller fyll i URL:en under Integration i panelen."
              : "  Sätt SITE_URL=https://din-domän.se i byggmiljön, eller fyll i URL:en under Integration i panelen.",
        ),
      );
    }
  }

  async function pull() {
    const env = readEnv() ?? fail(`CMS_API_KEY saknas. Kör \`npx ${npx} init\` eller sätt CMS_API_KEY.`);
    const { status, json } = await api(env, "GET", "/schema");
    if (status !== 200) fail(`HTTP ${status}: ${String(json?.error ?? "okänt fel")}`);
    log(JSON.stringify(json, null, 2));
  }

  /** Skriver ut webhook-status från health (om sitecms-versionen skickar den). */
  function printWebhookStatus(health: Partial<Health>) {
    if (!("revalidateUrl" in health) && !health.webhook) return; // äldre sitecms
    const url = health.revalidateUrl;
    if (!url) {
      log(c.yellow("⚠ Ingen revalidate-URL — ändringar syns först vid nästa deploy."));
      log(c.dim("  Fyll i den under Integration i sitecms-panelen (eller kör sync i byggmiljön med SITE_URL satt)."));
      return;
    }
    const w = health.webhook;
    let last = "inget anrop ännu";
    if (w?.lastStatus === "ok") last = `ok${w.lastAt ? ` (${w.lastAt})` : ""}`;
    else if (w?.lastStatus === "failed") last = `failed${w.lastError ? ` (${maskUrlsInText(w.lastError)})` : ""}`;
    // Maskas: en deploy hook-URL är en hemlighet och loggar kan vara publika.
    const line = `Revalidate-URL: ${maskRevalidateUrl(url)} — senaste anrop: ${last}`;
    log(w?.lastStatus === "failed" ? c.yellow(`⚠ ${line}`) : c.green("✔ ") + line);
  }

  async function check() {
    const env =
      readEnv() ?? fail(`CMS_API_KEY saknas. Kör \`npx ${npx} init\` eller sätt CMS_API_KEY (miljövariabel eller ${envFile}).`);
    const { status, json } = await api(env, "GET", "/health");
    if (status === 401) fail(`API-nyckeln godkändes inte av ${describeTarget(env)} (HTTP 401): ${String(json?.error ?? "")}`);
    if (status !== 200) fail(`HTTP ${status}: ${String(json?.error ?? "okänt fel")}`);
    const health = json as unknown as Health;
    log(
      c.green("✔ ") +
        `Ansluten till "${health.site.name}" (${health.site.slug}) via ${env.apiUrl} — ${health.pages} sidor, senaste sync: ${health.lastSchemaSyncAt ?? "aldrig"}.`,
    );
    printWebhookStatus(health);
  }

  // -------------------------------------------------------------------------
  // doctor
  // -------------------------------------------------------------------------

  /** Var en variabel kommer ifrån: miljön, eller env-filerna. */
  function envSource(name: string): string {
    if (shellEnv.has(name)) return "miljön";
    const where: string[] = [];
    for (const file of envFiles) {
      const path = resolve(cwd, file);
      if (existsSync(path) && envFileValues(readFileSync(path, "utf8"), name).some(Boolean)) where.push(file);
    }
    return where.length ? where.join(" och ") : "miljön";
  }

  async function doctor() {
    let errors = 0;
    let warnings = 0;
    const ok = (s: string) => log(c.green("✔ ") + s);
    const warn = (s: string, hint?: string) => {
      warnings++;
      log(c.yellow(`⚠ ${s}`));
      if (hint) log(c.dim(`  ${hint}`));
    };
    const error = (s: string, hint?: string) => {
      errors++;
      console.error(c.red(`✖ ${s}`));
      if (hint) console.error(c.dim(`  ${hint}`));
    };

    log(c.bold(`${bin} doctor`) + c.dim(` — ${cwd}`));
    log("");

    // Node
    const [major, minor] = process.versions.node.split(".").map(Number);
    if (major > 18 || (major === 18 && minor >= 17)) ok(`Node ${process.versions.node}`);
    else error(`Node ${process.versions.node} är för gammal`, "sitecms kräver Node 18.17 eller senare.");

    // package.json + paketet
    const pkgPath = resolve(cwd, "package.json");
    let pkg: JsonObject | null = null;
    if (existsSync(pkgPath)) {
      try {
        pkg = parsePackageJson(readFileSync(pkgPath, "utf8")).data;
      } catch (err) {
        error(`package.json är inte giltig JSON (${err instanceof Error ? err.message : String(err)})`);
      }
    } else {
      warn("Ingen package.json i katalogen", `Kör ${bin} doctor i projektets rotkatalog.`);
    }
    if (pkg) {
      const deps = {
        ...((pkg.dependencies as Record<string, string> | undefined) ?? {}),
        ...((pkg.devDependencies as Record<string, string> | undefined) ?? {}),
      };
      const range = deps[adapter.packageName];
      if (!range) warn(`${adapter.packageName} finns inte i package.json`, `Installera: npm install ${adapter.packageName}@^${adapter.version}`);
      else if (adapter.isOutdated?.(range)) warn(`${adapter.packageName} ${range} är för gammal`, `Uppgradera: npm install ${adapter.packageName}@^${adapter.version}`);
      else ok(`${adapter.packageName} ${range} i package.json`);
      const syncIn = findSyncScript(pkg.scripts, bin);
      if (syncIn) ok(`scripts.${syncIn} kör ${bin} sync`);
      else warn(`Inget script kör ${bin} sync`, `Lägg till "prebuild": "${bin} sync" (eller kör \`npx ${npx} init\`).`);
    }

    // Miljövariabler
    const env = readEnv();
    if (env) ok(`CMS_API_KEY finns (${envSource("CMS_API_KEY")}, ${shortKey(env.apiKey)})`);
    else error("CMS_API_KEY saknas", `Kör \`npx ${npx} init <nyckel>\` eller sätt CMS_API_KEY i ${envFile} och hos webbhotellet.`);
    if (envVar("CMS_API_URL")) log(c.dim(`  CMS_API_URL=${envVar("CMS_API_URL")} (${envSource("CMS_API_URL")})`));
    if (envVar("CMS_SITE")) {
      warn(`CMS_SITE=${envVar("CMS_SITE")} är satt (${envSource("CMS_SITE")})`, "Den behövs inte längre — nyckeln identifierar sajten. Ta bort den.");
    }

    // Config
    const configPath = option("config") ? resolve(cwd, option("config")!) : findConfigPath();
    if (!configPath || !existsSync(configPath)) {
      warn(`Hittar ingen ${CONFIG_NAMES[0]} (eller .mjs/.js/.json)`, `Kör \`npx ${npx} init\` för att skapa en.`);
    } else {
      try {
        const config = await loadConfig(configPath);
        const pages = Array.isArray(config?.pages) ? config.pages : null;
        if (!pages) {
          error(`${rel(configPath)} saknar pages`, "Configen måste ha en lista pages (kan vara tom).");
        } else {
          const blocks = pages.reduce((n, p) => n + (Array.isArray(p.blocks) ? p.blocks.length : 0), 0);
          const collections = Array.isArray(config.collections) ? config.collections.length : 0;
          ok(
            `${rel(configPath)}: ${pages.length} ${pages.length === 1 ? "sida" : "sidor"}, ${blocks} fält` +
              (collections ? `, ${collections} ${collections === 1 ? "samling" : "samlingar"} (schemaversion 2)` : ""),
          );
          const bad = pages.filter((p) => typeof p?.slug !== "string" || !/^[a-z0-9][a-z0-9._-]*$/.test(p.slug));
          if (bad.length) warn(`${bad.length} sidor har ogiltig slug`, "Slug: gemener, siffror, punkt, bindestreck, understreck.");
        }
      } catch (err) {
        error(`${rel(configPath)} gick inte att läsa: ${err instanceof Error ? err.message : String(err)}`);
      }
    }

    // sitecms
    if (env) {
      let res: { status: number; json: Record<string, unknown> | null } | null = null;
      try {
        res = await api(env, "GET", "/health");
      } catch (err) {
        error(err instanceof Error ? err.message : String(err));
      }
      if (res?.status === 200 && res.json?.ok) {
        const health = res.json as unknown as Health;
        ok(`Ansluten till "${health.site.name}" (${health.site.slug}) via ${env.apiUrl} — ${health.pages} sidor, senaste sync: ${health.lastSchemaSyncAt ?? "aldrig"}`);
        const before = warnings;
        printWebhookStatus(health);
        if (!health.revalidateUrl && ("revalidateUrl" in health || health.webhook)) warnings = before + 1;
        else if (health.webhook?.lastStatus === "failed") warnings = before + 1;
      } else if (res?.status === 401) {
        error(`API-nyckeln godkändes inte av ${describeTarget(env)} (HTTP 401)`, "Kopiera nyckeln igen under Integration för sajten i sitecms-panelen.");
      } else if (res) {
        error(`sitecms svarade HTTP ${res.status}: ${String(res.json?.error ?? "okänt fel")}`);
      }
    }

    log("");
    if (errors) {
      console.error(c.red(`${errors} fel, ${warnings} varningar.`) + c.dim(` Mer: ${DOCS_URL}`));
      process.exitCode = 1;
    } else if (warnings) {
      log(c.yellow(`Inga fel, ${warnings} ${warnings === 1 ? "varning" : "varningar"}.`) + c.dim(` Mer: ${DOCS_URL}`));
    } else {
      log(c.green("Allt ser bra ut."));
    }
  }

  // -------------------------------------------------------------------------
  // init
  // -------------------------------------------------------------------------

  function readPackageJson(path: string): JsonObject | null {
    if (!existsSync(path)) return null;
    try {
      return parsePackageJson(readFileSync(path, "utf8")).data;
    } catch (err) {
      return fail(
        `${rel(path)} är inte giltig JSON (${err instanceof Error ? err.message : String(err)}).\n` +
          "  Rätta filen och kör init igen — inget har ändrats.",
      );
    }
  }

  function dependencies(pkg: JsonObject | null): Record<string, string> {
    return {
      ...((pkg?.dependencies as Record<string, string> | undefined) ?? {}),
      ...((pkg?.devDependencies as Record<string, string> | undefined) ?? {}),
    };
  }

  async function promptKey(): Promise<string> {
    if (!process.stdin.isTTY) {
      fail(
        "Ingen API-nyckel angiven.\n" +
          `  Kör \`npx ${npx} init <nyckel>\` eller sätt CMS_API_KEY i miljön/${envFile}.\n` +
          "  Nyckeln finns under Integration för sajten i sitecms-panelen.",
      );
    }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      const answer = (await rl.question("API-nyckel (Integration för sajten i sitecms-panelen): ")).trim();
      return answer || fail("Ingen nyckel angiven.");
    } finally {
      rl.close();
    }
  }

  async function confirm(question: string): Promise<boolean> {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return /^(j|ja|y|yes)$/i.test((await rl.question(`${question} [j/N] `)).trim());
    } finally {
      rl.close();
    }
  }

  function ensureGitignore(path: string): "created" | "appended" | "ok" {
    if (!existsSync(path)) {
      writeFileSync(path, `${envFile}\n`);
      return "created";
    }
    const text = readFileSync(path, "utf8");
    const covered = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && !l.startsWith("!"))
      .some((p) => gitignoreMatches(p, envFile));
    if (covered) return "ok";
    const eol = text.includes("\r\n") ? "\r\n" : "\n";
    const sep = text === "" || text.endsWith("\n") ? "" : eol;
    writeFileSync(path, `${text}${sep}${envFile}${eol}`);
    return "appended";
  }

  function renderConfig(pages: SchemaPageLike[], fromSchema: boolean, collections: SchemaCollectionLike[] = []): string {
    const s = (v: string) => JSON.stringify(v);
    const out = [`import { defineConfig } from "${adapter.packageName}";`, ""];
    out.push(
      fromSchema
        ? `// Skapad av \`${bin} init\` från strukturen som redan finns i sitecms.`
        : `// Exempel skapat av \`${bin} init\` — byt mot sajtens egna sidor och fält.`,
      `// \`${bin} sync\` (körs före varje bygge) skapar det som saknas i sitecms.`,
      "// Kundens innehåll skrivs aldrig över.",
      "export default defineConfig({",
      "  pages: [",
    );
    for (const page of pages) {
      out.push("    {", `      slug: ${s(page.slug)},`, `      title: ${s(page.title)},`);
      if (page.description) out.push(`      description: ${s(page.description)},`);
      out.push("      blocks: [");
      for (const b of page.blocks ?? []) {
        const fields = [`key: ${s(b.key)}`];
        if (b.type && b.type !== "text") fields.push(`type: ${s(b.type)}`);
        if (b.label) fields.push(`label: ${s(b.label)}`);
        if (b.help) fields.push(`help: ${s(b.help)}`);
        if (b.default) fields.push(`default: ${s(b.default)}`);
        out.push(`        { ${fields.join(", ")} },`);
      }
      out.push("      ],", "    },");
    }
    out.push("  ],");
    if (collections.length) out.push("  collections: [", ...renderCollections(collections), "  ],");
    out.push("});", "");
    return out.join("\n");
  }

  function installCommand(): { cmd: string; args: string[] } {
    // cmd.exe tolkar ^ som escape-tecken utanför citattecken.
    const raw = `${adapter.packageName}@^${adapter.version}`;
    const spec = process.platform === "win32" ? `"${raw}"` : raw;
    const has = (f: string) => existsSync(resolve(cwd, f));
    if (has("pnpm-lock.yaml")) return { cmd: "pnpm", args: ["add", spec] };
    if (has("yarn.lock")) return { cmd: "yarn", args: ["add", spec] };
    if (has("bun.lockb") || has("bun.lock")) return { cmd: "bun", args: ["add", spec] };
    return { cmd: "npm", args: ["install", spec] };
  }

  async function init() {
    const done: string[] = [];
    const skipped: string[] = [];
    const notes: string[] = [];
    const force = flag("force");

    // 1. package.json kontrolleras (och parsas) innan något skrivs, så att ett
    //    fel aldrig lämnar ett halvfärdigt resultat efter sig.
    const pkgPath = resolve(cwd, "package.json");
    let pkg = readPackageJson(pkgPath);
    if (!pkg && !force) {
      fail(
        `Hittar ingen package.json i ${cwd}.\n` +
          `  Kör \`npx ${npx} init\` i projektets rotkatalog (där package.json finns).\n` +
          `  Vill du ändå bara spara CMS_API_KEY i ${envFile} här: lägg till --force.`,
      );
    }

    // 2. Nyckel: argument → CMS_API_KEY (miljö/env-filen) → fråga.
    const key = (positionals[1] ?? "").trim() || envVar("CMS_API_KEY") || (await promptKey());

    // 3. Validera mot sitecms. Allt init gör använder nyckel-routerna
    //    (/api/v1/site/…), aldrig CMS_SITE: en ny nyckel för en annan sajt får
    //    inte krocka med en gammal CMS_SITE.
    const keyEnv: Env = { apiUrl: (envVar("CMS_API_URL") || DEFAULT_API_URL).replace(/\/+$/, ""), site: "", apiKey: key };
    log(c.dim(`sitecms: kontrollerar nyckeln mot ${keyEnv.apiUrl} …`));
    const health = await api(keyEnv, "GET", "/health");
    if (health.status === 401) {
      fail(
        "API-nyckeln godkändes inte av sitecms (HTTP 401).\n" +
          "  Kopiera nyckeln igen under Integration för sajten i sitecms-panelen och kör\n" +
          `  \`npx ${npx} init <nyckel>\`.`,
      );
    }
    if (health.status !== 200 || !health.json?.ok) {
      fail(`Kunde inte verifiera nyckeln (HTTP ${health.status}): ${String(health.json?.error ?? "okänt fel")}`);
    }
    const info = health.json as unknown as Health;
    log(c.green("✔ ") + `Nyckeln gäller sajten "${info.site.name}" (${info.site.slug}).`);

    // 4. Äldre projekt: CMS_SITE gör att sajten använder slug-routerna.
    const cmsSite = envVar("CMS_SITE");
    if (cmsSite) {
      const where = envSource("CMS_SITE");
      const lines =
        cmsSite === info.site.slug
          ? [
              `⚠  CMS_SITE=${cmsSite} är satt (${where}).`,
              "",
              "Den behövs inte längre — nyckeln identifierar sajten. Med CMS_SITE satt",
              "använder sajten de äldre slug-routerna (fungerar, men ta gärna bort",
              `CMS_SITE från ${where} och hos webbhotellet).`,
            ]
          : [
              `⚠  CMS_SITE=${cmsSite} är satt (${where}), men nyckeln gäller sajten "${info.site.slug}".`,
              "",
              "Med CMS_SITE satt hämtar sajten innehåll via /api/v1/sites/" + cmsSite + "/…,",
              "och den nya nyckeln godkänns inte där. Ta bort CMS_SITE från",
              `${where} och hos webbhotellet — nyckeln identifierar sajten.`,
              "(init använder nyckeln och påverkas inte.)",
            ];
      warnBox(lines);
      notes.push(`Ta bort CMS_SITE (${where} och hos webbhotellet) — nyckeln identifierar sajten.`);
    }

    // 5. En annan CMS_API_KEY i env-filen ersätts bara efter bekräftelse.
    const envPath = resolve(cwd, envFile);
    const envText = existsSync(envPath) ? readFileSync(envPath, "utf8") : null;
    const otherKeys = envText === null ? [] : envFileValues(envText, "CMS_API_KEY").filter((v) => v !== key);
    if (otherKeys.length && !force) {
      const question = `${envFile} har redan en annan CMS_API_KEY (${shortKey(otherKeys[0])}). Ersätta den? Den gamla raden kommenteras ut.`;
      if (!process.stdin.isTTY) {
        fail(
          `${envFile} har redan en annan CMS_API_KEY (${shortKey(otherKeys[0])}).\n` +
            "  Kör med --force för att ersätta den (den gamla raden kommenteras ut, inget raderas).\n" +
            "  Inget har ändrats.",
        );
      }
      if (!(await confirm(question))) fail("Avbrutet — inget har ändrats.");
    }

    process.env.CMS_API_KEY = key;

    // 6. env-filen (default .env.local)
    const envEdit = upsertEnvText(envText, "CMS_API_KEY", key, today(), `${bin} init`);
    if (envEdit.result !== "unchanged") writeFileSync(envPath, envEdit.text);
    if (envEdit.result === "created") done.push(`${envFile} (CMS_API_KEY)`);
    else if (envEdit.result === "appended") done.push(`CMS_API_KEY i ${envFile}`);
    else if (envEdit.result === "replaced") done.push(`CMS_API_KEY i ${envFile} (ny nyckel; den gamla raden är utkommenterad)`);
    else skipped.push(`CMS_API_KEY i ${envFile} (fanns redan)`);

    // 6b. En annan server än sitecms.se (egen panel, lokal utveckling): CMS_API_URL
    //     sparas bredvid nyckeln, annars går nästa kommando och bygget mot sitecms.se.
    const customApiUrl = keyEnv.apiUrl !== DEFAULT_API_URL;
    if (customApiUrl) {
      const current = existsSync(envPath) ? readFileSync(envPath, "utf8") : null;
      const urlEdit = upsertEnvText(current, "CMS_API_URL", keyEnv.apiUrl, today(), `${bin} init`);
      if (urlEdit.result !== "unchanged") writeFileSync(envPath, urlEdit.text);
      if (urlEdit.result === "created" || urlEdit.result === "appended") done.push(`CMS_API_URL=${keyEnv.apiUrl} i ${envFile}`);
      else if (urlEdit.result === "replaced") done.push(`CMS_API_URL=${keyEnv.apiUrl} i ${envFile} (den gamla raden är utkommenterad)`);
      else skipped.push(`CMS_API_URL i ${envFile} (fanns redan)`);
    }

    // 7. .gitignore
    const gitResult = ensureGitignore(resolve(cwd, ".gitignore"));
    if (gitResult === "created") done.push(`.gitignore (med ${envFile})`);
    else if (gitResult === "appended") done.push(`${envFile} i .gitignore`);
    else skipped.push(`.gitignore (täcker redan ${envFile})`);

    const useTs = existsSync(resolve(cwd, "tsconfig.json"));

    // 8. Paketet (behövs för configen och ramverkets routes)
    if (pkg) {
      const current = dependencies(pkg)[adapter.packageName];
      const outdated = typeof current === "string" && Boolean(adapter.isOutdated?.(current));
      if (current && !outdated) {
        skipped.push(`${adapter.packageName} i package.json (${current})`);
      } else if (flag("no-install")) {
        notes.push(`Installera paketet: npm install ${adapter.packageName}@^${adapter.version}`);
      } else {
        const { cmd, args: installArgs } = installCommand();
        log(c.dim(`sitecms: ${cmd} ${installArgs.join(" ")}`));
        const r = spawnSync(cmd, installArgs, { stdio: "inherit", shell: process.platform === "win32" });
        if (r.status === 0) {
          done.push(`${adapter.packageName}@^${adapter.version} (${cmd})`);
          pkg = readPackageJson(pkgPath);
        } else {
          notes.push(`Installationen misslyckades — kör: ${cmd} ${installArgs.join(" ")}`);
        }
      }
    }

    const ctx: InitContext = {
      cwd,
      pkg,
      dependencies: dependencies(pkg),
      useTs,
      info,
      done,
      skipped,
      notes,
      state: {},
      log,
      c,
      rel,
      flag,
    };

    // 9. Ramverkets filer (routes o.s.v.) — adapterns steg. Skrivs aldrig över.
    if (pkg) await adapter.writeFiles?.(ctx);

    // 10. sitecms.config (+ prebuild + sync) — bara i Node-projekt
    let configPath = findConfigPath();
    let syncOk: boolean | null = null;
    if (!pkg) {
      notes.push(
        adapter.writeFiles
          ? "Ingen package.json (--force) — hoppade över paketet, revalidate-routen, sitecms.config, prebuild och sync."
          : "Ingen package.json (--force) — hoppade över paketet, sitecms.config, prebuild och sync.",
      );
    } else {
      if (configPath) {
        skipped.push(`${rel(configPath)} (fanns redan)`);
      } else {
        const schema = await api(keyEnv, "GET", "/schema").catch(() => null);
        const ok = schema?.status === 200;
        const pages = ok && Array.isArray(schema.json?.pages) ? (schema.json!.pages as SchemaPageLike[]) : [];
        // Fas 2: samlingarna (med fält) följer med, annars skulle configen sakna dem.
        const collections =
          ok && Array.isArray(schema.json?.collections) ? (schema.json!.collections as SchemaCollectionLike[]) : [];
        const fromSchema = pages.length > 0 || collections.length > 0;
        configPath = resolve(cwd, useTs ? "sitecms.config.ts" : "sitecms.config.mjs");
        writeFileSync(configPath, renderConfig(fromSchema ? pages : EXAMPLE_PAGES, fromSchema, collections));
        const what = [
          ...(pages.length ? [`${pages.length} ${pages.length === 1 ? "sida" : "sidor"}`] : []),
          ...(collections.length ? [`${collections.length} ${collections.length === 1 ? "samling" : "samlingar"}`] : []),
        ];
        done.push(`${rel(configPath)} (${fromSchema ? `${what.join(" och ")} från sitecms` : "exempel"})`);
      }

      const prebuild = addSyncToPrebuild(readFileSync(pkgPath, "utf8"), bin);
      if (prebuild.result === "ok") {
        skipped.push(`prebuild (scripts.${prebuild.foundIn} kör redan ${bin} sync)`);
      } else {
        writeFileSync(pkgPath, prebuild.text);
        done.push(prebuild.result === "added" ? `"prebuild": "${bin} sync" i package.json` : `${bin} sync i befintlig prebuild`);
      }
      if (existsSync(resolve(cwd, ".yarnrc.yml")) && (prebuild.result !== "ok" || prebuild.foundIn === "prebuild")) {
        notes.push(`Yarn 2+ kör inte prebuild — ändra build till "${bin} sync && ${adapter.buildCommand ?? "<byggkommandot>"}".`);
      }
      // Adapterns extra pre-scripts (t.ex. pregenerate), samma regler som prebuild.
      for (const script of adapter.syncScripts ?? []) {
        if (!/^pre[a-z0-9:_-]+$/i.test(script) || script === "prebuild") continue;
        const edit = addSyncToPrebuild(readFileSync(pkgPath, "utf8"), bin, script);
        if (edit.result === "ok") {
          skipped.push(`${script} (scripts.${edit.foundIn} kör redan ${bin} sync)`);
        } else {
          writeFileSync(pkgPath, edit.text);
          done.push(edit.result === "added" ? `"${script}": "${bin} sync" i package.json` : `${bin} sync i befintlig ${script}`);
        }
      }

      // 11. Synka direkt (egen process: läser env-filen och configen som ett
      //     vanligt bygge). CMS_SITE="" → nyckel-routerna även om en gammal
      //     CMS_SITE finns kvar (en tom variabel skrivs inte över från env-filen).
      log("");
      const r = spawnSync(process.execPath, [adapter.cliFile, "sync"], {
        stdio: "inherit",
        env: { ...process.env, CMS_API_KEY: key, CMS_SITE: "" },
      });
      syncOk = r.status === 0;
      if (!syncOk) notes.push(`Synken misslyckades (se ovan). Rätta och kör \`npx ${npx} sync\`.`);
    }

    // 12. Sammanfattning
    log("");
    log(c.bold(`sitecms är kopplat till "${info.site.name}".`));
    if (done.length) {
      log("");
      log("  Skapat/uppdaterat:");
      for (const d of done) log(`    ${c.green("✔")} ${d}`);
    }
    if (skipped.length) {
      log("");
      log("  Hoppade över:");
      for (const s of skipped) log(c.dim(`    • ${s}`));
    }
    if (notes.length) {
      log("");
      for (const n of notes) log(c.yellow(`  ⚠ ${n}`));
    }
    log("");
    if (adapter.printSummary) adapter.printSummary(ctx);
    else if (pkg) printGenericSummary(ctx);
    log("");
    log(
      c.bold("Nästa steg: ") +
        (customApiUrl
          ? `Lägg CMS_API_KEY=… och CMS_API_URL=${keyEnv.apiUrl} som miljövariabler hos ditt webbhotell (Vercel, Netlify, Cloudflare, egen server …) och deploya.`
          : "Lägg CMS_API_KEY=… som miljövariabel hos ditt webbhotell (Vercel, Netlify, Cloudflare, egen server …) och deploya."),
    );
    if (adapter.printNextSteps) adapter.printNextSteps(ctx);
    else if (pkg) printGenericNextSteps(ctx);
    if (syncOk === false) process.exitCode = 1;
  }

  function printGenericSummary(ctx: InitContext) {
    if (ctx.info.revalidateUrl) {
      log(`  Revalidate-URL i sitecms: ${maskRevalidateUrl(ctx.info.revalidateUrl)}`);
      return;
    }
    log("  När kunden sparar anropar sitecms sajtens revalidate-URL. Antingen en egen route");
    log("  (handleRevalidateWebhook från sitecms-js/server, t.ex. på /api/sitecms/revalidate) som");
    log("  tömmer cachen, eller en deploy hook (build hook) hos webbhotellet för statiska sajter.");
    log("  Klistra in URL:en under Integration i sitecms-panelen.");
  }

  function printGenericNextSteps(ctx: InitContext) {
    if (adapter.packageName === "sitecms-js") {
      const adapters: [dep: string, framework: string, pkg: string][] = [
        ["next", "Next.js", "sitecms-next"],
        ["astro", "Astro", "sitecms-astro"],
        ["nuxt", "Nuxt", "sitecms-nuxt"],
        ["@sveltejs/kit", "SvelteKit", "sitecms-sveltekit"],
      ];
      for (const [dep, framework, pkg] of adapters) {
        if (ctx.dependencies[dep]) {
          log(c.yellow(`  ⚠ ${framework}-projekt: använd hellre ${pkg} (npx ${pkg} init) — färdiga routes och komponenter.`));
        }
      }
    }
    log("");
    log(c.bold("Hämta innehåll") + c.dim(" (på serversidan — nyckeln får aldrig nå webbläsaren):"));
    log(c.dim(`       import { createSitecms, text } from "${adapter.packageName}";`));
    log(c.dim("       const cms = createSitecms();            // läser CMS_API_KEY"));
    log(c.dim("       const content = await cms.getContent();"));
    log(c.dim('       text(content, "home", "hero.title");'));
    log("");
    log(c.bold("Routes") + c.dim(" (valfritt — Web Request/Response, från sitecms-js/server):"));
    log(c.dim("       handleRevalidateWebhook(request, { onRevalidate })   POST /api/sitecms/revalidate"));
    log(c.dim("       handlePreview(request)                               GET  /api/sitecms/preview"));
    log(c.dim("       handleEvents(request)                                POST /api/sitecms/events"));
    log(c.dim(`  Mer: ${DOCS_URL}`));
  }

  function help() {
    const initHelp = adapter.initHelp ?? [
      "Kopplar projektet: verifierar API-nyckeln, sparar CMS_API_KEY i",
      `${envFile}, installerar ${adapter.packageName}, skapar sitecms.config och`,
      `lägger till "prebuild": "${bin} sync" och synkar. Skriver ut nästa steg`,
      "(klient, webhook-, preview- och events-route).",
      "Körs i katalogen med package.json (--force: spara ändå bara nyckeln).",
      `Kan köras flera gånger. sitecms.config skrivs aldrig över; ${envFile},`,
      ".gitignore och package.json kompletteras med en rad var. En annan",
      `CMS_API_KEY i ${envFile} ersätts bara efter bekräftelse eller med --force,`,
      "och den gamla raden kommenteras ut i stället för att raderas.",
    ];
    log(`${adapter.title ?? `${bin} — koppla en sajt till sitecms`}

  ${bin} init [nyckel] [--force] [--no-install]
${initHelp.map((l) => `      ${l}`).join("\n")}
  ${bin} sync [--prune] [--strict] [--config <fil>]
      Skickar sitecms.config.ts till sitecms. Saknade sidor och fält skapas,
      kundens innehåll skrivs aldrig över. Saknas CMS_API_KEY hoppas steget
      över (exit 0, med varning i CI) om inte --strict anges.
  ${bin} pull     Skriver ut strukturen som finns i sitecms (JSON).
  ${bin} check    Verifierar nyckeln och visar webhook-status.
  ${bin} doctor   Går igenom projektet: Node, paketet, nyckeln, configen,
      ${" ".repeat(bin.length)}anslutningen och webhooken.

Miljövariabler
  CMS_API_KEY            Krävs. Finns under Integration i sitecms-panelen.
  CMS_API_URL            Valfri, default ${DEFAULT_API_URL}. Är den satt till en annan
                         adress när init körs sparas den i ${envFile} bredvid nyckeln.
  CMS_SITE               Valfri (äldre slug-routes, som sitecms-next 0.2.x).
  CMS_REVALIDATE_SECRET  Valfri (äldre revalidate-hemlighet).
  SITE_URL               Valfri. Sajtens adress; skickas vid sync så att
                         sitecms kan sätta revalidate-URL:en (om den är tom).
                         Utan SITE_URL/CMS_SITE_URL används webbhotellets
                         adress, men bara i produktionsbyggen:
                         VERCEL_PROJECT_PRODUCTION_URL (VERCEL_ENV=production),
                         URL på Netlify (CONTEXT=production) och
                         RENDER_EXTERNAL_URL (inte pull request-previews).

Dokumentation: ${DOCS_URL}`);
  }

  loadEnvFiles();
  const commands: Record<string, () => Promise<void> | void> = { init, sync, pull, check, doctor, help };
  const run = commands[command] ?? (() => fail(`Okänt kommando "${command}". Kör ${bin} help.`));
  try {
    await run();
  } catch (err) {
    console.error(c.red(`✖ ${err instanceof Error ? err.message : String(err)}`));
    process.exit(1);
  }
}
