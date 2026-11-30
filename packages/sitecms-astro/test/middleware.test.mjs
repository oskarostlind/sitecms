// Middlewaren: kontext, locals, förhandsgranskningens svarsheaders.
import { test } from "node:test";
import assert from "node:assert/strict";
import { applyPreviewHeaders, createMiddleware, mergeFrameAncestors } from "../dist/middleware.js";
import { currentRequest } from "../dist/context.js";
import { isPreview } from "../dist/index.js";

const withCookie = (token) =>
  new Request("https://kund.se/", { headers: token ? { cookie: `sitecms_preview=${token}; sitecms_preview_origin=https%3A%2F%2Fsitecms.se` } : {} });

test("middleware: förrenderade sidor rörs inte (ingen request läses)", async () => {
  const onRequest = createMiddleware();
  let touched = false;
  const context = {
    get request() {
      touched = true;
      throw new Error("ingen request på förrenderad sida");
    },
    isPrerendered: true,
    locals: {},
  };
  const res = await onRequest(context, async () => new Response("ok"));
  assert.equal(await res.text(), "ok");
  assert.equal(touched, false);
  assert.deepEqual(context.locals, {});
});

test("middleware: vanlig förfrågan → locals.sitecms.preview false, kontexten finns i next(), inga extra headers", async () => {
  const onRequest = createMiddleware();
  const context = { request: withCookie(null), locals: {} };
  let seen;
  const res = await onRequest(context, async () => {
    seen = { store: currentRequest(), preview: isPreview() };
    return new Response("<html></html>", { headers: { "content-type": "text/html" } });
  });
  assert.deepEqual(context.locals.sitecms, { preview: false, previewToken: null });
  assert.equal(seen.store.request, context.request);
  assert.equal(seen.store.token, null);
  assert.equal(seen.preview, false);
  assert.equal(res.headers.get("content-security-policy"), null);
  assert.equal(res.headers.get("cache-control"), null);
  assert.equal(currentRequest(), undefined, "kontexten lever bara under anropet");
});

test("middleware: preview-cookie → token i kontext och locals, frame-ancestors, no-store, X-Frame-Options borta", async () => {
  const onRequest = createMiddleware();
  const context = { request: withCookie("pv_1"), locals: {} };
  let inside;
  const res = await onRequest(context, async () => {
    inside = { token: currentRequest()?.token, preview: isPreview() };
    return new Response("x", { headers: { "x-frame-options": "DENY", "content-security-policy": "default-src 'self'; frame-ancestors 'none'" } });
  });
  assert.deepEqual(inside, { token: "pv_1", preview: true });
  assert.deepEqual(context.locals.sitecms, { preview: true, previewToken: "pv_1" });
  assert.equal(res.headers.get("x-frame-options"), null);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
  assert.equal(res.headers.get("content-security-policy"), "default-src 'self'; frame-ancestors 'self' https://sitecms.se https://www.sitecms.se");
});

test("middleware: egna panelOrigins ersätter standard", async () => {
  const onRequest = createMiddleware({ panelOrigins: ["https://panel.example.test", "https://*.example.test"] });
  const res = await onRequest({ request: withCookie("pv_1"), locals: {} }, async () => new Response("x"));
  assert.equal(res.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example.test https://*.example.test");
});

test("middleware: oföränderliga svar (Response.redirect) byggs om med headers", async () => {
  const onRequest = createMiddleware();
  const res = await onRequest({ request: withCookie("pv_1"), locals: {} }, async () => Response.redirect("https://kund.se/ny", 302));
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://kund.se/ny");
  assert.match(res.headers.get("content-security-policy"), /^frame-ancestors 'self'/);
  assert.equal(res.headers.get("cache-control"), "private, no-store");
});

test("mergeFrameAncestors: ersätter bara frame-ancestors", () => {
  assert.equal(mergeFrameAncestors(null, "frame-ancestors 'self'"), "frame-ancestors 'self'");
  assert.equal(mergeFrameAncestors("script-src 'self'", "frame-ancestors 'self' https://a.test"), "script-src 'self'; frame-ancestors 'self' https://a.test");
  assert.equal(mergeFrameAncestors("Frame-Ancestors 'none'; img-src *", "frame-ancestors 'self'"), "img-src *; frame-ancestors 'self'");
});

test("applyPreviewHeaders: returnerar samma svar när headers går att ändra", () => {
  const res = new Response("x");
  assert.equal(applyPreviewHeaders(res), res);
});

test("middleware: samtidiga förfrågningar får var sin kontext", async () => {
  const onRequest = createMiddleware();
  const run = (token) =>
    onRequest({ request: withCookie(token), locals: {} }, async () => {
      await new Promise((r) => setTimeout(r, Math.random() * 10));
      return new Response(currentRequest()?.token ?? "ingen");
    }).then((r) => r.text());
  assert.deepEqual(await Promise.all(["pv_a", "pv_b", null, "pv_c"].map(run)), ["pv_a", "pv_b", "ingen", "pv_c"]);
});

test("middleware: panelens origin räknas vid anropet — env-option, locals.runtime.env (Cloudflare) eller process.env", async () => {
  const html = async () => new Response("<html></html>", { headers: { "content-type": "text/html" } });
  const fromOption = await createMiddleware({ env: { CMS_API_URL: "https://panel.example" } })({ request: withCookie("pv_1"), locals: {} }, html);
  assert.equal(fromOption.headers.get("content-security-policy"), "frame-ancestors 'self' https://panel.example https://www.sitecms.se");

  const onRequest = createMiddleware();
  const fromRuntime = await onRequest({ request: withCookie("pv_1"), locals: { runtime: { env: { CMS_API_URL: "https://cf.example" } } } }, html);
  assert.equal(fromRuntime.headers.get("content-security-policy"), "frame-ancestors 'self' https://cf.example https://www.sitecms.se");

  process.env.CMS_API_URL = "https://process.example";
  try {
    const fromProcess = await onRequest({ request: withCookie("pv_1"), locals: {} }, html);
    assert.equal(fromProcess.headers.get("content-security-policy"), "frame-ancestors 'self' https://process.example https://www.sitecms.se");
  } finally {
    delete process.env.CMS_API_URL;
  }
});
