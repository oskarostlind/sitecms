// Förhandsgranskningens protokoll, serverhjälpare och vanilla-klienten (med en minimal fejk-DOM).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  PREVIEW_COOKIE,
  PREVIEW_ORIGIN_COOKIE,
  defaultPanelOrigins,
  normalizeOrigin,
  parseCookieHeader,
  parseEditableValue,
  parsePanelMessage,
  previewFrameHeaders,
  safePreviewPath,
  serializeCookie,
} from "../dist/preview.js";
import { previewExitHref, startPreview } from "../dist/preview-client.js";

delete process.env.CMS_API_URL;

test("parsePanelMessage: bara giltiga v1-meddelanden från panelen", () => {
  const env = { source: "sitecms", v: 1 };
  assert.deepEqual(parsePanelMessage({ ...env, type: "refresh" }), { ...env, type: "refresh" });
  assert.deepEqual(parsePanelMessage({ ...env, type: "patch", page: "home", key: "hero.title", kind: "text", value: "Hej" }), {
    ...env,
    type: "patch",
    page: "home",
    key: "hero.title",
    kind: "text",
    value: "Hej",
  });
  assert.equal(parsePanelMessage({ ...env, type: "patch", page: "home", key: "a", kind: "image", value: "u", alt: "Alt" }).alt, "Alt");
  assert.deepEqual(parsePanelMessage({ ...env, type: "highlight", page: "home", key: "a" }), { ...env, type: "highlight", page: "home", key: "a" });
  assert.deepEqual(parsePanelMessage({ ...env, type: "overlays", enabled: false }), { ...env, type: "overlays", enabled: false });
  for (const bad of [
    null,
    "x",
    { ...env, v: 2, type: "refresh" },
    { source: "sitecms-preview", v: 1, type: "refresh" },
    { ...env, type: "patch", page: "home", key: "a b", kind: "text", value: "x" },
    { ...env, type: "patch", page: "home", key: "a", kind: "html", value: "x" },
    { ...env, type: "patch", page: "home", key: "a", kind: "text", value: 1 },
    { ...env, type: "highlight", page: "x".repeat(201), key: "a" },
    { ...env, type: "overlays", enabled: "ja" },
    { ...env, type: "okänd" },
  ]) {
    assert.equal(parsePanelMessage(bad), null, JSON.stringify(bad));
  }
});

test("parseEditableValue, safePreviewPath, normalizeOrigin", () => {
  assert.deepEqual(parseEditableValue("home:hero.title"), { page: "home", key: "hero.title" });
  assert.equal(parseEditableValue("home"), null);
  assert.equal(parseEditableValue("x:y:z"), null);
  for (const [input, expected] of [
    ["/om-oss?x=1#k", "/om-oss?x=1#k"],
    ["//evil.se", "/"],
    ["/\\evil.se", "/"],
    ["https://evil.se", "/"],
    [null, "/"],
  ]) {
    assert.equal(safePreviewPath(input), expected);
  }
  assert.equal(normalizeOrigin("https://sitecms.se/"), "https://sitecms.se");
  assert.equal(normalizeOrigin("https://sitecms.se/admin"), null);
  assert.equal(normalizeOrigin("javascript:alert(1)"), null);
});

test("cookies: serializeCookie och parseCookieHeader går ihop", () => {
  const set = serializeCookie(PREVIEW_ORIGIN_COOKIE, "https://sitecms.se", { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/", maxAge: 60 });
  assert.equal(set, "sitecms_preview_origin=https%3A%2F%2Fsitecms.se; Path=/; Max-Age=60; HttpOnly; Secure; SameSite=None; Partitioned");
  const pair = set.split(";")[0];
  assert.deepEqual(parseCookieHeader(`${PREVIEW_COOKIE}=abc; ${pair}; trasig=%E0%A4%A`), {
    sitecms_preview: "abc",
    sitecms_preview_origin: "https://sitecms.se",
    trasig: "%E0%A4%A",
  });
});

test("previewFrameHeaders: default, CMS_API_URL och egen lista", () => {
  assert.equal(previewFrameHeaders()[0].value, "frame-ancestors 'self' https://sitecms.se https://www.sitecms.se");
  process.env.CMS_API_URL = "http://localhost:3000/";
  try {
    assert.equal(previewFrameHeaders()[0].value, "frame-ancestors 'self' http://localhost:3000 https://www.sitecms.se");
  } finally {
    delete process.env.CMS_API_URL;
  }
  const original = console.warn;
  console.warn = () => {};
  try {
    assert.equal(previewFrameHeaders(["https://*.vercel.app", "inte en url"])[0].value, "frame-ancestors 'self' https://*.vercel.app");
  } finally {
    console.warn = original;
  }
});

test("previewFrameHeaders/defaultPanelOrigins: env-option vid anropet (objekt eller funktion), före process.env", () => {
  assert.deepEqual(defaultPanelOrigins(), ["https://sitecms.se", "https://www.sitecms.se"]);
  process.env.CMS_API_URL = "https://process.example";
  try {
    assert.equal(
      previewFrameHeaders(undefined, { env: { CMS_API_URL: "https://panel.example/" } })[0].value,
      "frame-ancestors 'self' https://panel.example https://www.sitecms.se",
    );
    assert.equal(
      previewFrameHeaders(null, { env: (n) => (n === "CMS_API_URL" ? "http://localhost:4000" : undefined) })[0].value,
      "frame-ancestors 'self' http://localhost:4000 https://www.sitecms.se",
    );
    // Saknas i env → process.env, räknat vid varje anrop.
    assert.equal(previewFrameHeaders(undefined, { env: {} })[0].value, "frame-ancestors 'self' https://process.example https://www.sitecms.se");
    process.env.CMS_API_URL = "https://senare.example";
    assert.deepEqual(defaultPanelOrigins(), ["https://senare.example", "https://www.sitecms.se"]);
    // En egen lista vinner över env.
    assert.equal(previewFrameHeaders(["https://egen.example"], { env: { CMS_API_URL: "https://x.example" } })[0].value, "frame-ancestors 'self' https://egen.example");
  } finally {
    delete process.env.CMS_API_URL;
  }
});

// ---------------------------------------------------------------------------
// startPreview med en minimal fejk-DOM
// ---------------------------------------------------------------------------

class FakeElement {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.attrs = { ...attrs };
    this.style = {};
    this.childNodes = [];
    this.children = [];
    this.parentElement = null;
    this.isConnected = true;
  }
  setAttribute(n, v) {
    this.attrs[n] = String(v);
  }
  getAttribute(n) {
    return n in this.attrs ? this.attrs[n] : null;
  }
  hasAttribute(n) {
    return n in this.attrs;
  }
  removeAttribute(n) {
    delete this.attrs[n];
  }
  appendChild(child) {
    child.parentNode = this;
    child.parentElement = this;
    this.childNodes.push(child);
    if (child instanceof FakeElement) this.children.push(child);
    return child;
  }
  append(...nodes) {
    for (const n of nodes) this.appendChild(n);
  }
  removeChild(child) {
    this.childNodes = this.childNodes.filter((n) => n !== child);
    this.children = this.children.filter((n) => n !== child);
    child.parentNode = null;
  }
  remove() {
    this.parentElement?.removeChild(this);
  }
  querySelector(sel) {
    return sel === "img" ? this.children.find((c) => c.tagName === "IMG") ?? null : null;
  }
  querySelectorAll() {
    return [];
  }
  getBoundingClientRect() {
    return { top: 100, left: 10, width: 50, height: 20 };
  }
  set textContent(v) {
    this._text = v;
  }
}

function fakeFrame({ inFrame = true } = {}) {
  const posted = [];
  const listeners = {};
  const store = new Map();
  const title = new FakeElement("h1", { "data-sitecms": "home:hero.title" });
  title.appendChild({ nodeType: 3, nodeValue: "Gammal" });
  const img = new FakeElement("img", { "data-sitecms": "home:hero.image", src: "a.jpg", srcset: "a.jpg 1x" });
  const body = new FakeElement("body");
  const root = new FakeElement("html");
  const parent = { postMessage: (data, origin) => posted.push({ data, origin }) };
  const win = {
    location: { pathname: "/om-oss", search: "?x=1", reload: () => posted.push({ reload: true }) },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) },
    matchMedia: () => ({ matches: true }),
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
    addEventListener: (type, fn) => (listeners[type] = fn),
    removeEventListener: (type) => delete listeners[type],
  };
  win.parent = inFrame ? parent : win;
  globalThis.window = win;
  globalThis.document = {
    title: "Om oss",
    body,
    documentElement: root,
    createElement: (tag) => new FakeElement(tag),
    createTextNode: (value) => ({ nodeType: 3, nodeValue: value }),
    addEventListener: () => {},
    removeEventListener: () => {},
    querySelectorAll: (sel) => {
      const all = [title, img];
      if (sel === "[data-sitecms]") return all;
      const m = sel.match(/^\[data-sitecms="(.+)"\]$/);
      return m ? all.filter((el) => el.getAttribute("data-sitecms") === m[1]) : [];
    },
  };
  return {
    posted,
    listeners,
    store,
    title,
    img,
    body,
    root,
    parent,
    send(data, origin = "https://sitecms.se", source = parent) {
      listeners.message({ origin, source, data });
    },
    cleanup() {
      delete globalThis.window;
      delete globalThis.document;
    },
  };
}

const wait = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const env = { source: "sitecms", v: 1 };

test("startPreview i iframe: ready med fält, patch, refresh via onRefresh, origin-kontroll och stop", async () => {
  const f = fakeFrame();
  try {
    let refreshed = 0;
    const ctl = startPreview({ panelOrigin: "https://sitecms.se", onRefresh: async () => void refreshed++ });
    assert.equal(f.root.hasAttribute("data-sitecms-preview"), true);
    await wait();
    assert.deepEqual(f.posted[0], {
      origin: "https://sitecms.se",
      data: {
        source: "sitecms-preview",
        v: 1,
        type: "ready",
        path: "/om-oss?x=1",
        title: "Om oss",
        fields: [
          { page: "home", key: "hero.title" },
          { page: "home", key: "hero.image" },
        ],
      },
    });

    f.send({ ...env, type: "patch", page: "home", key: "hero.title", kind: "text", value: "Ny rubrik" });
    assert.equal(f.title.childNodes[0].nodeValue, "Ny rubrik");
    f.send({ ...env, type: "patch", page: "home", key: "hero.image", kind: "image", value: "b.jpg", alt: "Ny bild" });
    assert.equal(f.img.getAttribute("src"), "b.jpg");
    assert.equal(f.img.getAttribute("srcset"), null);
    assert.equal(f.img.alt, "Ny bild");

    // Fel origin eller fel källa ignoreras.
    f.send({ ...env, type: "patch", page: "home", key: "hero.title", kind: "text", value: "Hack" }, "https://evil.se");
    f.send({ ...env, type: "patch", page: "home", key: "hero.title", kind: "text", value: "Hack" }, "https://sitecms.se", {});
    assert.equal(f.title.childNodes[0].nodeValue, "Ny rubrik");

    f.posted.length = 0;
    f.send({ ...env, type: "refresh" });
    await wait();
    assert.equal(refreshed, 1);
    assert.deepEqual(
      f.posted.map((p) => p.data.type),
      ["refreshed", "ready"],
    );

    ctl.stop();
    assert.equal(f.listeners.message, undefined);
    assert.equal(f.root.hasAttribute("data-sitecms-preview"), false);
  } finally {
    f.cleanup();
  }
});

test("startPreview utan onRefresh: refresh laddar om sidan och nästa start skickar refreshed + ready", async () => {
  const f = fakeFrame();
  try {
    const ctl = startPreview({ panelOrigin: "https://sitecms.se" });
    await wait();
    f.posted.length = 0;
    f.send({ ...env, type: "refresh" });
    await wait(5);
    assert.deepEqual(f.posted, [{ reload: true }]);
    ctl.stop();

    // "Efter omladdningen": samma sessionStorage.
    f.posted.length = 0;
    const again = startPreview({ panelOrigin: "https://sitecms.se" });
    await wait();
    assert.deepEqual(
      f.posted.map((p) => p.data.type),
      ["refreshed", "ready"],
    );
    assert.equal(f.store.size, 0);
    again.stop();
  } finally {
    f.cleanup();
  }
});

test("startPreview utanför iframe: bar med Avsluta-länk; utan webbläsare: no-op", () => {
  const f = fakeFrame({ inFrame: false });
  try {
    const ctl = startPreview({ panelOrigin: "https://sitecms.se", exitHref: "/api/sitecms/preview?disable=1" });
    const bar = f.body.children.at(-1);
    assert.equal(bar.getAttribute("aria-label"), "Förhandsgranskning");
    const link = bar.children.find((c) => c.tagName === "A");
    assert.equal(link.href, "/api/sitecms/preview?disable=1&path=%2Fom-oss");
    assert.equal(f.listeners.message, undefined, "ingen kommunikation utanför iframe");
    ctl.stop();
    assert.equal(f.body.children.includes(bar), false);
  } finally {
    f.cleanup();
  }
  assert.equal(previewExitHref("/x", ""), "/x?path=%2F");
  const noop = startPreview({ panelOrigin: null });
  noop.ready();
  noop.stop();
});
