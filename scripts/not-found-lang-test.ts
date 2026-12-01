/**
 * Tester för lib/not-found-lang.ts (språket på 404-sidan, app/global-not-found.tsx).
 *
 *   npm run test:not-found
 */
import assert from "node:assert/strict";
import { notFoundLangForPath, notFoundLangFromHeader } from "../lib/not-found-lang";

for (const path of ["/en", "/en/", "/en/finns-inte", "/en/docs/finns-inte", "/en/compare/x"]) {
  assert.equal(notFoundLangForPath(path), "en", path);
}
for (const path of ["/", "/finns-inte", "/english", "/enkel", "/docs/en", "/EN/x"]) {
  assert.equal(notFoundLangForPath(path), "sv", path);
}
assert.equal(notFoundLangFromHeader("en"), "en");
for (const value of [null, undefined, "", "sv", "EN", "en-US", "de"]) {
  assert.equal(notFoundLangFromHeader(value), "sv", String(value));
}

console.log("✔ not-found-lang: språket följer /en, allt annat är svenska");
