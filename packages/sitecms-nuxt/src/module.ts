/**
 * sitecms-nuxt — Nuxt-modulen för sitecms (svenskt headless CMS).
 *
 *   // nuxt.config.ts
 *   export default defineNuxtConfig({
 *     modules: ["sitecms-nuxt"],
 *     sitecms: { analytics: true, preview: true },
 *   });
 *
 * Nyckeln (`CMS_API_KEY`) stannar på servern: den ligger aldrig i
 * `runtimeConfig.public` eller i klientbunten. Server-utils (`useSitecms`),
 * composables (`useSitecmsContent` m.fl.) och `editable` auto-importeras;
 * `text`, `image`, `block` och `seo` importeras från `sitecms-nuxt/helpers`.
 */
import { addImports, addPlugin, addServerHandler, addServerImports, createResolver, defineNuxtModule, extendRouteRules, useLogger } from "@nuxt/kit";
import { previewFrameHeaders } from "sitecms-js/preview";
import { DEFAULT_OPTIONS, buildRuntimeConfig, normalizeOptions } from "./options.js";
import type { PrivateRuntimeConfig, SitecmsModuleOptions } from "./options.js";

export type { SitecmsModuleOptions } from "./options.js";
export type { ModuleOptions };
type ModuleOptions = SitecmsModuleOptions;

// Hjälpare och config återexporteras (för sitecms.config.ts och nuxt.config); i appkod: `sitecms-nuxt/helpers`.
export * from "./runtime/helpers.js";

export default defineNuxtModule<SitecmsModuleOptions>({
  meta: {
    name: "sitecms-nuxt",
    configKey: "sitecms",
    compatibility: { nuxt: ">=4.0.0" },
  },
  defaults: {
    analytics: DEFAULT_OPTIONS.analytics,
    preview: DEFAULT_OPTIONS.preview,
    frameHeaders: DEFAULT_OPTIONS.frameHeaders,
    cacheSeconds: DEFAULT_OPTIONS.cacheSeconds,
  },
  setup(rawOptions, nuxt) {
    const logger = useLogger("sitecms-nuxt");
    const { resolve } = createResolver(import.meta.url);
    // `nuxt generate` (= `nuxt build --prerender`) sätter `_generate`; en statisk preset sätter `nitro.static`.
    const nitroOptions = nuxt.options.nitro as { static?: boolean } | undefined;
    const isStatic = Boolean((nuxt.options as { _generate?: boolean })._generate) || Boolean(nitroOptions?.static);
    const options = normalizeOptions(rawOptions, { dev: nuxt.options.dev, isStatic });

    if (isStatic) {
      const off = [rawOptions.preview !== false ? "förhandsgranskning" : "", rawOptions.analytics !== false ? "besöksstatistik" : ""].filter(Boolean);
      logger.info(
        `Statiskt bygge: ${off.length ? `${off.join(" och ")} kräver en server och är av. ` : ""}` +
          "Låt sitecms anropa webbhotellets deploy hook (klistra in dess URL som revalidate-URL i panelen) så byggs sajten om när kunden sparar.",
      );
    }

    // Privat runtimeConfig. `public` rörs aldrig, så ingenting härifrån når klientbunten.
    const runtimeConfig = nuxt.options.runtimeConfig as Record<string, unknown>;
    runtimeConfig.sitecms = buildRuntimeConfig(options, runtimeConfig.sitecms as Partial<PrivateRuntimeConfig> | undefined);

    nuxt.options.build.transpile.push(resolve("./runtime"));

    // Server-utils i server/ (API-routes, middleware, Nitro-plugins).
    const serverUtils = resolve("./runtime/server/utils/sitecms.js");
    addServerImports([
      { name: "useSitecms", from: serverUtils },
      { name: "purgeSitecmsCache", from: serverUtils },
    ]);

    // Composables och hjälpare i appen.
    const composables = resolve("./runtime/composables.js");
    addImports([
      { name: "useSitecmsContent", from: composables },
      { name: "useSitecmsPosts", from: composables },
      { name: "useSitecmsPost", from: composables },
      { name: "useSitecmsEntries", from: composables },
      { name: "useSitecmsEntry", from: composables },
      { name: "editable", from: resolve("./runtime/helpers.js") },
    ]);

    // Datarouterna används av composables (även vid förrendering).
    addServerHandler({ route: "/api/sitecms/data/content", method: "get", handler: resolve("./runtime/server/api/data/content.js") });
    addServerHandler({ route: "/api/sitecms/data/posts", method: "get", handler: resolve("./runtime/server/api/data/posts.js") });
    addServerHandler({ route: "/api/sitecms/data/posts/:slug", method: "get", handler: resolve("./runtime/server/api/data/post.js") });
    addServerHandler({ route: "/api/sitecms/data/entries/:key", method: "get", handler: resolve("./runtime/server/api/data/entries.js") });
    addServerHandler({ route: "/api/sitecms/data/entries/:key/:slug", method: "get", handler: resolve("./runtime/server/api/data/entry.js") });

    if (!isStatic) {
      addServerHandler({ route: "/api/sitecms/revalidate", method: "post", handler: resolve("./runtime/server/api/revalidate.js") });
    }

    if (options.analytics) {
      addServerHandler({ route: "/api/sitecms/events", method: "post", handler: resolve("./runtime/server/api/events.js") });
      addPlugin({ src: resolve("./runtime/plugins/analytics.client.js"), mode: "client" });
    }

    if (options.preview) {
      addServerHandler({ route: "/api/sitecms/preview", method: "get", handler: resolve("./runtime/server/api/preview.js") });
      addServerHandler({ middleware: true, handler: resolve("./runtime/server/middleware/preview.js") });
      addPlugin({ src: resolve("./runtime/plugins/preview.server.js"), mode: "server" });
      addPlugin({ src: resolve("./runtime/plugins/preview.client.js"), mode: "client" });
      if (options.frameHeaders) {
        // Panelen får bädda in sajten (CSP frame-ancestors). Ta bort X-Frame-Options om sajten sätter den.
        const [{ key, value }] = previewFrameHeaders(options.panelOrigins);
        extendRouteRules("/**", { headers: { [key]: value } });
      }
    }
  },
});
