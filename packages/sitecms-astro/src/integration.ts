/**
 * Astro-integrationen för sitecms.
 *
 *   // astro.config.mjs
 *   import { defineConfig } from "astro/config";
 *   import node from "@astrojs/node";
 *   import sitecms from "sitecms-astro/integration";
 *
 *   export default defineConfig({
 *     output: "server",
 *     adapter: node({ mode: "standalone" }),
 *     integrations: [sitecms()],
 *   });
 *
 * Med en adapter (on-demand-rendering) injicerar den:
 *   POST /api/sitecms/revalidate   webhooken från sitecms (töm cache, anropa deploy hook)
 *   POST /api/sitecms/events       trafikpixeln (besöksstatistik)
 *   GET  /api/sitecms/preview      panelens iframe (live-förhandsgranskning)
 *   en middleware (förhandsgranskningens token, frame-ancestors) och
 *   ett klientskript (statistik + förhandsgranskning).
 * Utan adapter (rent statisk sajt) finns inga serverrutter: hämta innehåll vid bygget och
 * använd en deploy hook (se README). `astro dev` kör alltid rutterna.
 */
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { AstroIntegration } from "astro";
import { ANALYTICS_ROUTE_PATH, PREVIEW_ROUTE_PATH, REVALIDATE_ROUTE_PATH } from "sitecms-js";
import { envFileValues } from "sitecms-js/cli";
import { ENV_NAMES } from "./env.js";
import { DEFAULT_RUNTIME_CONFIG } from "./runtime-config.js";
import type { RuntimeConfig } from "./runtime-config.js";

export type SitecmsIntegrationOptions = {
  /** Injicera revalidate-routen. Default true (när on-demand-rendering finns). */
  revalidate?: boolean;
  /** Injicera events-routen för besöksstatistik. Default true. */
  events?: boolean;
  /** Injicera preview-routen och förhandsgranskningens klientskript. Default true. */
  preview?: boolean;
  /**
   * Injicera klientskriptet som skickar sidvisningar på varje sida. Default true när events-routen
   * finns. Sätt false om du hellre placerar `<SitecmsAnalytics />` själv.
   */
  analytics?: boolean;
  /** Lägg in middlewaren (förhandsgranskningens token i `getContent()`, frame-ancestors). Default true. */
  middleware?: boolean;
  /** Egna sökvägar för rutterna (default /api/sitecms/revalidate, /events, /preview). */
  routes?: { revalidate?: string; events?: string; preview?: string };
  /** Origins som får bädda in sajten i panelen (default sitecms-panelen). */
  panelOrigins?: string[];
  /** Deploy hook-URL (annars env SITECMS_DEPLOY_HOOK_URL). Hemlig: lägg den helst i miljön. */
  deployHookUrl?: string;
  /** Läs CMS_*-variabler ur .env-filer till `process.env` när de inte redan är satta. Default true. */
  loadEnv?: boolean;
};

const VIRTUAL_ID = "virtual:sitecms-astro/config";
const RESOLVED_ID = `\0${VIRTUAL_ID}`;

/**
 * Läser CMS_*-variablerna ur .env, .env.local, .env.<mode> och .env.<mode>.local (senare vinner,
 * som i Vite/Astro) och sätter dem på `env` när de saknas där. Astro lägger inte .env-filer på
 * `process.env`, men sitecms-js läser därifrån. Returnerar namnen som sattes.
 */
export function loadDotEnv(rootDir: string, mode: string, env: Record<string, string | undefined> = process.env): string[] {
  const values = new Map<string, string>();
  for (const file of [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`]) {
    const path = join(rootDir, file);
    if (!existsSync(path)) continue;
    let text: string;
    try {
      text = readFileSync(path, "utf8");
    } catch {
      continue;
    }
    for (const name of ENV_NAMES) {
      const found = envFileValues(text, name);
      if (found.length) values.set(name, found[found.length - 1]);
    }
  }
  const set: string[] = [];
  for (const [name, value] of values) {
    if (value.trim() === "" || (env[name] ?? "").trim() !== "") continue;
    env[name] = value;
    set.push(name);
  }
  return set;
}

/** Sökväg som börjar med `/`, utan query/hash och utan avslutande `/` (annars default). */
function cleanRoute(value: string | undefined, fallback: string): string {
  const v = (value ?? "").trim();
  if (!v.startsWith("/") || v.startsWith("//") || /[\s?#\\]/.test(v)) return fallback;
  return v.length > 1 ? v.replace(/\/+$/, "") : fallback;
}

const PKG = "sitecms-astro";

export default function sitecms(options: SitecmsIntegrationOptions = {}): AstroIntegration {
  return sitecmsIntegration(options);
}
export { sitecms };

function sitecmsIntegration(options: SitecmsIntegrationOptions): AstroIntegration {
  return {
    name: PKG,
    hooks: {
      "astro:config:setup": ({ config, command, injectRoute, injectScript, addMiddleware, updateConfig, logger }) => {
        if (options.loadEnv !== false) {
          const root = fileURLToPath(config.root);
          loadDotEnv(root, command === "dev" ? "development" : "production");
        }

        // `astro dev` har alltid en server; vid bygge krävs en adapter för rutter som renderas vid anropet.
        const onDemand = command === "dev" || Boolean(config.adapter) || config.output === "server";
        const wants = {
          revalidate: options.revalidate !== false,
          events: options.events !== false,
          preview: options.preview !== false,
        };
        const staticOutput = config.output !== "server";
        const routes = {
          revalidate: cleanRoute(options.routes?.revalidate, REVALIDATE_ROUTE_PATH),
          events: cleanRoute(options.routes?.events, ANALYTICS_ROUTE_PATH),
          preview: cleanRoute(options.routes?.preview, PREVIEW_ROUTE_PATH),
        };

        const runtime: RuntimeConfig = {
          ...DEFAULT_RUNTIME_CONFIG,
          staticOutput,
          panelOrigins: options.panelOrigins,
          deployHookUrl: options.deployHookUrl,
          previewPath: routes.preview,
        };
        updateConfig({
          vite: {
            // Paketets kod går genom Vite så att den virtuella modulen nedan går att importera.
            ssr: { noExternal: [PKG] },
            plugins: [
              {
                name: "sitecms-astro:config",
                resolveId(id: string) {
                  return id === VIRTUAL_ID ? RESOLVED_ID : null;
                },
                load(id: string) {
                  return id === RESOLVED_ID ? `export default ${JSON.stringify(runtime)};` : null;
                },
              },
            ],
          },
        });

        if (!onDemand) {
          logger.warn(
            "Ingen adapter hittades — det här är en rent statisk sajt, så inga serverrutter läggs till. " +
              "Hämta innehåll vid bygget och skapa en deploy hook hos webbhotellet (klistra in dess URL som revalidate-URL i sitecms). " +
              "Besöksstatistik och live-förhandsgranskning kräver on-demand-rendering: lägg till en adapter (t.ex. `npx astro add node`).",
          );
          return;
        }

        if (wants.revalidate) injectRoute({ pattern: routes.revalidate, entrypoint: `${PKG}/routes/revalidate`, prerender: false });
        if (wants.events) injectRoute({ pattern: routes.events, entrypoint: `${PKG}/routes/events`, prerender: false });
        if (wants.preview) injectRoute({ pattern: routes.preview, entrypoint: `${PKG}/routes/preview`, prerender: false });
        if (options.middleware !== false) addMiddleware({ entrypoint: `${PKG}/routes/middleware`, order: "pre" });

        const analytics = wants.events && options.analytics !== false;
        if (analytics || wants.preview) {
          const boot = {
            ...(analytics ? { analytics: { endpoint: routes.events } } : {}),
            preview: wants.preview ? { exitPath: routes.preview } : false,
          };
          injectScript("page", `import { boot } from "${PKG}/client"; boot(${JSON.stringify(boot)});`);
        }
      },
    },
  };
}
