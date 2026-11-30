/**
 * Enhetstester för lib/i18n (flera språk, docs/RELEASE-1.0.md Fas 3).
 * Rena regler — ingen databas. Kör: npm run test:i18n
 */
import assert from "node:assert/strict";
import {
  MAX_LOCALES,
  addLocale,
  changeDefaultLocale,
  entryFields,
  hasMultipleLocales,
  isTranslatableEntityType,
  isTranslated,
  localeDisplayName,
  localeLabel,
  mergeBlock,
  mergeFields,
  mergePost,
  mergeSeo,
  mergeService,
  normalizeLocale,
  pageFields,
  postFields,
  progressText,
  removeLocale,
  resolveRequestedLocale,
  sanitizeTranslationData,
  seoFields,
  servicesFields,
  siteLocaleSettings,
  sumProgress,
  translationFromForm,
  translationProgress,
  validateLocaleSettings,
  TranslationDataError,
  DEFAULT_LOCALE_KEY,
  fromStoredLocale,
  isDefaultLocale,
  isTranslationLocale,
  toStoredLocale,
  translationLocales,
} from "../lib/i18n";

// --- normalizeLocale ---------------------------------------------------------
assert.equal(normalizeLocale("sv"), "sv");
assert.equal(normalizeLocale(" EN "), "en");
assert.equal(normalizeLocale("en-gb"), "en-GB");
assert.equal(normalizeLocale("en_us"), "en-US");
assert.equal(normalizeLocale("ZH-hant-tw"), "zh-Hant-TW");
assert.equal(normalizeLocale("es-419"), "es-419");
assert.equal(normalizeLocale("smj"), "smj");
for (const bad of ["", " ", "e", "english", "en-", "en--us", "en-USA1", "1en", "en-u-ca", "x-klingon", "sv;drop", null, undefined, 42, "a".repeat(40)]) {
  assert.equal(normalizeLocale(bad), null, String(bad));
}

// --- visningsnamn ------------------------------------------------------------
assert.equal(localeDisplayName("sv"), "svenska");
assert.equal(localeDisplayName("en"), "engelska");
assert.equal(localeDisplayName("en-GB"), "engelska (Storbritannien)");
assert.equal(localeDisplayName("pt-br"), "portugisiska (Brasilien)");
assert.equal(localeDisplayName("zh-Hant"), "kinesiska (traditionell)");
assert.equal(localeDisplayName("fit"), "meänkieli");
assert.equal(localeDisplayName("smj"), "lulesamiska");
assert.equal(localeDisplayName("xx"), "xx", "okänt språk visas som koden");
assert.equal(localeDisplayName("en-ZZ"), "engelska (ZZ)");
assert.equal(localeLabel("fi"), "Finska");

// --- siteLocaleSettings (det som ligger i DB) --------------------------------
assert.deepEqual(siteLocaleSettings({}), { defaultLocale: "sv", locales: ["sv"] });
assert.deepEqual(siteLocaleSettings({ defaultLocale: "sv", locales: ["sv"] }), { defaultLocale: "sv", locales: ["sv"] });
assert.deepEqual(siteLocaleSettings({ defaultLocale: "sv", locales: ["EN", "sv", "en", "bogus!"] }), { defaultLocale: "sv", locales: ["en", "sv"] }, "normaliseras, dubbletter och skräp bort, ordningen behålls");
assert.deepEqual(siteLocaleSettings({ defaultLocale: "de", locales: ["en"] }), { defaultLocale: "de", locales: ["de", "en"] }, "standardspråket läggs till om det saknas");
assert.deepEqual(siteLocaleSettings({ defaultLocale: "??", locales: null }), { defaultLocale: "sv", locales: ["sv"] });
assert.equal(hasMultipleLocales({ defaultLocale: "sv", locales: ["sv"] }), false);
assert.equal(hasMultipleLocales({ defaultLocale: "sv", locales: ["sv", "en"] }), true);
assert.equal(hasMultipleLocales({}), false);

// --- validateLocaleSettings ----------------------------------------------------
assert.deepEqual(validateLocaleSettings({ defaultLocale: "SV", locales: ["sv", "en-gb"] }), {
  ok: true,
  settings: { defaultLocale: "sv", locales: ["sv", "en-GB"] },
});
assert.deepEqual(validateLocaleSettings({ defaultLocale: "sv", locales: ["en"] }), { ok: false, error: "locale-default-missing" });
assert.deepEqual(validateLocaleSettings({ defaultLocale: "sv", locales: ["sv", "SV"] }), { ok: false, error: "locale-duplicate" });
assert.deepEqual(validateLocaleSettings({ defaultLocale: "sv", locales: ["sv", "nope!"] }), { ok: false, error: "locale-invalid" });
assert.deepEqual(validateLocaleSettings({ defaultLocale: "", locales: ["sv"] }), { ok: false, error: "locale-invalid" });
const eleven = ["sv", "en", "fi", "no", "da", "de", "fr", "es", "it", "nl", "pl"];
assert.equal(eleven.length, MAX_LOCALES + 1);
assert.deepEqual(validateLocaleSettings({ defaultLocale: "sv", locales: eleven }), { ok: false, error: "locale-limit" });
assert.equal(validateLocaleSettings({ defaultLocale: "sv", locales: eleven.slice(0, 10) }).ok, true);

// --- addLocale / removeLocale / changeDefaultLocale ---------------------------
const base = { defaultLocale: "sv", locales: ["sv"] };
const withEn = addLocale(base, "EN");
assert.deepEqual(withEn, { ok: true, settings: { defaultLocale: "sv", locales: ["sv", "en"] } });
assert.deepEqual(addLocale({ defaultLocale: "sv", locales: ["sv", "en"] }, "en"), { ok: false, error: "locale-duplicate" });
assert.deepEqual(addLocale(base, "klingon!"), { ok: false, error: "locale-invalid" });
assert.deepEqual(addLocale({ defaultLocale: "sv", locales: eleven.slice(0, 10) }, "pt"), { ok: false, error: "locale-limit" });
assert.deepEqual(base.locales, ["sv"], "addLocale muterar inte");

assert.deepEqual(removeLocale({ defaultLocale: "sv", locales: ["sv", "en", "de"] }, "EN"), {
  ok: true,
  settings: { defaultLocale: "sv", locales: ["sv", "de"] },
});
assert.deepEqual(removeLocale({ defaultLocale: "sv", locales: ["sv", "en"] }, "sv"), { ok: false, error: "locale-is-default" });
assert.deepEqual(removeLocale({ defaultLocale: "sv", locales: ["sv", "en"] }, "de"), { ok: false, error: "locale-not-found" });

const two = { defaultLocale: "sv", locales: ["sv", "en", "de"] };
assert.deepEqual(changeDefaultLocale(two, "de", 0), { ok: true, settings: { defaultLocale: "de", locales: ["de", "sv", "en"] } });
assert.deepEqual(changeDefaultLocale(two, "de", 3), { ok: false, error: "locale-default-has-translations" });
assert.deepEqual(changeDefaultLocale(two, "sv", 3), { ok: true, settings: two }, "samma språk = ingen ändring, även med översättningar");
assert.deepEqual(changeDefaultLocale(two, "fi", 0), { ok: false, error: "locale-default-missing" });

// --- resolveRequestedLocale (?locale= i API:t) --------------------------------
const site = { defaultLocale: "sv", locales: ["sv", "en"] };
assert.deepEqual(resolveRequestedLocale(null, site), { kind: "none" });
assert.deepEqual(resolveRequestedLocale("", site), { kind: "none" });
assert.deepEqual(resolveRequestedLocale("  ", site), { kind: "none" });
const en = resolveRequestedLocale("EN", site);
assert.equal(en.kind, "ok");
assert.ok(en.kind === "ok" && en.locale === "en" && !en.isDefault);
const sv = resolveRequestedLocale("sv", site);
assert.ok(sv.kind === "ok" && sv.isDefault);
const de = resolveRequestedLocale("de", site);
assert.ok(de.kind === "error" && /finns inte på sajten/.test(de.message) && /sv, en/.test(de.message));
const junk = resolveRequestedLocale("<script>", site);
assert.ok(junk.kind === "error" && !junk.message.includes("<script>"), "ogiltig kod ekas inte tillbaka");
assert.deepEqual(resolveRequestedLocale("sv", {}).kind, "ok", "sajt utan kolumner (före migration) = bara sv");

// --- isTranslated / mergeFields -----------------------------------------------
assert.equal(isTranslated("Hej"), true);
assert.equal(isTranslated(""), false);
assert.equal(isTranslated("  \n"), false);
assert.equal(isTranslated(null), false);
assert.equal(isTranslated(3), false);

const merged = mergeFields(
  { slug: "a", title: "Rubrik", excerpt: "Utdrag", empty: "" as string | null },
  { title: "Heading", excerpt: "  ", empty: null },
  ["title", "excerpt", "empty"] as const,
);
assert.deepEqual(merged.values, { slug: "a", title: "Heading", excerpt: "Utdrag", empty: "" });
assert.deepEqual(merged.fallback, { title: false, excerpt: true, empty: false });
assert.deepEqual(merged.fallbackFields, ["excerpt"]);
assert.deepEqual(Object.keys(merged.values), ["slug", "title", "excerpt", "empty"], "nyckelordningen behålls");
const none = mergeFields({ title: "Rubrik" }, null, ["title"] as const);
assert.deepEqual(none.values, { title: "Rubrik" });
assert.deepEqual(none.fallbackFields, ["title"]);

// --- mergeBlock -----------------------------------------------------------------
const pageTr = { blocks: { "hero.title": { value: "Welcome" }, "hero.image": { alt: "A house", value: "https://evil.example/x.jpg" }, "hero.cta": { value: "" } } };
assert.deepEqual(mergeBlock({ key: "hero.title", type: "text", value: "Välkommen", alt: null, label: "x" }, pageTr), {
  key: "hero.title",
  type: "text",
  value: "Welcome",
  alt: null,
  label: "x",
  fallback: false,
});
const img = mergeBlock({ key: "hero.image", type: "image", value: "https://cdn/hus.jpg", alt: "Ett hus" }, pageTr);
assert.equal(img.value, "https://cdn/hus.jpg", "bild-URL:en översätts aldrig");
assert.equal(img.alt, "A house");
assert.equal(img.fallback, false);
assert.equal(mergeBlock({ key: "hero.cta", type: "text", value: "Ring oss", alt: null }, pageTr).fallback, true);
assert.equal(mergeBlock({ key: "x", type: "richtext", value: "", alt: null }, null).fallback, false, "tomt i båda = ingen fallback");
assert.equal(mergeBlock({ key: "x", type: "richtext", value: "Text", alt: null }, undefined).fallback, true);

// --- mergePost / mergeService / mergeSeo -------------------------------------------
const listPost = mergePost({ slug: "s", title: "T", excerpt: "E", coverImage: "u", coverImageAlt: null, publishedAt: null }, { title: "T-en", body: "B-en" });
assert.deepEqual(listPost.values, { slug: "s", title: "T-en", excerpt: "E", coverImage: "u", coverImageAlt: null, publishedAt: null });
assert.ok(!("body" in listPost.values), "listan får ingen body");
assert.deepEqual(listPost.fallbackFields, ["excerpt"]);
const fullPost = mergePost({ title: "T", excerpt: null, body: "B", coverImageAlt: "Alt" }, { body: "B-en", coverImageAlt: "Alt-en" });
assert.deepEqual(fullPost.fallbackFields, ["title"]);
assert.equal(fullPost.values.body, "B-en");

const svc = mergeService({ id: "1", title: "Tak", description: "Byter tak", price: "100 kr" }, { items: [{ id: "2", title: "X" }, { id: "1", price: "SEK 100" }] });
assert.deepEqual(svc.values, { id: "1", title: "Tak", description: "Byter tak", price: "SEK 100" });
assert.deepEqual(svc.fallbackFields, ["title", "description"]);

const seo = mergeSeo({ pageSlug: "home", title: "Titel", description: null, ogImage: "og" }, { title: "Title", description: "Desc" });
assert.deepEqual(seo.values, { pageSlug: "home", title: "Title", description: "Desc", ogImage: "og" });
assert.deepEqual(seo.fallbackFields, []);

// --- sanitizeTranslationData ----------------------------------------------------
assert.equal(isTranslatableEntityType("page"), true);
assert.equal(isTranslatableEntityType("pages"), false);
assert.deepEqual(sanitizeTranslationData("post", { title: "T", body: 5, slug: "nope", extra: 1 }), { title: "T", body: null });
assert.deepEqual(sanitizeTranslationData("seo", "garbage"), {});
assert.deepEqual(
  sanitizeTranslationData("page", { blocks: { "a.b": { value: "x", alt: "y", junk: 1 }, "bad key!": { value: "x" }, img: { value: "https://u", alt: "Alt" }, gone: { value: "z" } } }, {
    blockTypes: { "a.b": "text", img: "image" },
  }),
  { blocks: { "a.b": { value: "x" }, img: { alt: "Alt" } } },
  "image-URL och okända/borttagna block tas bort",
);
assert.deepEqual(sanitizeTranslationData("page", { blocks: { "a.b": { value: "x", alt: "y" } } }), { blocks: { "a.b": { value: "x", alt: "y" } } });
assert.deepEqual(sanitizeTranslationData("services", { items: [{ id: "1", title: "A", visible: false }, { title: "utan id" }, { id: "1", title: "dubblett" }] }), {
  items: [{ id: "1", title: "A" }],
});
assert.deepEqual(sanitizeTranslationData("entry", { data: { namn: "Anna", "bad key!": "x", n: 3 } }), { data: { namn: "Anna", n: null } });
assert.throws(() => sanitizeTranslationData("post", { body: "x".repeat(200_001) }), TranslationDataError);

// --- fältlistor och "X av Y" ------------------------------------------------------
const blocks = [
  { key: "hero.title", type: "text", value: "Välkommen", alt: null, label: "Rubrik" },
  { key: "hero.body", type: "richtext", value: "Text", alt: null, label: "Brödtext" },
  { key: "hero.image", type: "image", value: "https://cdn/x.jpg", alt: "Ett hus", label: "Bild" },
  { key: "hero.empty", type: "text", value: "", alt: null, label: "Tom" },
  { key: "logo", type: "image", value: "https://cdn/logo.png", alt: null, label: "Logga" },
];
const pf = pageFields(blocks, { blocks: { "hero.title": { value: "Welcome" }, "hero.image": { alt: "  " }, "hero.empty": { value: "Extra" } } });
assert.deepEqual(pf.map((f) => f.name), ["block:hero.title", "block:hero.body", "block:hero.image", "block:hero.empty", "block:logo"]);
assert.deepEqual(pf.map((f) => f.kind), ["text", "richtext", "text", "text", "text"]);
assert.equal(pf[2].source, "Ett hus", "bildens källa är alt-texten");
assert.match(pf[2].label, /alt/);
assert.deepEqual(translationProgress(pf), { translated: 1, total: 3 }, "tomma källor räknas inte");
assert.equal(progressText({ translated: 1, total: 3 }), "1 av 3 fält översatta");
assert.equal(progressText({ translated: 3, total: 3 }), "Allt översatt (3 fält)");
assert.equal(progressText({ translated: 0, total: 0 }), "Inget att översätta");
assert.deepEqual(sumProgress([{ translated: 1, total: 3 }, { translated: 2, total: 2 }]), { translated: 3, total: 5 });

const postNoCover = postFields({ title: "T", excerpt: null, body: "B", coverImageAlt: null, coverImage: null });
assert.deepEqual(postNoCover.map((f) => f.name), ["title", "excerpt", "body"], "alt-fältet visas bara med omslagsbild");
assert.equal(postFields({ title: "T", excerpt: null, body: "B", coverImageAlt: null, coverImage: "u" }).length, 4);

const sf = servicesFields(
  [
    { id: "s1", title: "Tak", description: "Byter tak", price: null },
    { id: "s2", title: "", description: null, price: "5 kr" },
  ],
  { items: [{ id: "s1", title: "Roof" }] },
);
assert.equal(sf.length, 6);
assert.equal(sf[0].group, "Tak");
assert.equal(sf[3].group, "Namnlös tjänst");
assert.deepEqual(translationProgress(sf), { translated: 1, total: 3 });

const seof = seoFields({ title: "T", description: "D" }, { description: "D-en" });
assert.deepEqual(translationProgress(seof), { translated: 1, total: 2 });

const ef = entryFields(
  [
    { key: "namn", type: "text", label: "Namn" },
    { key: "bio", type: "richtext", label: "Bio" },
    { key: "bild", type: "image", label: "Bild" },
    { key: "alder", type: "number", label: "Ålder" },
    { key: "roll", type: "select", label: "Roll", options: [{ value: "snickare", label: "Snickare" }] },
  ],
  { namn: "Anna", bio: "Text", bild: "https://x", alder: 40, roll: "snickare" },
  { data: { roll: "Carpenter" } },
);
assert.deepEqual(ef.map((f) => f.name), ["entry:namn", "entry:bio", "entry:roll"], "bara text/richtext/select");
assert.equal(ef[2].source, "Snickare", "select: källan är etiketten");
assert.equal(ef[2].translation, "Carpenter");

// --- translationFromForm ------------------------------------------------------------
const form = new Map<string, string>([
  ["block:hero.title", "Welcome"],
  ["block:hero.body", "Line 1\r\nLine 2"],
  ["block:hero.image", "A house"],
  ["block:hero.empty", "   "],
  ["block:injected", "evil"],
]);
assert.deepEqual(
  translationFromForm("page", pf, (name) => form.get(name) ?? null),
  {
    blocks: {
      "hero.title": { value: "Welcome" },
      "hero.body": { value: "Line 1\nLine 2" },
      "hero.image": { alt: "A house" },
      "hero.empty": { value: null },
      logo: { alt: null },
    },
  },
  "okända formulärnamn ignoreras, blankt blir null",
);
const svcForm = new Map([["service:s1:title", "Roof"], ["service:s1:price", "SEK 5"], ["service:evil:title", "x"]]);
assert.deepEqual(translationFromForm("services", sf, (name) => svcForm.get(name) ?? null), {
  items: [
    { id: "s1", title: "Roof", description: null, price: "SEK 5" },
    { id: "s2", title: null, description: null, price: null },
  ],
});
assert.deepEqual(translationFromForm("post", postNoCover, (name) => (name === "title" ? "Heading" : null)), { title: "Heading", excerpt: null, body: null });
assert.deepEqual(translationFromForm("seo", seof, () => "X"), { title: "X", description: "X" });
assert.deepEqual(translationFromForm("entry", ef, (name) => (name === "entry:namn" ? "Anna" : null)), { data: { namn: "Anna", bio: null, roll: null } });

// Rundtur: formulär → data → sanering ger samma data (formatet är stabilt).
const roundtrip = translationFromForm("page", pf, (name) => form.get(name) ?? null);
assert.deepEqual(sanitizeTranslationData("page", roundtrip, { blockTypes: Object.fromEntries(blocks.map((b) => [b.key, b.type])) }), roundtrip);

// --- Lagrad språknyckel (arkitektbeslut: standardspråket = '') ---------------
{
  const svSite = { defaultLocale: "sv", locales: ["sv", "en", "de"] };
  const enSite = { defaultLocale: "en", locales: ["en", "sv"] };
  assert.equal(DEFAULT_LOCALE_KEY, "");
  assert.equal(toStoredLocale(svSite, undefined), "");
  assert.equal(toStoredLocale(svSite, null), "");
  assert.equal(toStoredLocale(svSite, "  "), "");
  assert.equal(toStoredLocale(svSite, "sv"), "", "standardspråket lagras aldrig med sin kod");
  assert.equal(toStoredLocale(svSite, "SV"), "");
  assert.equal(toStoredLocale(svSite, "EN"), "en");
  assert.equal(toStoredLocale(svSite, "fr"), null, "okänt språk");
  assert.equal(toStoredLocale(svSite, "inte!"), null);
  assert.equal(toStoredLocale(enSite, "en"), "", "standardspråket är en annan kod än sv");
  assert.equal(toStoredLocale(enSite, "sv"), "sv", "sv är ett översättningsspråk på en engelsk sajt");
  assert.equal(fromStoredLocale(svSite, ""), "sv");
  assert.equal(fromStoredLocale(enSite, ""), "en");
  assert.equal(fromStoredLocale(enSite, "sv"), "sv");
  assert.equal(isDefaultLocale(""), true);
  assert.equal(isDefaultLocale(undefined), true);
  assert.equal(isDefaultLocale("sv"), false, "'sv' är inte automatiskt standardspråket");
  assert.deepEqual(translationLocales(svSite), ["en", "de"]);
  assert.deepEqual(translationLocales(enSite), ["sv"]);
  assert.equal(isTranslationLocale(svSite, "en"), true);
  assert.equal(isTranslationLocale(svSite, "sv"), false);
  assert.equal(isTranslationLocale(svSite, "fr"), false);
  assert.equal(isTranslationLocale(svSite, ""), false);
}

console.log("i18n-test: OK");
