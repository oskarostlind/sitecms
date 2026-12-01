// Klienten (createSitecms) mot dist/ — fetch mockas, ingen nätverkstrafik.
import { test } from "node:test";
import assert from "node:assert/strict";
import { SitecmsError, apiBase, block, cacheSize, clearCache, createSitecms, editable, image, seo, text } from "../dist/index.js";

const KEY = "sk_test_core";
const API = "https://cms.example";

delete process.env.CMS_API_KEY;
delete process.env.CMS_SITE;
delete process.env.CMS_API_URL;

const json = (status, data) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json" } });

/** fetch-mock som loggar anropen och svarar via handler(url, init, n). */
function mockFetch(handler = () => json(200, {})) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), init, headers: new Headers(init.headers) });
    return handler(String(url), init, calls.length);
  };
  fn.calls = calls;
  return fn;
}

const CONTENT = {
  site: { name: "Kund", domain: null },
  pages: [
    {
      slug: "home",
      title: "Start",
      blocks: [
        { key: "hero.title", type: "text", value: "Hej <då>", alt: null, html: null },
        { key: "hero.image", type: "image", value: "https://x/y.jpg", alt: "Ett hus", html: null },
        { key: "intro", type: "richtext", value: "**fet**", alt: null, html: "<p><strong>fet</strong></p>" },
      ],
    },
  ],
  services: [],
  seo: [{ pageSlug: "home", title: "T", description: null, ogImage: null }],
};

test("URL:er: nyckel-routes, slug-routes och apiBase", async () => {
  const fetch = mockFetch((url) =>
    url.includes("/posts/") ? json(200, { post: { slug: "x" } }) : url.endsWith("/posts") ? json(200, { posts: [] }) : json(200, CONTENT),
  );
  const cms = createSitecms({ apiKey: KEY, fetch });
  assert.equal(cms.base, "https://sitecms.se/api/v1/site");
  await cms.getContent();
  await cms.getPosts();
  await cms.getPost("hej då");
  await cms.health();
  assert.deepEqual(
    fetch.calls.map((c) => c.url),
    [
      "https://sitecms.se/api/v1/site/content",
      "https://sitecms.se/api/v1/site/posts",
      "https://sitecms.se/api/v1/site/posts/hej%20d%C3%A5",
      "https://sitecms.se/api/v1/site/health",
    ],
  );
  assert.equal(fetch.calls[0].init.headers["x-api-key"], KEY);

  const slug = mockFetch(() => json(200, CONTENT));
  await createSitecms({ apiKey: KEY, apiUrl: `${API}/`, site: "kund", fetch: slug }).getContent();
  assert.equal(slug.calls[0].url, `${API}/api/v1/sites/kund/content`);

  assert.equal(apiBase(undefined), "https://sitecms.se/api/v1/site");
  assert.equal(apiBase("", "a b"), "https://sitecms.se/api/v1/sites/a%20b");
});

test("miljön: CMS_API_KEY/CMS_API_URL/CMS_SITE; explicit apiKey ignorerar CMS_SITE; saknad nyckel kastar", async () => {
  const fetch = mockFetch(() => json(200, CONTENT));
  process.env.CMS_API_KEY = KEY;
  process.env.CMS_API_URL = API;
  process.env.CMS_SITE = "norrhed";
  try {
    await createSitecms({ fetch }).getContent();
    await createSitecms({ apiKey: "annan", fetch }).getContent();
  } finally {
    delete process.env.CMS_API_KEY;
    delete process.env.CMS_API_URL;
    delete process.env.CMS_SITE;
  }
  assert.deepEqual(
    fetch.calls.map((c) => c.url),
    [`${API}/api/v1/sites/norrhed/content`, `${API}/api/v1/site/content`],
  );
  assert.throws(() => createSitecms({ fetch }), /sitecms-js: apiKey saknas \(CMS_API_KEY\)/);
  assert.throws(() => createSitecms({ fetch, clientName: "sitecms-astro" }), /^Error: sitecms-astro: apiKey saknas/);
});

test("locale: skickas som ?locale= bara när det är satt; per anrop vinner över klientens", async () => {
  const fetch = mockFetch((url) => (url.includes("/posts") ? json(200, { posts: [], post: { slug: "a" } }) : json(200, CONTENT)));
  const plain = createSitecms({ apiKey: KEY, apiUrl: API, fetch });
  await plain.getContent();
  await plain.getContent({ locale: "en" });
  await plain.getContent({ locale: "  " });
  const en = createSitecms({ apiKey: KEY, apiUrl: API, fetch, locale: "en" });
  await en.getContent();
  await en.getContent({ locale: "de" });
  await en.getPosts();
  await en.getPost("a/b");
  assert.deepEqual(
    fetch.calls.map((c) => c.url),
    [
      `${API}/api/v1/site/content`,
      `${API}/api/v1/site/content?locale=en`,
      `${API}/api/v1/site/content`,
      `${API}/api/v1/site/content?locale=en`,
      `${API}/api/v1/site/content?locale=de`,
      `${API}/api/v1/site/posts?locale=en`,
      `${API}/api/v1/site/posts/a%2Fb?locale=en`,
    ],
  );
  // health har ingen locale.
  await en.health();
  assert.equal(fetch.calls.at(-1).url, `${API}/api/v1/site/health`);
});

test("samlingar: serverns format (Fas 2) — getCollections, getEntries, getEntriesPage, getEntry (404 → null)", async () => {
  // Exakt de former sitecms svarar med (lib/collections/serialize.ts, app/api/v1/_lib/collections.ts).
  const COLLECTION = {
    key: "medarbetare",
    label: "Medarbetare",
    singular: "Medarbetare",
    description: null,
    titleField: "namn",
    slug: true,
    sortable: true,
    fields: [
      { key: "namn", type: "text", label: "Namn", help: null, required: true },
      { key: "bio", type: "richtext", label: null, help: null, required: false },
      { key: "bild", type: "image", label: null, help: null, required: false },
      { key: "avdelning", type: "select", label: null, help: null, required: false, options: [{ value: "el", label: "El" }] },
    ],
  };
  const ENTRY = {
    id: "e1",
    slug: "anna",
    title: "Anna",
    sortOrder: 0,
    publishedAt: "2026-11-30T10:00:00.000Z",
    updatedAt: "2026-11-30T10:00:00.000Z",
    data: { namn: "Anna", bio: { value: "*hej*", html: "<p><em>hej</em></p>" }, bild: { value: "https://x/a.jpg", alt: "Anna" }, avdelning: null },
  };
  const LIST = { collection: COLLECTION, entries: [ENTRY], total: 7, limit: 1, offset: 2 };
  const fetch = mockFetch((url) => {
    const path = new URL(url).pathname;
    if (path.endsWith("/collections")) return json(200, { collections: [{ ...COLLECTION, entryCount: 7 }] });
    if (path.endsWith("/collections/medarbetare")) return json(200, LIST);
    if (path.endsWith("/collections/medarbetare/anna")) return json(200, { collection: COLLECTION, entry: ENTRY });
    if (path.endsWith("/collections/saknas")) return json(404, { error: 'Samlingen "saknas" hittades inte.' });
    return json(404, { error: "Posten hittades inte." });
  });
  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch });
  assert.deepEqual(await cms.getCollections(), [{ ...COLLECTION, entryCount: 7 }]);
  assert.deepEqual(await cms.getEntries("medarbetare", { limit: 1, offset: 2, locale: "en" }), [ENTRY]);
  assert.deepEqual(await cms.getEntriesPage("medarbetare"), LIST);
  assert.deepEqual(await cms.getEntry("medarbetare", "anna"), ENTRY);
  assert.equal(await cms.getEntry("medarbetare", "okänd"), null);
  await assert.rejects(() => cms.getEntries("saknas"), (err) => err instanceof SitecmsError && err.status === 404 && /Samlingen "saknas" hittades inte/.test(err.message));
  assert.deepEqual(
    fetch.calls.map((c) => c.url),
    [
      `${API}/api/v1/site/collections`,
      `${API}/api/v1/site/collections/medarbetare?limit=1&offset=2&locale=en`,
      `${API}/api/v1/site/collections/medarbetare`,
      `${API}/api/v1/site/collections/medarbetare/anna`,
      `${API}/api/v1/site/collections/medarbetare/ok%C3%A4nd`,
      `${API}/api/v1/site/collections/saknas`,
    ],
  );
  // Ogiltiga limit/offset skickas inte (servern svarar 400 på limit 0).
  await cms.getEntries("medarbetare", { limit: -1, offset: Number.NaN });
  assert.equal(fetch.calls.at(-1).url, `${API}/api/v1/site/collections/medarbetare`);
  await cms.getEntries("medarbetare", { limit: 0, offset: 0 });
  assert.equal(fetch.calls.at(-1).url, `${API}/api/v1/site/collections/medarbetare?offset=0`);
});

test("locale-svaret (Fas 3): locale/locales/defaultLocale och fallback/fallbackFields går igenom oförändrade; okänt språk → 400", async () => {
  const LOCALIZED = {
    ...CONTENT,
    pages: [{ slug: "home", title: "Start", blocks: [{ key: "hero.title", type: "text", value: "Hello", alt: null, html: null, fallback: false }] }],
    services: [{ title: "Tjänst", description: null, price: null, fallback: true, fallbackFields: ["title"] }],
    seo: [{ pageSlug: "home", title: "T", description: null, ogImage: null, fallback: true, fallbackFields: ["title", "description"] }],
    locale: "en",
    locales: ["sv", "en"],
    defaultLocale: "sv",
  };
  const POSTS = {
    posts: [{ slug: "a", title: "A", excerpt: null, coverImage: null, coverImageAlt: null, publishedAt: null, fallback: true, fallbackFields: ["excerpt"] }],
    locale: "en",
    locales: ["sv", "en"],
    defaultLocale: "sv",
  };
  const fetch = mockFetch((url) => {
    const u = new URL(url);
    if (u.searchParams.get("locale") === "xx") return json(400, { error: 'Språket "xx" finns inte på sajten.', code: "locale_unknown" });
    if (u.pathname.endsWith("/content")) return json(200, LOCALIZED);
    if (u.pathname.endsWith("/posts")) return json(200, POSTS);
    return json(404, { error: "Hittades inte." });
  });
  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch, locale: "en" });
  assert.deepEqual(await cms.getContent(), LOCALIZED);
  assert.deepEqual(await cms.getPosts(), POSTS.posts);
  await assert.rejects(() => cms.getContent({ locale: "xx" }), (err) => err instanceof SitecmsError && err.status === 400 && /finns inte på sajten/.test(err.message));
});

test("requestInit: default inget för read, no-store för preview och write; egen funktion per sort", async () => {
  const fetch = mockFetch((url) => (url.includes("quote") ? json(201, { id: "q", emailStatus: "sent" }) : json(200, CONTENT)));
  await createSitecms({ apiKey: KEY, apiUrl: API, fetch }).getContent();
  assert.equal(fetch.calls[0].init.cache, undefined);

  const kinds = [];
  const custom = createSitecms({
    apiKey: KEY,
    apiUrl: API,
    fetch,
    previewToken: () => "scp_x",
    requestInit: (kind) => {
      kinds.push(kind);
      return kind === "read" ? { next: { tags: ["egen"] } } : undefined;
    },
  });
  await custom.getContent();
  const preview = fetch.calls.at(-1);
  assert.equal(preview.headers.get("x-sitecms-preview"), "scp_x");
  assert.equal(preview.init.cache, "no-store", "undefined → default för preview");
  await custom.getPosts().catch(() => {});
  assert.deepEqual(fetch.calls.at(-1).init.next, { tags: ["egen"] });
  await custom.submitQuoteRequest({ name: "A" });
  assert.equal(fetch.calls.at(-1).init.cache, "no-store");
  assert.deepEqual(kinds, ["preview", "read", "write"]);
});

test("förhandsgranskning: token → x-sitecms-preview; 401/fel → vanligt innehåll; false/tom → ingen preview", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = (m) => warnings.push(m);
  try {
    const failing = mockFetch((url, init, n) => (n === 1 ? json(401, { code: "preview_invalid" }) : json(200, CONTENT)));
    const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch: failing, previewToken: async () => " scp_t " });
    assert.deepEqual(await cms.getContent({ locale: "en" }), CONTENT);
    assert.equal(failing.calls[0].headers.get("x-sitecms-preview"), "scp_t");
    assert.equal(failing.calls[0].url, `${API}/api/v1/site/content?locale=en`);
    assert.equal(failing.calls[1].headers.get("x-sitecms-preview"), null);
    assert.match(warnings[0], /gått ut/);

    for (const previewToken of [false, undefined, () => "", () => null]) {
      const fetch = mockFetch(() => json(200, CONTENT));
      await createSitecms({ apiKey: KEY, apiUrl: API, fetch, previewToken }).getContent();
      assert.equal(fetch.calls.length, 1);
      assert.equal(fetch.calls[0].headers.get("x-sitecms-preview"), null);
    }
  } finally {
    console.warn = original;
  }
});

test("förhandsgranskning på valt språk: previewLocale används bara med token; anropets locale vinner", async () => {
  const fetch = mockFetch(() => json(200, CONTENT));
  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch, locale: "sv", previewToken: () => "scp_t", previewLocale: () => "en" });
  await cms.getContent();
  assert.equal(fetch.calls[0].url, `${API}/api/v1/site/content?locale=en`, "panelens språk före klientens");
  await cms.getContent({ locale: "de" });
  assert.equal(fetch.calls[1].url, `${API}/api/v1/site/content?locale=de`, "anropets språk vinner");

  const noToken = mockFetch(() => json(200, CONTENT));
  await createSitecms({ apiKey: KEY, apiUrl: API, fetch: noToken, previewToken: () => null, previewLocale: () => "en" }).getContent();
  assert.equal(noToken.calls[0].url, `${API}/api/v1/site/content`, "utan preview-token: inget språk från förhandsgranskningen");

  for (const previewLocale of [() => "", () => null, () => "inte ett språk!", () => { throw new Error("x"); }, false]) {
    const f = mockFetch(() => json(200, CONTENT));
    await createSitecms({ apiKey: KEY, apiUrl: API, fetch: f, previewToken: () => "scp_t", previewLocale }).getContent();
    assert.equal(f.calls[0].url, `${API}/api/v1/site/content`);
  }
});

test("förhandsgranskning: token per anrop + panelens språk (previewLocale läses först när token finns)", async () => {
  const fetch = mockFetch(() => json(200, CONTENT));
  let localeReads = 0;
  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch, locale: "sv", previewLocale: () => (localeReads++, "en") });
  await cms.getContent({ previewToken: "anropets" });
  assert.equal(fetch.calls[0].url, `${API}/api/v1/site/content?locale=en`, "panelens språk med anropets token");
  assert.equal(fetch.calls[0].headers.get("x-sitecms-preview"), "anropets");
  await cms.getContent({ previewToken: "anropets", locale: "de" });
  assert.equal(fetch.calls[1].url, `${API}/api/v1/site/content?locale=de`, "anropets språk vinner");
  const before = localeReads;
  await cms.getContent({ previewToken: null });
  assert.equal(fetch.calls[2].url, `${API}/api/v1/site/content?locale=sv`, "utan token: klientens språk, publicerat");
  assert.equal(localeReads, before, "språkkällan läses inte utan token");
});

test("offert: 400 med fält, 429 med serverns meddelande, nätverksfel → status 0; kastar i webbläsaren", async () => {
  const bad = createSitecms({ apiKey: KEY, apiUrl: API, fetch: mockFetch(() => json(400, { error: "Fel", fields: { phone: "Ogiltigt" } })) });
  await assert.rejects(() => bad.submitQuoteRequest({}), (err) => err.status === 400 && err.fields.phone === "Ogiltigt");
  const many = createSitecms({ apiKey: KEY, apiUrl: API, fetch: mockFetch(() => json(429, { error: "För många." })) });
  await assert.rejects(() => many.submitQuoteRequest({}), (err) => err.status === 429 && err.message === "För många.");
  const down = createSitecms({
    apiKey: KEY,
    apiUrl: API,
    fetch: async () => {
      throw new TypeError("fetch failed");
    },
  });
  await assert.rejects(() => down.uploadQuoteAttachment(new Blob(["x"]), "a.pdf"), (err) => err.status === 0 && /kunde inte nå/.test(err.message));

  const fetch = mockFetch(() => json(201, {}));
  globalThis.window = {};
  globalThis.document = {};
  try {
    await assert.rejects(() => createSitecms({ apiKey: KEY, fetch }).submitQuoteRequest({}), /sitecms-js: submitQuoteRequest\(\) får bara anropas på serversidan/);
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
  assert.equal(fetch.calls.length, 0);
});

test("hjälpare: block/text/image/seo/editable", () => {
  assert.deepEqual(block(CONTENT, "home", "hero.title"), { value: "Hej <då>", html: "Hej &lt;då&gt;", alt: "" });
  assert.equal(block(CONTENT, "home", "intro").html, "<p><strong>fet</strong></p>");
  assert.equal(text(CONTENT, "home", "saknas", "reserv"), "reserv");
  assert.deepEqual(image(CONTENT, "home", "hero.image"), { src: "https://x/y.jpg", alt: "Ett hus" });
  assert.equal(image(CONTENT, "home", "hero.title").src, "Hej <då>");
  assert.equal(image(CONTENT, "annan", "x"), null);
  assert.equal(seo(CONTENT, "home").title, "T");
  assert.equal(seo(CONTENT, "annan"), null);
  assert.deepEqual(editable("home", "hero.title"), { "data-sitecms": "home:hero.title" });
  const cms = createSitecms({ apiKey: KEY, fetch: mockFetch() });
  assert.equal(cms.text, text);
});

test("förhandsgranskning per anrop: getContent({ previewToken }) ersätter klientens token; null/false → publicerat", async () => {
  const fetch = mockFetch((url, init) =>
    new Headers(init.headers).get("x-sitecms-preview") ? json(200, { ...CONTENT, preview: true }) : json(200, CONTENT),
  );
  let reads = 0;
  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch, previewToken: () => (reads++, "klientens") });

  const a = await cms.getContent({ previewToken: "anropets" });
  assert.equal(a.preview, true);
  assert.equal(fetch.calls[0].headers.get("x-sitecms-preview"), "anropets");
  assert.equal(reads, 0, "klientens källa läses inte när anropet har en token");

  for (const value of [null, false, "", "   "]) {
    const plain = await cms.getContent({ previewToken: value });
    assert.equal(plain.preview, undefined, String(value));
    assert.equal(fetch.calls.at(-1).headers.get("x-sitecms-preview"), null);
  }
  assert.equal(reads, 0);

  await cms.getContent();
  assert.equal(fetch.calls.at(-1).headers.get("x-sitecms-preview"), "klientens");
  assert.equal(reads, 1);

  // Klient utan previewToken: anropets token räcker. Locale följer med.
  const plainClient = createSitecms({ apiKey: KEY, apiUrl: API, fetch });
  await plainClient.getContent({ previewToken: " t2 ", locale: "en" });
  assert.equal(fetch.calls.at(-1).url, `${API}/api/v1/site/content?locale=en`);
  assert.equal(fetch.calls.at(-1).headers.get("x-sitecms-preview"), "t2");
  assert.equal(fetch.calls.at(-1).init.cache, "no-store");
});

test("läscache: av som standard; ttlSeconds sparar lyckade läsanrop, aldrig preview/health/fel; clearCache och TTL", async () => {
  clearCache();
  const fetch = mockFetch((url, init) => {
    if (new Headers(init.headers).get("x-sitecms-preview")) return json(200, { ...CONTENT, preview: true });
    if (url.endsWith("/posts/saknas")) return json(404, { error: "Hittades inte." });
    if (url.endsWith("/posts")) return json(200, { posts: [] });
    if (url.endsWith("/health")) return json(200, { ok: true });
    return json(200, CONTENT);
  });

  // Av som standard.
  const off = createSitecms({ apiKey: KEY, apiUrl: API, fetch });
  await off.getContent();
  await off.getContent();
  assert.equal(fetch.calls.length, 2);
  assert.equal(cacheSize(), 0);
  assert.equal(off.clearCache(), 0);

  const cms = createSitecms({ apiKey: KEY, apiUrl: API, fetch, cache: { ttlSeconds: 60 } });
  fetch.calls.length = 0;
  const first = await cms.getContent();
  const second = await cms.getContent();
  assert.equal(fetch.calls.length, 1, "andra anropet från cachen");
  assert.deepEqual(second, first);
  assert.notEqual(second, first, "varje anrop får ett eget objekt");
  second.pages.length = 0;
  assert.equal((await cms.getContent()).pages.length, 1, "en ändring i svaret påverkar inte cachen");

  // Olika sökvägar (locale) är olika poster; preview, health och 404 cachas aldrig.
  await cms.getContent({ locale: "en" });
  await cms.getContent({ previewToken: "t" });
  await cms.getContent({ previewToken: "t" });
  await cms.health();
  await cms.health();
  assert.equal(await cms.getPost("saknas"), null);
  assert.equal(await cms.getPost("saknas"), null);
  await cms.getPosts();
  await cms.getPosts();
  const urls = fetch.calls.map((c) => c.url.replace(API, ""));
  assert.deepEqual(urls, [
    "/api/v1/site/content",
    "/api/v1/site/content?locale=en",
    "/api/v1/site/content",
    "/api/v1/site/content",
    "/api/v1/site/health",
    "/api/v1/site/health",
    "/api/v1/site/posts/saknas",
    "/api/v1/site/posts/saknas",
    "/api/v1/site/posts",
  ]);
  assert.equal(cacheSize(), 3);

  // En annan nyckel delar inte poster; cms.clearCache tömmer bara den egna klientens.
  const other = createSitecms({ apiKey: "sk_annan", apiUrl: API, fetch, cache: { ttlSeconds: 60 } });
  await other.getContent();
  assert.equal(cacheSize(), 4);
  assert.equal(cms.clearCache(), 3);
  assert.equal(cacheSize(), 1);
  fetch.calls.length = 0;
  await cms.getContent();
  assert.equal(fetch.calls.length, 1, "hämtas igen efter clearCache");
  // clearCache() från paketet tömmer allt.
  assert.equal(clearCache(), 2);

  // TTL: utgången post hämtas om. maxEntries kastar den äldsta.
  const realNow = Date.now;
  try {
    let now = realNow();
    Date.now = () => now;
    const short = createSitecms({ apiKey: KEY, apiUrl: API, fetch, cache: { ttlSeconds: 1, maxEntries: 2 } });
    fetch.calls.length = 0;
    await short.getContent();
    await short.getContent();
    assert.equal(fetch.calls.length, 1);
    now += 1500;
    await short.getContent();
    assert.equal(fetch.calls.length, 2);
    await short.getContent({ locale: "en" });
    await short.getPosts();
    assert.equal(cacheSize(), 2);
  } finally {
    Date.now = realNow;
    clearCache();
  }

  // Ogiltiga inställningar = av.
  for (const cache of [false, { ttlSeconds: 0 }, { ttlSeconds: -5 }, { ttlSeconds: Number.NaN }]) {
    const c = createSitecms({ apiKey: KEY, apiUrl: API, fetch, cache });
    await c.getContent();
    assert.equal(cacheSize(), 0, JSON.stringify(cache));
  }
});
