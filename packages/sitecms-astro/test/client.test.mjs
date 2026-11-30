// Omslagen kring createSitecms: env, locale, förhandsgranskningens token ur requesten, minnescache.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import {
  SitecmsError,
  block,
  cacheSize,
  clearCache,
  createSitecms,
  defineConfig,
  editable,
  getCollections,
  getContent,
  getEntries,
  getEntriesPage,
  getEntry,
  getPost,
  getPosts,
  health,
  image,
  isPreview,
  previewTokenFrom,
  resetDefaultClient,
  seo,
  submitQuoteRequest,
  text,
  uploadQuoteAttachment,
} from "../dist/index.js";
import { runWithRequest } from "../dist/context.js";

const KEY = "sk_test_astro";
const TOKEN = "pv_abc123";

const CONTENT = {
  site: { name: "Kund", domain: null },
  pages: [
    {
      slug: "home",
      title: "Start",
      blocks: [
        { key: "hero.title", type: "text", value: "Hej", alt: null, html: null },
        { key: "hero.image", type: "image", value: "/a.jpg", alt: "Alt", html: null },
      ],
    },
  ],
  services: [],
  seo: [{ pageSlug: "home", title: "SEO", description: null, ogImage: null }],
};

const TEAM = {
  key: "team",
  label: "Team",
  singular: "Medarbetare",
  description: null,
  titleField: "namn",
  slug: true,
  sortable: true,
  fields: [{ key: "namn", type: "text", label: "Namn", help: null, required: true }],
};
const ANNA = { id: "1", slug: "anna", title: "Anna", sortOrder: 0, publishedAt: "2026-11-30T10:00:00.000Z", data: { namn: "Anna" } };

/** fetch som loggar och svarar efter route. */
function mockFetch(handler = () => undefined) {
  const calls = [];
  const fn = async (input, init = {}) => {
    const url = String(input);
    const headers = Object.fromEntries(Object.entries(init.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    calls.push({ url, method: init.method ?? "GET", headers, init });
    const custom = handler(url, init);
    if (custom) return custom;
    const path = new URL(url).pathname.replace("/api/v1/site", "");
    if (path === "/content") return Response.json({ ...CONTENT, ...(headers["x-sitecms-preview"] ? { preview: true } : {}) });
    if (path === "/posts") return Response.json({ posts: [{ slug: "a", title: "A" }] });
    if (path === "/posts/saknas") return Response.json({ error: "Finns inte" }, { status: 404 });
    if (path === "/posts/a") return Response.json({ post: { slug: "a", title: "A", bodyHtml: "<p>x</p>" } });
    if (path === "/health") return Response.json({ ok: true, site: { name: "Kund", slug: "kund" }, pages: 1, lastSchemaSyncAt: null });
    // Samlingarna i serverns exakta form (Fas 2, lib/collections/serialize.ts).
    if (path === "/collections") return Response.json({ collections: [{ ...TEAM, entryCount: 1 }] });
    if (path === "/collections/team") return Response.json({ collection: TEAM, entries: [ANNA], total: 1, limit: 5, offset: 10 });
    if (path === "/collections/team/anna") return Response.json({ collection: TEAM, entry: ANNA });
    if (path === "/collections/team/saknas") return Response.json({ error: "Nej" }, { status: 404 });
    if (path === "/quote-requests") return Response.json({ id: "q1", emailStatus: "sent" });
    if (path === "/quote-requests/attachments") return Response.json({ url: "https://x/f.pdf", name: "f.pdf", contentType: "application/pdf", size: 3 });
    return Response.json({ error: "Hittades inte" }, { status: 404 });
  };
  return { fn, calls };
}

const cookieRequest = (token = TOKEN) => new Request("https://kund.se/", { headers: { cookie: `sitecms_preview=${token}; sitecms_preview_origin=https%3A%2F%2Fsitecms.se` } });

beforeEach(() => {
  for (const name of ["CMS_API_KEY", "CMS_API_URL", "CMS_SITE", "SITECMS_CACHE_SECONDS"]) delete process.env[name];
  resetDefaultClient();
});

test("createSitecms: kräver nyckel, felmeddelandet nämner sitecms-astro", () => {
  assert.throws(() => createSitecms(), /sitecms-astro: apiKey saknas/);
});

test("createSitecms: läser CMS_API_KEY och CMS_API_URL ur miljön och skickar x-api-key", async () => {
  process.env.CMS_API_KEY = KEY;
  process.env.CMS_API_URL = "https://cms.example.test/";
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ fetch: fn });
  const content = await cms.getContent();
  assert.equal(content.site.name, "Kund");
  assert.equal(calls[0].url, "https://cms.example.test/api/v1/site/content");
  assert.equal(calls[0].headers["x-api-key"], KEY);
  assert.equal(cms.base, "https://cms.example.test/api/v1/site");
});

test("locale: per klient och per anrop, bara när det är satt", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn, locale: "en" });
  await cms.getContent();
  await cms.getContent({ locale: "de" });
  await cms.getPosts({ locale: "sv" });
  await createSitecms({ apiKey: KEY, fetch: fn }).getContent();
  assert.match(calls[0].url, /\/content\?locale=en$/);
  assert.match(calls[1].url, /\/content\?locale=de$/);
  assert.match(calls[2].url, /\/posts\?locale=sv$/);
  assert.doesNotMatch(calls[3].url, /locale/);
});

test("standardfunktionerna: getContent, getPosts, getPost, health, samlingar", async () => {
  process.env.CMS_API_KEY = KEY;
  const { fn, calls } = mockFetch();
  const original = globalThis.fetch;
  globalThis.fetch = fn;
  try {
    assert.equal((await getContent()).pages[0].slug, "home");
    assert.equal((await getPosts())[0].slug, "a");
    assert.equal((await getPost("a"))?.bodyHtml, "<p>x</p>");
    assert.equal(await getPost("saknas"), null);
    assert.equal((await health()).site.slug, "kund");
    const [team] = await getCollections();
    assert.deepEqual([team.key, team.entryCount, team.titleField], ["team", 1, "namn"]);
    const page = await getEntriesPage("team", { limit: 5, offset: 10 });
    assert.deepEqual([page.collection.key, page.total, page.limit, page.offset, page.entries[0].title], ["team", 1, 5, 10, "Anna"]);
    assert.equal((await getEntries("team", { limit: 5, offset: 10 }))[0].slug, "anna");
    assert.match(calls.at(-1).url, /\/collections\/team\?limit=5&offset=10$/);
    assert.equal((await getEntry("team", "anna"))?.slug, "anna");
    assert.equal(await getEntry("team", "saknas"), null);
  } finally {
    globalThis.fetch = original;
  }
  assert.ok(calls.every((c) => c.url.startsWith("https://sitecms.se/api/v1/site/")), "default-URL när CMS_API_URL saknas");
});

test("getPost: andra fel än 404 kastar SitecmsError", async () => {
  const { fn } = mockFetch(() => Response.json({ error: "Ogiltig API-nyckel." }, { status: 401 }));
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  await assert.rejects(() => cms.getPost("a"), (err) => err instanceof SitecmsError && err.status === 401 && /Ogiltig API-nyckel/.test(err.message));
});

test("helpers: text/image/block/seo/editable/defineConfig återexporteras", () => {
  assert.equal(text(CONTENT, "home", "hero.title"), "Hej");
  assert.equal(text(CONTENT, "home", "saknas", "reserv"), "reserv");
  assert.deepEqual(image(CONTENT, "home", "hero.image"), { src: "/a.jpg", alt: "Alt" });
  assert.equal(block(CONTENT, "home", "hero.title").html, "Hej");
  assert.equal(seo(CONTENT, "home")?.title, "SEO");
  assert.deepEqual(editable("home", "hero.title"), { "data-sitecms": "home:hero.title" });
  assert.deepEqual(defineConfig({ pages: [] }), { pages: [] });
});

test("förhandsgranskning: token ur request (Request, Headers, sträng, Astro-lik) skickas som x-sitecms-preview", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn });

  const viaRequest = await cms.getContent({ request: cookieRequest() });
  assert.equal(viaRequest.preview, true);
  assert.equal(calls.at(-1).headers["x-sitecms-preview"], TOKEN);
  assert.equal(calls.at(-1).headers["x-api-key"], KEY);
  assert.equal(calls.at(-1).init.cache, "no-store", "förhandsgranskning cachas aldrig");

  await cms.getContent({ request: { request: cookieRequest("pv_astro") } });
  assert.equal(calls.at(-1).headers["x-sitecms-preview"], "pv_astro");

  await cms.getContent({ request: new Headers({ cookie: "sitecms_preview=pv_headers" }) });
  assert.equal(calls.at(-1).headers["x-sitecms-preview"], "pv_headers");

  await cms.getContent({ request: "a=1; sitecms_preview=pv_string" });
  assert.equal(calls.at(-1).headers["x-sitecms-preview"], "pv_string");
});

test("förhandsgranskning: utan cookie, null/undefined och förrenderade sidor används sparat innehåll", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  for (const request of [new Request("https://kund.se/"), null, undefined, { request: cookieRequest(), isPrerendered: true }]) {
    const content = await cms.getContent({ request });
    assert.equal(content.preview, undefined);
  }
  assert.ok(calls.every((c) => !("x-sitecms-preview" in c.headers)));
  assert.equal(previewTokenFrom({ request: cookieRequest(), isPrerendered: true }), null);
});

test("förhandsgranskning: Astro-objekt vars request kastar ger sparat innehåll i stället för fel", async () => {
  const { fn } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  const astro = {
    get request() {
      throw new Error("ingen request på förrenderad sida");
    },
  };
  assert.equal((await cms.getContent({ request: astro })).preview, undefined);
});

test("förhandsgranskning: token ur middlewarens kontext när request utelämnas; explicit request vinner", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  await runWithRequest({ request: cookieRequest(), token: TOKEN }, async () => {
    assert.equal(isPreview(), true);
    await cms.getContent();
    assert.equal(calls.at(-1).headers["x-sitecms-preview"], TOKEN);
    // Explicit request utan cookie: ingen token, trots kontexten.
    assert.equal(isPreview(new Request("https://kund.se/")), false);
    await cms.getContent({ request: new Request("https://kund.se/") });
    assert.equal("x-sitecms-preview" in calls.at(-1).headers, false);
  });
  assert.equal(isPreview(), false);
  await cms.getContent();
  assert.equal("x-sitecms-preview" in calls.at(-1).headers, false);
});

test("förhandsgranskning: samtidiga förfrågningar blandas inte ihop", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  const run = (token) =>
    runWithRequest({ request: cookieRequest(token), token }, async () => {
      await new Promise((r) => setTimeout(r, Math.random() * 10));
      await cms.getContent();
    });
  await Promise.all(["pv_1", "pv_2", "pv_3", "pv_4"].map(run));
  assert.deepEqual(calls.map((c) => c.headers["x-sitecms-preview"]).sort(), ["pv_1", "pv_2", "pv_3", "pv_4"]);
});

test("previewToken: false stänger av, en funktion ersätter", async () => {
  const { fn, calls } = mockFetch();
  const off = createSitecms({ apiKey: KEY, fetch: fn, previewToken: false });
  await off.getContent({ request: cookieRequest() });
  assert.equal("x-sitecms-preview" in calls.at(-1).headers, false);
  const custom = createSitecms({ apiKey: KEY, fetch: fn, previewToken: () => "pv_custom" });
  await custom.getContent();
  assert.equal(calls.at(-1).headers["x-sitecms-preview"], "pv_custom");
});

test("minnescache: av som standard, på med cacheSeconds, tömmas av clearCache, preview och 404 cachas inte", async () => {
  const { fn, calls } = mockFetch();
  const plain = createSitecms({ apiKey: KEY, fetch: fn });
  await plain.getContent();
  await plain.getContent();
  assert.equal(calls.length, 2, "ingen cache utan cacheSeconds");
  assert.equal(cacheSize(), 0);

  calls.length = 0;
  const cached = createSitecms({ apiKey: KEY, fetch: fn, cacheSeconds: 60 });
  const a = await cached.getContent();
  const b = await cached.getContent();
  await cached.getPosts();
  await cached.getPosts();
  assert.equal(calls.length, 2, "ett anrop per url");
  assert.deepEqual(a, b);
  assert.equal(cacheSize(), 2);

  await cached.getContent({ request: cookieRequest() });
  await cached.getContent({ request: cookieRequest() });
  assert.equal(calls.length, 4, "förhandsgranskning går alltid till sitecms");
  assert.equal(cacheSize(), 2);

  assert.equal(await cached.getPost("saknas"), null);
  assert.equal(await cached.getPost("saknas"), null);
  assert.equal(calls.filter((c) => c.url.endsWith("/posts/saknas")).length, 2, "404 cachas inte");

  assert.equal(clearCache(), 2);
  await cached.getContent();
  assert.equal(calls.filter((c) => c.url.endsWith("/content") && !c.headers["x-sitecms-preview"]).length, 2, "hämtas på nytt efter clearCache");
});

test("minnescache: SITECMS_CACHE_SECONDS i miljön, utgången post hämtas om, olika nycklar delar inte cache", async () => {
  process.env.SITECMS_CACHE_SECONDS = "1";
  const { fn, calls } = mockFetch();
  const one = createSitecms({ apiKey: "nyckel-1", fetch: fn });
  const two = createSitecms({ apiKey: "nyckel-2", fetch: fn });
  await one.getContent();
  await one.getContent();
  await two.getContent();
  assert.equal(calls.length, 2, "nyckel 2 fick inte nyckel 1:s svar");
  const realNow = Date.now;
  Date.now = () => realNow() + 1500;
  try {
    await one.getContent();
  } finally {
    Date.now = realNow;
  }
  assert.equal(calls.length, 3, "efter TTL hämtas innehållet om");
  clearCache();
});

test("offertförfrågan och bilaga via standardfunktionerna", async () => {
  process.env.CMS_API_KEY = KEY;
  const { fn, calls } = mockFetch();
  const original = globalThis.fetch;
  globalThis.fetch = fn;
  try {
    const res = await submitQuoteRequest({ name: "Anna", phone: "070-1234567", email: "a@b.se", jobType: "Dränering", description: "Beskrivning på minst tio tecken", consent: true });
    assert.deepEqual(res, { id: "q1", emailStatus: "sent" });
    assert.equal(calls.at(-1).method, "POST");
    assert.equal(calls.at(-1).headers["x-api-key"], KEY);
    const att = await uploadQuoteAttachment(new Blob(["abc"], { type: "application/pdf" }), "f.pdf");
    assert.equal(att.name, "f.pdf");
    assert.match(calls.at(-1).url, /\/quote-requests\/attachments$/);
  } finally {
    globalThis.fetch = original;
  }
});

test("offertförfrågan: fältfel (400) blir SitecmsError med fields", async () => {
  const { fn } = mockFetch(() => Response.json({ error: "Ogiltigt", fields: { phone: "Ange ett svenskt telefonnummer" } }, { status: 400 }));
  const cms = createSitecms({ apiKey: KEY, fetch: fn });
  await assert.rejects(
    () => cms.submitQuoteRequest({ name: "A", phone: "1", email: "x", jobType: "y", description: "z", consent: true }),
    (err) => err instanceof SitecmsError && err.status === 400 && err.fields.phone === "Ange ett svenskt telefonnummer",
  );
});

test("förhandsgranskning per anrop går genom kärnans previewToken — en klient, ingen ny per request", async () => {
  const { fn, calls } = mockFetch();
  const cms = createSitecms({ apiKey: KEY, fetch: fn, cacheSeconds: 60 });
  // Samtidiga anrop med olika requests på samma klient.
  const results = await Promise.all(
    ["pv_a", "pv_b", null, "pv_c"].map((token) => cms.getContent({ request: token ? cookieRequest(token) : new Request("https://kund.se/") })),
  );
  const sent = calls.map((c) => c.headers["x-sitecms-preview"] ?? null).sort();
  assert.deepEqual(sent, [null, "pv_a", "pv_b", "pv_c"]);
  assert.equal(results.filter((r) => r.preview).length, 3);
  // Det publicerade svaret hamnade i cachen; förhandsgranskningarna gjorde det inte.
  assert.equal(cacheSize(), 1);
  await cms.getContent({ request: new Request("https://kund.se/") });
  assert.equal(calls.length, 4, "publicerat innehåll ur cachen");
  clearCache();
});
