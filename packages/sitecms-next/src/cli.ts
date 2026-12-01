#!/usr/bin/env node
/**
 * sitecms-next CLI
 *
 *   sitecms-next init [nyckel] [--force] [--no-install]       Koppla projektet till sitecms (en gång)
 *   sitecms-next sync [--prune] [--strict] [--config <fil>]   Synka sajtens fält till sitecms
 *   sitecms-next pull                                         Visa strukturen som finns i sitecms
 *   sitecms-next check                                        Kontrollera nyckeln och webhooken
 *   sitecms-next doctor                                       Gå igenom hela kopplingen (0.7)
 *
 * Det enda som krävs är CMS_API_KEY. CMS_API_URL (default https://sitecms.se)
 * och CMS_SITE (slug-routerna från 0.2.x) är valfria. Variablerna läses från
 * miljön, eller från .env.local / .env i projektroten. `init` lägger till
 * "prebuild": "sitecms-next sync" i package.json så att strukturen synkas
 * vid varje bygge.
 *
 * Motorn (sync, pull, check, doctor och det generiska i init) finns i
 * sitecms-js/cli; här finns det Next-specifika: routerna och instruktionerna
 * för layouten och next.config.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DOCS_URL, maskRevalidateUrl, runCli } from "sitecms-js/cli";
import type { InitContext } from "sitecms-js/cli";

const ROUTE_FILES = ["route.ts", "route.tsx", "route.js", "route.jsx", "route.mjs"];
const CLI_FILE = fileURLToPath(import.meta.url);

function ownVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(resolve(dirname(CLI_FILE), "../package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "0.7.1";
  } catch {
    return "0.7.1";
  }
}

type NextState = { appDir: string | null; isAppRouter: boolean };

function nextState(ctx: InitContext): NextState {
  if (!ctx.state.next) {
    const appDir = existsSync(resolve(ctx.cwd, "src/app")) ? "src/app" : existsSync(resolve(ctx.cwd, "app")) ? "app" : null;
    ctx.state.next = { appDir, isAppRouter: Boolean(ctx.dependencies.next) && appDir !== null } satisfies NextState;
  }
  return ctx.state.next as NextState;
}

/** Revalidate-, preview- och events-route (bara Next.js App Router). Skrivs aldrig över. */
function writeRoutes(ctx: InitContext) {
  const { appDir, isAppRouter } = nextState(ctx);
  if (!isAppRouter) return;
  const routes: { dir: string; lines: string[] }[] = [
    {
      dir: "api/sitecms/revalidate",
      lines: [
        "// sitecms anropar den här routen när kunden sparar; cachen töms och sajten",
        "// visar det nya innehållet direkt. Anropet är signerat med CMS_API_KEY.",
        'export { POST } from "sitecms-next/revalidate";',
      ],
    },
    {
      dir: "api/sitecms/preview",
      lines: [
        "// Live-förhandsgranskning: panelen öppnar sajten i en iframe via den här routen",
        "// (verifierar token mot sitecms och slår på draft mode).",
        'export { GET } from "sitecms-next/preview";',
      ],
    },
    {
      dir: "api/sitecms/events",
      lines: [
        "// Trafik: <SitecmsAnalytics /> skickar sidvisningar hit; routen lägger till IP, user agent",
        "// och land och skickar vidare till sitecms med CMS_API_KEY (inga cookies, inget lagras råt).",
        'export { POST } from "sitecms-next/analytics";',
      ],
    },
  ];
  for (const route of routes) {
    const routeDir = resolve(ctx.cwd, appDir!, route.dir);
    const existing = ROUTE_FILES.find((f) => existsSync(join(routeDir, f)));
    if (existing) {
      ctx.skipped.push(`${ctx.rel(join(routeDir, existing))} (fanns redan)`);
      continue;
    }
    const routePath = join(routeDir, ctx.useTs ? "route.ts" : "route.js");
    mkdirSync(routeDir, { recursive: true });
    writeFileSync(routePath, [...route.lines, ""].join("\n"));
    ctx.done.push(ctx.rel(routePath));
  }
}

function printSummary(ctx: InitContext) {
  const { isAppRouter } = nextState(ctx);
  const { log } = ctx;
  if (isAppRouter) {
    if (ctx.info.revalidateUrl) {
      log(`  Revalidate-URL i sitecms: ${maskRevalidateUrl(ctx.info.revalidateUrl)}`);
    } else {
      log("  Revalidate-URL:en sätts automatiskt när produktionsbygget körs hos webbhotellet (om det");
      log("  anger sajtens adress; annars sätt SITE_URL=https://din-domän.se eller fyll i");
      log("  https://din-domän.se/api/sitecms/revalidate under Integration i panelen).");
    }
  } else if (ctx.pkg) {
    log("  Det här ser inte ut som ett Next.js-projekt med App Router (ingen next i package.json");
    log("  eller ingen app-katalog), så ingen revalidate-route skapades. Skapa i stället en");
    log("  deploy hook (build hook) hos ditt webbhotell och klistra in dess URL som revalidate-URL");
    log("  under Integration i sitecms-panelen — då byggs sajten om när kunden sparar.");
  }
}

/** Det som init inte gör automatiskt för live-förhandsgranskningen och trafiken. */
function printNextSteps(ctx: InitContext) {
  const { appDir, isAppRouter } = nextState(ctx);
  if (!isAppRouter) return;
  const { log, c, cwd, useTs } = ctx;
  const ext = useTs ? "tsx" : "jsx";
  const layout =
    ["tsx", "jsx", "js"].map((e) => `${appDir}/layout.${e}`).find((f) => existsSync(resolve(cwd, f))) ?? `${appDir}/layout.${ext}`;
  const config =
    ["next.config.ts", "next.config.mjs", "next.config.js", "next.config.cjs"].find((f) => existsSync(resolve(cwd, f))) ??
    (useTs ? "next.config.ts" : "next.config.mjs");
  log("");
  log(c.bold("Live-förhandsgranskning") + c.dim(" (valfritt — klicka-för-att-redigera i panelen):"));
  log(`  1. I ${layout}, sist i <body>:`);
  log(c.dim('       import { SitecmsPreview } from "sitecms-next/preview";'));
  log(c.dim("       <SitecmsPreview />"));
  log("  2. Markera redigerbara element med editable():");
  log(c.dim('       import { editable } from "sitecms-next";'));
  log(c.dim('       <h1 {...editable("home", "hero.title")}>…</h1>'));
  log(`  3. Låt panelen bädda in sajten — i ${config}:`);
  log(c.dim('       import { previewFrameHeaders } from "sitecms-next/preview";'));
  log(c.dim('       async headers() { return [{ source: "/:path*", headers: previewFrameHeaders() }]; }'));
  log("     och ta bort X-Frame-Options om sajten sätter den (CSP frame-ancestors ersätter den).");
  log(c.dim(`  Layouten och ${config} ändras inte automatiskt. Mer: ${DOCS_URL}`));
  log("");
  log(c.bold("Trafik") + c.dim(" (valfritt — besökare och sidvisningar i panelen, utan cookies):"));
  log(`  I ${layout}, sist i <body>:`);
  log(c.dim('       import { SitecmsAnalytics } from "sitecms-next/analytics";'));
  log(c.dim("       <SitecmsAnalytics />"));
}

await runCli({
  bin: "sitecms-next",
  packageName: "sitecms-next",
  version: ownVersion(),
  cliFile: CLI_FILE,
  title: "sitecms-next — koppla en sajt till sitecms",
  buildCommand: "next build",
  initHelp: [
    "Kopplar projektet: verifierar API-nyckeln, sparar CMS_API_KEY i",
    ".env.local, skapar revalidate-, preview- och events-routen (Next.js App Router)",
    'och sitecms.config.ts, lägger till "prebuild": "sitecms-next sync" och',
    "synkar. Skriver ut stegen för live-förhandsgranskning (layouten ändras",
    "inte automatiskt).",
    "Körs i katalogen med package.json (--force: spara ändå bara nyckeln).",
    "Kan köras flera gånger. Routerna och sitecms.config skrivs",
    "aldrig över; .env.local, .gitignore och package.json kompletteras med",
    "en rad var utan att annat ändras. En annan CMS_API_KEY i .env.local",
    "ersätts bara efter bekräftelse eller med --force, och den gamla raden",
    "kommenteras ut i stället för att raderas.",
  ],
  // Före 0.6 saknas sitecms-next/analytics (som events-routen importerar);
  // före 0.4 saknas även sitecms-next/preview.
  isOutdated: (range) => /^[\^~>=v\s]*0\.[0-5](\.|$)/.test(range),
  writeFiles: writeRoutes,
  printSummary,
  printNextSteps,
});
