/**
 * API-test för flera språk (docs/RELEASE-1.0.md Fas 3) mot en riktig Postgres.
 *
 * Kör de riktiga route-handlarna (båda varianterna: /api/v1/site/… och
 * /api/v1/sites/[slug]/…) mot en fixture-sajt och kontrollerar:
 *
 *  1. Järnregel 1: svaren UTAN ?locale är byte-identiska med svaren före
 *     Fas 3. "Före" är sparat i scripts/fixtures/i18n-api-golden.json, som
 *     skapades med koden före Fas 3 (`--write-golden`). Kontrollen görs både
 *     på en sajt med ett språk och efter att sajten fått ett andra språk med
 *     översättningar — översättningar får aldrig läcka in utan parametern.
 *  2. ?locale=<standardspråket>: samma svar + `locale`, `locales`, `defaultLocale`.
 *  3. ?locale=en: sammanslaget innehåll, fältvis fallback, `fallback` per block.
 *  4. Okänt/ogiltigt språk → 400 med svensk feltext.
 *
 * Kräver en LOKAL Postgres: DATABASE_URL=postgres://… DATABASE_DRIVER=pg, med
 * schemat på plats (drizzle-kit push + drizzle-manual/*.sql). Utan det hoppar
 * testet över (exit 0) — så `npm run test:*` fungerar utan databas. Kör aldrig
 * mot produktion: testet skapar och raderar sajten med slug `i18n-api-fixture`.
 *
 *   DATABASE_URL=postgres://postgres@127.0.0.1:5432/db DATABASE_DRIVER=pg npm run test:i18n-api
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const FIXTURE_SLUG = "i18n-api-fixture";
const GOLDEN_PATH = join(process.cwd(), "scripts/fixtures/i18n-api-golden.json");
const writeGolden = process.argv.includes("--write-golden");
/**
 * Samlings-API:t (integrationen, punkt C): svaren utan ?locale sparades med
 * koden FÖRE `?locale` på collections (`--write-collections-golden`).
 */
const COLLECTIONS_GOLDEN_PATH = join(process.cwd(), "scripts/fixtures/i18n-collections-golden.json");
const writeCollectionsGolden = process.argv.includes("--write-collections-golden");

if (!process.env.DATABASE_URL || process.env.DATABASE_DRIVER !== "pg") {
  console.log("i18n-api-test: HOPPAR ÖVER (kräver DATABASE_URL till en lokal Postgres och DATABASE_DRIVER=pg).");
  process.exit(0);
}

type Snap = { status: number; body: string };

async function main() {
  const { eq } = await import("drizzle-orm");
  const { db, sites, pages, blocks, posts, services, seoMeta, apiKeys, collections, entries } = await import("../lib/db");
  const { generateApiKey, apiKeyColumns } = await import("../lib/api-keys");
  const siteContent = await import("../app/api/v1/site/content/route");
  const slugContent = await import("../app/api/v1/sites/[slug]/content/route");
  const sitePosts = await import("../app/api/v1/site/posts/route");
  const slugPosts = await import("../app/api/v1/sites/[slug]/posts/route");
  const sitePost = await import("../app/api/v1/site/posts/[postSlug]/route");
  const slugPost = await import("../app/api/v1/sites/[slug]/posts/[postSlug]/route");
  const siteCollections = await import("../app/api/v1/site/collections/route");
  const slugCollections = await import("../app/api/v1/sites/[slug]/collections/route");
  const siteCollection = await import("../app/api/v1/site/collections/[key]/route");
  const slugCollection = await import("../app/api/v1/sites/[slug]/collections/[key]/route");
  const siteEntry = await import("../app/api/v1/site/collections/[key]/[slugOrId]/route");
  const slugEntry = await import("../app/api/v1/sites/[slug]/collections/[key]/[slugOrId]/route");

  // --- Fixture -------------------------------------------------------------
  await db.delete(sites).where(eq(sites.slug, FIXTURE_SLUG));
  const [site] = await db
    .insert(sites)
    .values({ name: "I18n API-fixture", slug: FIXTURE_SLUG, domain: "i18n.example.se" })
    .returning({ id: sites.id });
  const apiKey = generateApiKey();
  await db.insert(apiKeys).values({ siteId: site.id, ...apiKeyColumns(apiKey), name: "test" });

  const [home, about] = await db
    .insert(pages)
    .values([
      { siteId: site.id, slug: "home", title: "Startsida", description: "Det besökaren ser först.", sortOrder: 0 },
      { siteId: site.id, slug: "om-oss", title: "Om oss", sortOrder: 1 },
    ])
    .returning({ id: pages.id });

  await db.insert(blocks).values([
    { siteId: site.id, pageId: home.id, key: "hero.title", type: "text", value: "Välkommen", label: "Rubrik", sortOrder: 0 },
    { siteId: site.id, pageId: home.id, key: "hero.body", type: "richtext", value: "Vi bygger **hus**.", sortOrder: 1 },
    { siteId: site.id, pageId: home.id, key: "hero.image", type: "image", value: "https://bilder.example.se/hus.jpg", alt: "Ett rött hus", sortOrder: 2 },
    { siteId: site.id, pageId: home.id, key: "hero.cta", type: "text", value: "Kontakta oss", sortOrder: 3 },
    { siteId: site.id, pageId: about.id, key: "about.title", type: "text", value: "Om företaget", help: "Kort", sortOrder: 0 },
  ]);

  const insertedServices = await db
    .insert(services)
    .values([
      { siteId: site.id, title: "Takbyte", description: "Vi byter tak.", price: "Från 50 000 kr", sortOrder: 0 },
      { siteId: site.id, title: "Fönster", description: null, price: null, sortOrder: 1 },
      { siteId: site.id, title: "Dold tjänst", sortOrder: 2, visible: false },
    ])
    .returning({ id: services.id, title: services.title });

  await db.insert(seoMeta).values([
    { siteId: site.id, pageSlug: "home", title: "Byggfirman", description: "Vi bygger hus i Luleå.", ogImage: "https://bilder.example.se/og.jpg" },
  ]);

  const [post] = await db
    .insert(posts)
    .values([
      {
        siteId: site.id,
        slug: "nytt-tak",
        title: "Nytt tak på Hertsön",
        excerpt: "Ett snabbt jobb.",
        body: "## Rubrik\n\nText med *kursiv*.",
        coverImage: "https://bilder.example.se/tak.jpg",
        coverImageAlt: "Taket",
        published: true,
        publishedAt: new Date("2026-11-01T10:00:00Z"),
      },
      { siteId: site.id, slug: "utkast", title: "Utkast", published: false },
    ])
    .returning({ id: posts.id });

  // Samling med fasta id:n och tider så att svaren går att jämföra byte för byte.
  const [teamCollection] = await db
    .insert(collections)
    .values({
      siteId: site.id,
      key: "team",
      label: "Team",
      singular: "Medarbetare",
      titleField: "namn",
      hasSlug: true,
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", help: null, required: true },
        { key: "bio", type: "richtext", label: "Om mig", help: null, required: false },
        { key: "roll", type: "select", label: "Roll", help: null, required: false, options: [{ value: "snickare", label: "Snickare" }, { value: "el", label: "Elektriker" }] },
        { key: "bild", type: "image", label: "Porträtt", help: null, required: false },
        { key: "timpris", type: "number", label: "Timpris", help: null, required: false },
        { key: "aktiv", type: "boolean", label: "Aktiv", help: null, required: false },
      ],
    })
    .returning({ id: collections.id });
  const fixed = new Date("2026-11-02T08:00:00Z");
  const ANNA = "6f3c1a52-1111-4c8e-9a00-000000000001";
  const BO = "6f3c1a52-1111-4c8e-9a00-000000000002";
  await db.insert(entries).values([
    {
      id: ANNA,
      siteId: site.id,
      collectionId: teamCollection.id,
      slug: "anna",
      data: { namn: "Anna", bio: "Bygger **tak**.", roll: "snickare", bild: { value: "https://bilder.example.se/anna.jpg", alt: "Anna på taket" }, timpris: 650, aktiv: true },
      sortOrder: 0,
      published: true,
      publishedAt: fixed,
      createdAt: fixed,
      updatedAt: fixed,
    },
    {
      id: BO,
      siteId: site.id,
      collectionId: teamCollection.id,
      slug: "bo",
      data: { namn: "Bo", roll: "el" },
      sortOrder: 1,
      published: true,
      publishedAt: fixed,
      createdAt: fixed,
      updatedAt: fixed,
    },
  ]);

  // --- Hjälpare ------------------------------------------------------------
  const headers = { "x-api-key": apiKey };
  const req = (path: string) => new Request(`http://localhost${path}`, { headers });
  const slugParams = { params: Promise.resolve({ slug: FIXTURE_SLUG }) };
  const postParams = (postSlug: string) => ({ params: Promise.resolve({ slug: FIXTURE_SLUG, postSlug }) });

  async function snap(res: Response): Promise<Snap> {
    return { status: res.status, body: await res.text() };
  }

  /** Alla läsvägar, med samma query (t.ex. "" eller "?locale=en"). */
  async function all(query: string): Promise<Record<string, Snap>> {
    return {
      "site/content": await snap(await siteContent.GET(req(`/api/v1/site/content${query}`))),
      "sites/[slug]/content": await snap(await slugContent.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/content${query}`), slugParams)),
      "site/posts": await snap(await sitePosts.GET(req(`/api/v1/site/posts${query}`))),
      "sites/[slug]/posts": await snap(await slugPosts.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/posts${query}`), slugParams)),
      "site/posts/nytt-tak": await snap(
        await sitePost.GET(req(`/api/v1/site/posts/nytt-tak${query}`), { params: Promise.resolve({ postSlug: "nytt-tak" }) }),
      ),
      "sites/[slug]/posts/nytt-tak": await snap(
        await slugPost.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/posts/nytt-tak${query}`), postParams("nytt-tak")),
      ),
      "site/posts/utkast": await snap(
        await sitePost.GET(req(`/api/v1/site/posts/utkast${query}`), { params: Promise.resolve({ postSlug: "utkast" }) }),
      ),
    };
  }

  const entryParams = (key: string, slugOrId: string) => ({ params: Promise.resolve({ key, slugOrId }) });
  const slugEntryParams = (key: string, slugOrId: string) => ({ params: Promise.resolve({ slug: FIXTURE_SLUG, key, slugOrId }) });
  /** Samlings-API:t, båda varianterna, med samma query. */
  async function collectionsAll(query: string): Promise<Record<string, Snap>> {
    const amp = query ? `&${query.slice(1)}` : "";
    return {
      "site/collections": await snap(await siteCollections.GET(req(`/api/v1/site/collections${query}`))),
      "sites/[slug]/collections": await snap(await slugCollections.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/collections${query}`), slugParams)),
      "site/collections/team": await snap(
        await siteCollection.GET(req(`/api/v1/site/collections/team${query}`), { params: Promise.resolve({ key: "team" }) }),
      ),
      "sites/[slug]/collections/team?limit=1": await snap(
        await slugCollection.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/collections/team?limit=1${amp}`), {
          params: Promise.resolve({ slug: FIXTURE_SLUG, key: "team" }),
        }),
      ),
      "site/collections/team/anna": await snap(await siteEntry.GET(req(`/api/v1/site/collections/team/anna${query}`), entryParams("team", "anna"))),
      "sites/[slug]/collections/team/<id>": await snap(
        await slugEntry.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/collections/team/${ANNA}${query}`), slugEntryParams("team", ANNA)),
      ),
      "site/collections/saknas": await snap(
        await siteCollection.GET(req(`/api/v1/site/collections/saknas${query}`), { params: Promise.resolve({ key: "saknas" }) }),
      ),
    };
  }

  const before = await all("");
  const collectionsBefore = await collectionsAll("");

  if (writeCollectionsGolden) {
    writeFileSync(COLLECTIONS_GOLDEN_PATH, JSON.stringify(collectionsBefore, null, 2) + "\n");
    await db.delete(sites).where(eq(sites.slug, FIXTURE_SLUG));
    console.log(`i18n-api-test: skrev ${COLLECTIONS_GOLDEN_PATH}`);
    return;
  }

  if (writeGolden) {
    mkdirSync(join(process.cwd(), "scripts/fixtures"), { recursive: true });
    writeFileSync(GOLDEN_PATH, JSON.stringify(before, null, 2) + "\n");
    await db.delete(sites).where(eq(sites.slug, FIXTURE_SLUG));
    console.log(`i18n-api-test: skrev ${GOLDEN_PATH}`);
    return;
  }

  try {
    const golden = JSON.parse(readFileSync(GOLDEN_PATH, "utf8")) as Record<string, Snap>;

    // 1a. Ett språk, utan parameter: byte-identiskt med före Fas 3.
    assert.deepEqual(before, golden, "svaret utan ?locale skiljer sig från före Fas 3 (ett språk)");
    const collectionsGolden = JSON.parse(readFileSync(COLLECTIONS_GOLDEN_PATH, "utf8")) as Record<string, Snap>;
    assert.deepEqual(collectionsBefore, collectionsGolden, "samlings-API:t utan ?locale skiljer sig från före ?locale (ett språk)");

    // Lägg till engelska + översättningar.
    const { upsertTranslation } = await import("../lib/i18n/store");
    await db.update(sites).set({ locales: ["sv", "en"], defaultLocale: "sv" }).where(eq(sites.id, site.id));
    await upsertTranslation(site.id, "page", home.id, "en", {
      blocks: {
        "hero.title": { value: "Welcome" },
        "hero.body": { value: "We build **houses**." },
        "hero.image": { alt: "A red house" },
        "hero.cta": { value: "   " }, // tomt = inte översatt → fallback
      },
    });
    await upsertTranslation(site.id, "services", site.id, "en", {
      items: [{ id: insertedServices[0].id, title: "Roof replacement", description: null, price: "From SEK 50,000" }],
    });
    await upsertTranslation(site.id, "seo", "home", "en", { title: "The builders", description: null });
    await upsertTranslation(site.id, "post", post.id, "en", {
      title: "New roof in Hertsön",
      body: "## Heading\n\nText in *italics*.",
    });

    await upsertTranslation(site.id, "entry", ANNA, "en", { data: { namn: "Anna (EN)", bio: "Builds **roofs**." } });
    await upsertTranslation(site.id, "entry", BO, "en", { data: { namn: "  " } });

    // 1b. Två språk + översättningar, utan parameter: fortfarande identiskt.
    assert.deepEqual(await all(""), golden, "översättningar läcker in i svaret utan ?locale");
    assert.deepEqual(await collectionsAll(""), collectionsGolden, "översättningar läcker in i samlings-API:t utan ?locale");
    assert.deepEqual(await collectionsAll("?locale="), collectionsGolden, "?locale= (tom) på samlings-API:t");
    // Tom parameter räknas som ingen parameter.
    assert.deepEqual(await all("?locale="), golden, "?locale= (tom) ska ge samma svar som utan parameter");

    // 2. ?locale=sv (standardspråket): som utan + tre fält, i slutet.
    const sv = await all("?locale=sv");
    for (const [name, snapOld] of Object.entries(golden)) {
      const now = sv[name];
      assert.equal(now.status, snapOld.status, name);
      if (snapOld.status !== 200) {
        assert.equal(now.body, snapOld.body, name);
        continue;
      }
      const expected = { ...JSON.parse(snapOld.body), locale: "sv", locales: ["sv", "en"], defaultLocale: "sv" };
      assert.equal(now.body, JSON.stringify(expected), `${name} med ?locale=sv`);
    }

    // 3. ?locale=en — och skiftlägesokänsligt (EN → en).
    const en = await all("?locale=EN");
    const content = JSON.parse(en["site/content"].body);
    assert.deepEqual(JSON.parse(en["sites/[slug]/content"].body), content, "båda route-varianterna ska ge samma svar");
    assert.equal(content.locale, "en");
    assert.deepEqual(content.locales, ["sv", "en"]);
    assert.equal(content.defaultLocale, "sv");
    const homeBlocks = content.pages[0].blocks as Array<Record<string, unknown>>;
    const byKey = (key: string) => homeBlocks.find((b) => b.key === key)!;
    assert.equal(byKey("hero.title").value, "Welcome");
    assert.equal(byKey("hero.title").fallback, false);
    assert.equal(byKey("hero.body").html, "<p>We build <strong>houses</strong>.</p>");
    assert.equal(byKey("hero.image").value, "https://bilder.example.se/hus.jpg", "bild-URL delas mellan språk");
    assert.equal(byKey("hero.image").alt, "A red house");
    assert.equal(byKey("hero.image").fallback, false);
    assert.equal(byKey("hero.cta").value, "Kontakta oss");
    assert.equal(byKey("hero.cta").fallback, true);
    assert.equal(content.pages[1].blocks[0].fallback, true, "sida utan översättning faller tillbaka");
    assert.equal(content.pages[0].title, "Startsida", "sidtitlar (struktur) översätts inte");
    assert.deepEqual(content.services, [
      { title: "Roof replacement", description: "Vi byter tak.", price: "From SEK 50,000", fallback: true, fallbackFields: ["description"] },
      { title: "Fönster", description: null, price: null, fallback: true, fallbackFields: ["title"] },
    ]);
    assert.deepEqual(content.seo, [
      {
        pageSlug: "home",
        title: "The builders",
        description: "Vi bygger hus i Luleå.",
        ogImage: "https://bilder.example.se/og.jpg",
        fallback: true,
        fallbackFields: ["description"],
      },
    ]);

    const list = JSON.parse(en["site/posts"].body);
    assert.equal(list.posts.length, 1);
    assert.equal(list.posts[0].title, "New roof in Hertsön");
    assert.equal(list.posts[0].excerpt, "Ett snabbt jobb.");
    assert.equal(list.posts[0].slug, "nytt-tak", "slug delas");
    assert.deepEqual(list.posts[0].fallbackFields, ["excerpt", "coverImageAlt"]);
    assert.equal(list.locale, "en");

    const single = JSON.parse(en["sites/[slug]/posts/nytt-tak"].body);
    assert.equal(single.post.title, "New roof in Hertsön");
    assert.equal(single.post.body, "## Heading\n\nText in *italics*.");
    assert.equal(single.post.bodyHtml, "<h2>Heading</h2><p>Text in <em>italics</em>.</p>");
    assert.equal(single.post.fallback, true);
    assert.deepEqual(single.post.fallbackFields, ["excerpt", "coverImageAlt"]);
    assert.equal(single.locale, "en");
    assert.equal(en["site/posts/utkast"].status, 404, "opublicerade inlägg syns inte heller på andra språk");

    // 2b + 3b. Samlings-API:t: ?locale=sv = som utan + tre fält; ?locale=en översatt med fallback.
    const colSv = await collectionsAll("?locale=sv");
    for (const [name, snapOld] of Object.entries(collectionsGolden)) {
      const now = colSv[name];
      assert.equal(now.status, snapOld.status, name);
      if (snapOld.status !== 200) {
        assert.equal(now.body, snapOld.body, name);
        continue;
      }
      const expected = { ...JSON.parse(snapOld.body), locale: "sv", locales: ["sv", "en"], defaultLocale: "sv" };
      assert.equal(now.body, JSON.stringify(expected), `${name} med ?locale=sv`);
    }
    const colEn = await collectionsAll("?locale=en");
    const listEn = JSON.parse(colEn["site/collections/team"].body);
    assert.equal(listEn.locale, "en");
    assert.deepEqual(listEn.locales, ["sv", "en"]);
    assert.equal(listEn.collection.fields.find((f: { key: string }) => f.key === "roll").options[0].label, "Snickare", "select-etiketter översätts inte i 1.0");
    const annaEn = listEn.entries[0];
    assert.equal(annaEn.title, "Anna (EN)", "titeln följer titelfältet");
    assert.equal(annaEn.data.namn, "Anna (EN)");
    assert.deepEqual(annaEn.data.bio, { value: "Builds **roofs**.", html: "<p>Builds <strong>roofs</strong>.</p>" });
    assert.equal(annaEn.data.roll, "snickare", "select-värdet delas");
    assert.deepEqual(annaEn.data.bild, { value: "https://bilder.example.se/anna.jpg", alt: "Anna på taket" }, "bilden delas");
    assert.equal(annaEn.data.timpris, 650);
    assert.equal(annaEn.slug, "anna", "slug delas");
    assert.equal(annaEn.fallback, false);
    assert.deepEqual(annaEn.fallbackFields, []);
    const boEn = listEn.entries[1];
    assert.equal(boEn.data.namn, "Bo", "blank översättning → standardspråket");
    assert.equal(boEn.fallback, true);
    assert.deepEqual(boEn.fallbackFields, ["namn"], "bara fält där standardspråket har ett värde räknas");
    const singleEn = JSON.parse(colEn["sites/[slug]/collections/team/<id>"].body);
    assert.deepEqual(singleEn.entry, annaEn, "en post via id ger samma post som i listan");
    assert.equal(singleEn.locale, "en");
    assert.deepEqual(JSON.parse(colEn["site/collections/team/anna"].body), JSON.parse(colEn["sites/[slug]/collections/team/<id>"].body), "båda varianterna");
    const pagedEn = JSON.parse(colEn["sites/[slug]/collections/team?limit=1"].body);
    assert.equal(pagedEn.entries.length, 1);
    assert.equal(pagedEn.limit, 1);
    assert.equal(colEn["site/collections/saknas"].status, 404);
    assert.equal(JSON.parse(colEn["site/collections"].body).locale, "en");

    // 4. Okänt och ogiltigt språk → 400.
    for (const bad of ["de", "x"]) {
      for (const [name, snapBad] of Object.entries(await collectionsAll(`?locale=${bad}`))) {
        assert.equal(snapBad.status, 400, `${name} ?locale=${bad}`);
        assert.equal(JSON.parse(snapBad.body).code, "locale_unknown");
      }
    }
    for (const bad of ["de", "x", "en_US!!", "a".repeat(40)]) {
      const res = await siteContent.GET(req(`/api/v1/site/content?locale=${encodeURIComponent(bad)}`));
      assert.equal(res.status, 400, bad);
      const body = await res.json();
      assert.equal(body.code, "locale_unknown");
      assert.match(body.error, /språk/i);
      const resPosts = await slugPost.GET(req(`/api/v1/sites/${FIXTURE_SLUG}/posts/nytt-tak?locale=${encodeURIComponent(bad)}`), postParams("nytt-tak"));
      assert.equal(resPosts.status, 400, `posts/[slug] ${bad}`);
    }

    // Tenant-isolering: en annan sajts översättning med samma entity_id syns inte.
    const [other] = await db
      .insert(sites)
      .values({ name: "Annan", slug: `${FIXTURE_SLUG}-annan`, locales: ["sv", "en"] })
      .returning({ id: sites.id });
    try {
      await upsertTranslation(other.id, "seo", "home", "en", { title: "LÄCKA", description: "LÄCKA" });
      const again = JSON.parse((await all("?locale=en"))["site/content"].body);
      assert.equal(again.seo[0].title, "The builders");
    } finally {
      await db.delete(sites).where(eq(sites.id, other.id));
    }

    console.log("i18n-api-test: OK");
  } finally {
    await db.delete(sites).where(eq(sites.slug, FIXTURE_SLUG));
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
