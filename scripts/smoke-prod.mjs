#!/usr/bin/env node
/**
 * Röktest av content-API:t i produktion (eller mot valfri bas-URL) med en riktig API-nyckel.
 * Körs manuellt av ägaren — ingen del av CI:
 *
 *   SITECMS_API_KEY=… SITECMS_SITE=<sajtens slug> node scripts/smoke-prod.mjs [--base https://sitecms.se] [--locales sv,en]
 *
 * Gör BARA GET-anrop (läser): health, content, content?locale=<varje språk>, posts (+ första
 * inlägget), collections + första samlingen + första posten, ?locale=xx → 400 locale_unknown,
 * utan nyckel → 401, och Cache-Control på svaren. Skriver en tabell med ✔/✘ och avslutar med
 * kod 1 om något ✘. (Som alla GET mot content-API:t kan anropen publicera förfallna
 * schemalagda utkast — lat publicering, docs/RELEASE-1.0.md fas 1.)
 *
 * Nyckeln läses bara från miljön (SITECMS_API_KEY) och skrivs aldrig ut; text från servern
 * som skrivs ut rensas från den. Inga beroenden utöver Node 18+ (global fetch).
 */

const args = process.argv.slice(2);
function flag(name) {
  const i = args.indexOf(name);
  if (i === -1) return undefined;
  const value = args[i + 1];
  if (!value || value.startsWith("--")) {
    console.error(`${name} kräver ett värde.`);
    process.exit(2);
  }
  return value;
}
if (args.includes("--help") || args.includes("-h")) {
  console.log("SITECMS_API_KEY=… SITECMS_SITE=<slug> node scripts/smoke-prod.mjs [--base https://sitecms.se] [--locales sv,en]");
  process.exit(0);
}

const KEY = (process.env.SITECMS_API_KEY ?? "").trim();
const SITE = (process.env.SITECMS_SITE ?? "").trim();
const BASE = (flag("--base") ?? process.env.SITECMS_BASE ?? "https://sitecms.se").replace(/\/+$/, "");
const LOCALES_FLAG = flag("--locales");
const TIMEOUT_MS = 20000;
const EXPECTED_CACHE = "private, no-store";

if (!KEY || !SITE) {
  console.error("Sätt SITECMS_API_KEY (sajtens API-nyckel) och SITECMS_SITE (sajtens slug) i miljön.");
  process.exit(2);
}
if (!/^https?:\/\//.test(BASE)) {
  console.error(`--base måste börja med http:// eller https:// (fick "${BASE}").`);
  process.exit(2);
}

/** Tar bort nyckeln ur all text som skrivs ut (felmeddelanden, svarstext). */
const redact = (text) => String(text ?? "").split(KEY).join("•••");
const short = (text, n = 90) => {
  const s = redact(text).replace(/\s+/g, " ").trim();
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

const rows = [];
function record(ok, name, detail) {
  rows.push({ ok, name, detail: short(detail, 110) });
}

/** GET mot API:t. `withKey: false` → utan x-api-key. Returnerar { status, headers, json, text, ms, error }. */
async function get(path, { withKey = true } = {}) {
  const started = Date.now();
  try {
    const res = await fetch(`${BASE}${path}`, {
      headers: { accept: "application/json", ...(withKey ? { "x-api-key": KEY } : {}) },
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      // inte JSON
    }
    return { status: res.status, headers: res.headers, json, text, ms: Date.now() - started, error: null };
  } catch (err) {
    return { status: 0, headers: new Headers(), json: null, text: "", ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) };
  }
}

const site = `/api/v1/sites/${encodeURIComponent(SITE)}`;
const enc = encodeURIComponent;

function describe(res) {
  if (res.error) return `nätverksfel: ${res.error}`;
  const error = res.json && typeof res.json.error === "string" ? ` — ${res.json.error}` : "";
  return `${res.status}${error} (${res.ms} ms)`;
}

/** Kollar status 200 + att `check(json)` ger en sträng (detalj) eller kastar. */
async function expectOk(name, path, check) {
  const res = await get(path);
  if (res.status !== 200 || !res.json) {
    record(false, name, describe(res));
    return null;
  }
  try {
    const detail = check(res.json);
    record(true, name, `${detail} (${res.ms} ms)`);
  } catch (err) {
    record(false, name, `${err instanceof Error ? err.message : err} (${res.ms} ms)`);
  }
  cacheChecks.push({ name, cache: res.headers.get("cache-control") });
  return res.json;
}

function must(condition, message) {
  if (!condition) throw new Error(message);
}

const cacheChecks = [];

async function main() {
  console.log(`sitecms röktest — ${BASE}, sajt "${SITE}" (nyckeln läses från SITECMS_API_KEY och skrivs inte ut)\n`);

  // 1. health (slug-routen och nyckel-routen).
  const health = await expectOk("health", `${site}/health`, (j) => {
    must(j.ok === true, "ok är inte true");
    must(j.site?.slug === SITE, `site.slug är "${j.site?.slug}"`);
    return `${j.pages} sidor, schema synkat ${j.lastSchemaSyncAt ?? "aldrig"}, webhook ${j.webhook?.lastStatus ?? "–"}`;
  });
  await expectOk("health via /api/v1/site (bara nyckel)", `/api/v1/site/health`, (j) => {
    must(j.site?.slug === SITE, `nyckeln hör till sajten "${j.site?.slug}", inte "${SITE}"`);
    return "samma sajt";
  });
  if (!health) {
    // Utan fungerande health är resten meningslöst (fel bas, slug eller nyckel).
    return;
  }

  // 2. content utan parameter (byte-kompatibla svaret, inga språkfält).
  await expectOk("content", `${site}/content`, (j) => {
    must(Array.isArray(j.pages), "pages saknas");
    must(!("locale" in j), "svaret utan ?locale har fältet locale");
    const blocks = j.pages.reduce((n, p) => n + (Array.isArray(p.blocks) ? p.blocks.length : 0), 0);
    return `${j.pages.length} sidor, ${blocks} block, ${Array.isArray(j.services) ? j.services.length : 0} tjänster`;
  });

  // 3. okänt språk → 400 locale_unknown (ger också sajtens språk i feltexten).
  let locales = LOCALES_FLAG ? LOCALES_FLAG.split(",").map((s) => s.trim()).filter(Boolean) : null;
  {
    const res = await get(`${site}/content?locale=xx`);
    const ok = res.status === 400 && res.json?.code === "locale_unknown";
    record(ok, "content?locale=xx → 400 locale_unknown", ok ? `${res.status} ${res.json.code} (${res.ms} ms)` : describe(res));
    cacheChecks.push({ name: "content?locale=xx (400)", cache: res.headers.get("cache-control") });
    if (!locales && typeof res.json?.error === "string") {
      const match = res.json.error.match(/Sajtens språk: ([^.]+)\./);
      if (match) locales = match[1].split(",").map((s) => s.trim()).filter(Boolean);
    }
  }
  if (!locales || locales.length === 0) {
    record(false, "sajtens språk", "kunde inte läsas ur 400-svaret — ange --locales sv,en");
    locales = [];
  }

  // 4. content?locale=<varje språk>: locale/locales/defaultLocale sist, samma språklista.
  for (const locale of locales) {
    await expectOk(`content?locale=${locale}`, `${site}/content?locale=${enc(locale)}`, (j) => {
      must(j.locale === locale, `locale är "${j.locale}"`);
      must(Array.isArray(j.locales) && j.locales.join(",") === locales.join(","), `locales är ${JSON.stringify(j.locales)}`);
      must(typeof j.defaultLocale === "string", "defaultLocale saknas");
      const keys = Object.keys(j);
      must(keys.slice(-3).join(",") === "locale,locales,defaultLocale", "språkfälten ligger inte sist");
      return `${j.pages?.length ?? 0} sidor${locale === j.defaultLocale ? " (standardspråk)" : ""}`;
    });
  }

  // 5. posts + första inlägget.
  const posts = await expectOk("posts", `${site}/posts`, (j) => {
    must(Array.isArray(j.posts), "posts saknas");
    return `${j.posts.length} publicerade inlägg`;
  });
  if (posts?.posts?.length) {
    const slug = posts.posts[0].slug;
    await expectOk(`posts/${slug}`, `${site}/posts/${enc(slug)}`, (j) => {
      must(j.post?.slug === slug, "fel inlägg");
      return `"${short(j.post.title, 40)}"`;
    });
  } else if (posts) {
    record(true, "posts/<första>", "hoppas över — inga publicerade inlägg");
  }

  // 6. collections + första samlingen + första posten.
  const collections = await expectOk("collections", `${site}/collections`, (j) => {
    must(Array.isArray(j.collections), "collections saknas");
    return j.collections.length ? j.collections.map((c) => `${c.key} (${c.entryCount})`).join(", ") : "inga samlingar deklarerade";
  });
  const first = collections?.collections?.[0];
  if (first) {
    const list = await expectOk(`collections/${first.key}`, `${site}/collections/${enc(first.key)}`, (j) => {
      must(j.collection?.key === first.key, "fel samling");
      must(Array.isArray(j.entries), "entries saknas");
      must(typeof j.total === "number", "total saknas");
      return `${j.entries.length} av ${j.total} poster`;
    });
    const entry = list?.entries?.[0];
    if (entry) {
      const ref = entry.slug ?? entry.id;
      await expectOk(`collections/${first.key}/${ref}`, `${site}/collections/${enc(first.key)}/${enc(ref)}`, (j) => {
        must(j.entry?.id === entry.id, "fel post");
        return `"${short(j.entry.title, 40)}"`;
      });
    } else if (list) {
      record(true, `collections/${first.key}/<första>`, "hoppas över — inga publicerade poster");
    }
  } else if (collections) {
    record(true, "collections/<första>", "hoppas över — inga samlingar");
  }

  // 7. utan nyckel → 401 (inget läcker).
  {
    const res = await get(`${site}/content`, { withKey: false });
    record(res.status === 401, "content utan nyckel → 401", describe(res));
  }

  // 8. cache-headers: content-API:t cachas aldrig i CDN (x-api-key varierar inte cachen).
  const badCache = cacheChecks.filter((c) => (c.cache ?? "").replace(/\s+/g, " ").trim() !== EXPECTED_CACHE);
  record(
    badCache.length === 0,
    `Cache-Control: ${EXPECTED_CACHE}`,
    badCache.length === 0
      ? `alla ${cacheChecks.length} svar`
      : badCache.map((c) => `${c.name}: ${c.cache ?? "saknas"}`).join("; "),
  );
}

function printTable() {
  const width = Math.min(48, Math.max(...rows.map((r) => r.name.length), 10));
  for (const row of rows) {
    const mark = row.ok ? "\u001b[32m✔\u001b[0m" : "\u001b[31m✘\u001b[0m";
    const name = row.name.length > width ? `${row.name.slice(0, width - 1)}…` : row.name.padEnd(width);
    console.log(`${mark}  ${name}  ${row.detail}`);
  }
  const failed = rows.filter((r) => !r.ok).length;
  console.log(`\n${rows.length - failed} av ${rows.length} kontroller gröna${failed ? `, ${failed} röda` : ""}.`);
  return failed;
}

main()
  .catch((err) => record(false, "oväntat fel", err instanceof Error ? err.message : String(err)))
  .finally(() => {
    const failed = printTable();
    process.exit(failed ? 1 : 0);
  });
