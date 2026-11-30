// Modulens inställningar och den privata runtimeConfig.
import { test } from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_OPTIONS, buildRuntimeConfig, normalizeOptions } from "../dist/options.js";

const PROD = { dev: false, isStatic: false };

test("normalizeOptions: defaults — analytics, preview och frameHeaders på, cache 60 s", () => {
  assert.deepEqual(normalizeOptions({}, PROD), {
    apiUrl: "",
    analytics: true,
    preview: true,
    panelOrigins: undefined,
    frameHeaders: true,
    cacheSeconds: 60,
  });
  assert.equal(DEFAULT_OPTIONS.cacheSeconds, 60);
});

test("normalizeOptions: av-knappar, egna origins och cacheSeconds", () => {
  const o = normalizeOptions({ analytics: false, preview: false, panelOrigins: ["https://panel.example"], cacheSeconds: 120.7, apiUrl: " http://localhost:3000 " }, PROD);
  assert.equal(o.analytics, false);
  assert.equal(o.preview, false);
  assert.equal(o.frameHeaders, false, "frame-headern hör till förhandsgranskningen");
  assert.deepEqual(o.panelOrigins, ["https://panel.example"]);
  assert.equal(o.cacheSeconds, 120);
  assert.equal(o.apiUrl, "http://localhost:3000");
  assert.equal(normalizeOptions({ preview: true, frameHeaders: false }, PROD).frameHeaders, false);
});

test("normalizeOptions: nuxt dev har ingen cache; ogiltigt cacheSeconds blir 0", () => {
  assert.equal(normalizeOptions({ cacheSeconds: 300 }, { dev: true, isStatic: false }).cacheSeconds, 0);
  assert.equal(normalizeOptions({ cacheSeconds: -5 }, PROD).cacheSeconds, 0);
  assert.equal(normalizeOptions({ cacheSeconds: Number.NaN }, PROD).cacheSeconds, 0);
  assert.equal(normalizeOptions({ cacheSeconds: 0 }, PROD).cacheSeconds, 0);
});

test("normalizeOptions: statiskt bygge stänger av förhandsgranskning och trafik (kräver server)", () => {
  const o = normalizeOptions({ analytics: true, preview: true }, { dev: false, isStatic: true });
  assert.equal(o.analytics, false);
  assert.equal(o.preview, false);
  assert.equal(o.frameHeaders, false);
});

test("buildRuntimeConfig: nyckel och hemligheter är tomma platshållare, aldrig värden från bygget", () => {
  const cfg = buildRuntimeConfig(normalizeOptions({ apiUrl: "http://cms.test" }, PROD));
  assert.deepEqual(cfg, {
    apiKey: "",
    apiUrl: "http://cms.test",
    revalidateSecret: "",
    deployHookUrl: "",
    cacheSeconds: 60,
    frameHeaders: true,
    panelOrigins: [],
  });
  assert.deepEqual(buildRuntimeConfig(normalizeOptions({ panelOrigins: ["https://p.example"], preview: false }, PROD)).panelOrigins, ["https://p.example"]);
  assert.equal(buildRuntimeConfig(normalizeOptions({ preview: false }, PROD)).frameHeaders, false);
});

test("buildRuntimeConfig: värden som redan står i nuxt.config behålls", () => {
  const cfg = buildRuntimeConfig(normalizeOptions({}, PROD), { apiUrl: "http://egen.test", cacheSeconds: 5 });
  assert.equal(cfg.apiUrl, "http://egen.test");
  assert.equal(cfg.cacheSeconds, 5);
  assert.equal(cfg.apiKey, "");
});
