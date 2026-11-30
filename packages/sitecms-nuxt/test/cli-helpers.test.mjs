// Rena CLI-hjälpare: nuxt.config-ändringen och .gitignore.
import { test } from "node:test";
import assert from "node:assert/strict";
import { addEnvToGitignore, addModuleToNuxtConfig, gitignoreCoversEnv } from "../dist/cli-helpers.js";

test("nuxt.config: tom modules-lista", () => {
  const r = addModuleToNuxtConfig("export default defineNuxtConfig({\n  modules: [],\n});\n");
  assert.equal(r.result, "added");
  assert.equal(r.text, "export default defineNuxtConfig({\n  modules: ['sitecms-nuxt'],\n});\n");
});

test("nuxt.config: flerradig lista — modulen läggs först med samma indrag", () => {
  const src = "export default defineNuxtConfig({\n  modules: [\n    '@nuxt/image',\n    '@nuxt/fonts',\n  ],\n  devtools: { enabled: true },\n});\n";
  const r = addModuleToNuxtConfig(src);
  assert.equal(r.result, "added");
  assert.equal(r.text, "export default defineNuxtConfig({\n  modules: [\n    'sitecms-nuxt',\n    '@nuxt/image',\n    '@nuxt/fonts',\n  ],\n  devtools: { enabled: true },\n});\n");
});

test("nuxt.config: lista på en rad", () => {
  const r = addModuleToNuxtConfig("export default defineNuxtConfig({ modules: ['@nuxt/image'] })");
  assert.equal(r.result, "added");
  assert.equal(r.text, "export default defineNuxtConfig({ modules: ['sitecms-nuxt', '@nuxt/image'] })");
});

test("nuxt.config: inline i en enradig config, men inte nästlat", () => {
  const ok = addModuleToNuxtConfig("export default defineNuxtConfig({ css: [], modules: ['@nuxt/image'] })");
  assert.equal(ok.result, "added");
  assert.equal(ok.text, "export default defineNuxtConfig({ css: [], modules: ['sitecms-nuxt', '@nuxt/image'] })");
  const nested = "export default defineNuxtConfig({ $production: { modules: ['a'] } })";
  assert.deepEqual(addModuleToNuxtConfig(nested), { result: "manual", text: nested });
});

test("nuxt.config: ingen modules — nyckeln läggs först i objektet", () => {
  const src = "export default defineNuxtConfig({\n  devtools: { enabled: true },\n  css: ['~/main.css'],\n})\n";
  const r = addModuleToNuxtConfig(src);
  assert.equal(r.result, "added");
  assert.equal(r.text, "export default defineNuxtConfig({\n  modules: ['sitecms-nuxt'],\n  devtools: { enabled: true },\n  css: ['~/main.css'],\n})\n");
  assert.equal(addModuleToNuxtConfig("export default defineNuxtConfig({})").text, "export default defineNuxtConfig({ modules: ['sitecms-nuxt'],})");
});

test("nuxt.config: bevarar CRLF och tab-indrag", () => {
  const r = addModuleToNuxtConfig("export default defineNuxtConfig({\r\n\tmodules: [\r\n\t\t'@nuxt/image',\r\n\t],\r\n});\r\n");
  assert.equal(r.result, "added");
  assert.equal(r.text, "export default defineNuxtConfig({\r\n\tmodules: [\r\n\t\t'sitecms-nuxt',\r\n\t\t'@nuxt/image',\r\n\t],\r\n});\r\n");
});

test("nuxt.config: finns modulen redan ändras inget (båda citattecknen)", () => {
  for (const q of ["'", '"']) {
    const src = `export default defineNuxtConfig({ modules: [${q}sitecms-nuxt${q}] })`;
    assert.deepEqual(addModuleToNuxtConfig(src), { result: "present", text: src });
  }
});

test("nuxt.config: ovanliga former lämnas för manuell ändring och rörs inte", () => {
  const nested = "export default defineNuxtConfig({\n  $production: {\n    modules: ['a'],\n  },\n});\n";
  assert.deepEqual(addModuleToNuxtConfig(nested), { result: "manual", text: nested });
  const two = "export default defineNuxtConfig({\n  modules: ['a'],\n  $development: {\n  modules: ['b'],\n  },\n});\n";
  assert.equal(addModuleToNuxtConfig(two).result, "manual");
  const noDefine = "export default { modules: undefined }\nconst x = 1;\n";
  assert.deepEqual(addModuleToNuxtConfig(noDefine), { result: "manual", text: noDefine });
  const commented = "export default defineNuxtConfig({\n  // modules: ['gammal'],\n  devtools: {},\n});\n";
  const r = addModuleToNuxtConfig(commented);
  assert.equal(r.result, "added");
  assert.match(r.text, /^export default defineNuxtConfig\(\{\n  modules: \['sitecms-nuxt'\],\n  \/\/ modules/);
});

test("nuxt.config: är idempotent", () => {
  const first = addModuleToNuxtConfig("export default defineNuxtConfig({\n  modules: [],\n});\n");
  assert.equal(addModuleToNuxtConfig(first.text).result, "present");
});

test(".gitignore: täcks .env?", () => {
  assert.equal(gitignoreCoversEnv("node_modules\n.env\n.env.*\n"), true);
  assert.equal(gitignoreCoversEnv(".env*\n"), true);
  assert.equal(gitignoreCoversEnv("/.env\n"), true);
  assert.equal(gitignoreCoversEnv("# .env\n.env.local\n"), false, "bara .env.local täcker inte .env");
  assert.equal(gitignoreCoversEnv(".env.*\n"), false, ".env.* matchar inte .env");
  assert.equal(gitignoreCoversEnv("!.env\n"), false);
  assert.equal(gitignoreCoversEnv(""), false);
});

test(".gitignore: .env läggs sist, radslut bevaras, redan täckt ger null", () => {
  assert.equal(addEnvToGitignore("node_modules\n"), "node_modules\n.env\n");
  assert.equal(addEnvToGitignore("node_modules"), "node_modules\n.env\n");
  assert.equal(addEnvToGitignore("a\r\nb\r\n"), "a\r\nb\r\n.env\r\n");
  assert.equal(addEnvToGitignore(""), ".env\n");
  assert.equal(addEnvToGitignore(".env\n"), null);
});
