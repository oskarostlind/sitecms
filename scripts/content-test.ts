/**
 * npm run test:content — de rena reglerna för utkast, publicering,
 * versionshistorik och schemaläggning (lib/content/model.ts), utan databas.
 */
import assert from "node:assert/strict";
import {
  applyPagePatch,
  diffEntityData,
  draftSavedLogDue,
  draftStatus,
  entityDataEqual,
  formatScheduleLong,
  formatScheduleShort,
  hasPublishConflict,
  isEntityType,
  mergePageDraft,
  parseEntityData,
  planSave,
  postDraftFromForm,
  postForPublish,
  revisionsToPrune,
  serializePage,
  serializePost,
  serializeSeo,
  serializeServices,
  stockholmLocalToUtc,
  utcToStockholmInputs,
  validateScheduledAt,
  type PageData,
  type PostData,
  type ServicesData,
} from "../lib/content/model";

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✔ ${name}`);
}

const MIN = 60 * 1000;
const DAY = 24 * 60 * MIN;

const page: PageData = serializePage([
  { key: "hero.title", value: "Välkommen", alt: null },
  { key: "hero.image", value: "https://x.se/a.jpg", alt: "Grävmaskin" },
  { key: "intro.body", value: null, alt: null },
]);

const post: PostData = serializePost({
  title: "Hej",
  slug: "hej",
  excerpt: "",
  body: "**text**",
  coverImage: null,
  coverImageAlt: null,
  published: true,
  publishedAt: new Date("2026-11-01T10:00:00Z"),
});

const svc: ServicesData = serializeServices([
  { id: "a", title: "Grävning", description: null, price: "500 kr/h", visible: true },
  { id: "b", title: "Snöröjning", description: "Vinter", price: null, visible: false },
]);

console.log("serialisering och tolkning");
test("sida: block per nyckel med value/alt", () => {
  assert.deepEqual(page.blocks["hero.image"], { value: "https://x.se/a.jpg", alt: "Grävmaskin" });
  assert.deepEqual(page.blocks["intro.body"], { value: null, alt: null });
});
test("inlägg: datum blir ISO, published boolean", () => {
  assert.equal(post.publishedAt, "2026-11-01T10:00:00.000Z");
  assert.equal(post.published, true);
});
test("seo: null-rad ger tomma fält", () => {
  assert.deepEqual(serializeSeo(null), { title: null, description: null, ogImage: null });
});
test("varje enhet överlever JSON-rundtur genom parseEntityData", () => {
  assert.deepEqual(parseEntityData("page", JSON.parse(JSON.stringify(page))), page);
  assert.deepEqual(parseEntityData("post", JSON.parse(JSON.stringify(post))), post);
  assert.deepEqual(parseEntityData("services", JSON.parse(JSON.stringify(svc))), svc);
  const seo = serializeSeo({ title: "T", description: null, ogImage: "https://x.se/og.png" });
  assert.deepEqual(parseEntityData("seo", JSON.parse(JSON.stringify(seo))), seo);
});
test("trasig data → null (aldrig ett kast)", () => {
  assert.equal(parseEntityData("page", null), null);
  assert.equal(parseEntityData("page", { blocks: { a: { value: 3 } } }), null);
  assert.equal(parseEntityData("post", { title: "x" }), null);
  assert.equal(parseEntityData("services", { items: [{ id: "a", title: "x", visible: true }, { id: "a", title: "y", visible: true }] }), null);
  assert.equal(parseEntityData("seo", "text"), null);
});
test("isEntityType", () => {
  assert.ok(isEntityType("page") && isEntityType("seo"));
  assert.ok(isEntityType("entry") && !isEntityType("blog") && !isEntityType(undefined));
});

console.log("fältvis jämförelse");
test("sida: ändrat värde och ändrad alt, nycklar i bokstavsordning", () => {
  const next = applyPagePatch(page, [
    { key: "hero.title", value: "Hej" },
    { key: "hero.image", value: "https://x.se/a.jpg", alt: "Hjullastare" },
  ]);
  const diff = diffEntityData("page", page, next);
  assert.deepEqual(diff.map((d) => d.field), ["hero.image.alt", "hero.title"]);
  assert.deepEqual(diff[1], { field: "hero.title", label: "hero.title", kind: "changed", before: "Välkommen", after: "Hej" });
});
test("tom sträng och null räknas lika", () => {
  const next = applyPagePatch(page, [{ key: "intro.body", value: "" }]);
  assert.equal(diffEntityData("page", page, next).length, 0);
  assert.ok(entityDataEqual("page", page, next));
});
test("tillagt/borttaget när sidan saknas", () => {
  const diff = diffEntityData("page", null, page);
  assert.ok(diff.every((d) => d.kind === "added"));
  assert.equal(diff.length, 3); // två värden + en alt
});
test("inlägg: etiketter på svenska, Publicerad som Ja/Nej", () => {
  const diff = diffEntityData("post", post, { ...post, title: "Ny", published: false });
  assert.deepEqual(
    diff.map((d) => [d.label, d.before, d.after]),
    [
      ["Titel", "Hej", "Ny"],
      ["Publicerad", "Ja", "Nej"],
    ],
  );
});
test("tjänster: tillagd, borttagen, fältändring och ordning", () => {
  const next: ServicesData = {
    items: [
      { id: "b", title: "Snöröjning", description: "Vinter", price: "900 kr", visible: false },
      { id: "c", title: "Schakt", description: null, price: null, visible: true },
      { id: "a", title: "Grävning", description: null, price: "500 kr/h", visible: true },
    ],
  };
  const diff = diffEntityData("services", svc, next);
  assert.deepEqual(
    diff.map((d) => [d.field, d.kind]),
    [
      ["services.b.price", "added"],
      ["services.c", "added"],
      ["services.order", "changed"],
    ],
  );
  const removed = diffEntityData("services", svc, { items: [svc.items[0]] });
  assert.deepEqual(removed.map((d) => [d.field, d.kind, d.before]), [["services.b", "removed", "Snöröjning · dold"]]);
});
test("seo: bara ändrade fält", () => {
  const before = serializeSeo({ title: "A", description: "B", ogImage: null });
  const diff = diffEntityData("seo", before, { ...before, description: "C" });
  assert.deepEqual(diff, [{ field: "description", label: "Beskrivning", kind: "changed", before: "B", after: "C" }]);
});

console.log("Spara givet draft_mode");
test("draft_mode av → direkt (live + revision)", () => {
  const next = applyPagePatch(page, [{ key: "hero.title", value: "X" }]);
  assert.deepEqual(planSave({ type: "page", draftMode: false, live: page, next, draftScheduled: false }), { action: "direct", data: next });
});
test("draft_mode av → direkt även när inget ändrats (som idag)", () => {
  assert.equal(planSave({ type: "page", draftMode: false, live: page, next: page, draftScheduled: false }).action, "direct");
});
test("draft_mode på → utkast", () => {
  const next = applyPagePatch(page, [{ key: "hero.title", value: "X" }]);
  assert.deepEqual(planSave({ type: "page", draftMode: true, live: page, next, draftScheduled: false }), { action: "draft", data: next });
});
test("draft_mode på, tillbaka till live-läget → utkastet tas bort", () => {
  assert.deepEqual(planSave({ type: "page", draftMode: true, live: page, next: page, draftScheduled: false }), { action: "remove-draft" });
});
test("… men ett schemalagt utkast ligger kvar", () => {
  assert.equal(planSave({ type: "page", draftMode: true, live: page, next: page, draftScheduled: true }).action, "draft");
});
test("applyPagePatch: alt utelämnad lämnas orörd, okänd nyckel ignoreras", () => {
  const next = applyPagePatch(page, [
    { key: "hero.image", value: "https://x.se/b.jpg" },
    { key: "finns.inte", value: "x" },
  ]);
  assert.deepEqual(next.blocks["hero.image"], { value: "https://x.se/b.jpg", alt: "Grävmaskin" });
  assert.equal(next.blocks["finns.inte"], undefined);
  assert.equal(page.blocks["hero.image"].value, "https://x.se/a.jpg", "base muteras inte");
});
test("mergePageDraft: borttagna block hoppas över, nya behåller live", () => {
  const draft: PageData = { blocks: { "hero.title": { value: "Utkast", alt: null }, "gammalt.falt": { value: "x", alt: null } } };
  const live: PageData = { blocks: { ...page.blocks, "nytt.falt": { value: "ny", alt: null } } };
  const merged = mergePageDraft(live, draft);
  assert.equal(merged.blocks["hero.title"].value, "Utkast");
  assert.equal(merged.blocks["nytt.falt"].value, "ny");
  assert.equal(merged.blocks["gammalt.falt"], undefined);
});
test("inläggsutkast ändrar aldrig published", () => {
  const unpublished = { ...post, published: false, publishedAt: null };
  const draft = postDraftFromForm(unpublished, { title: "T", slug: "t", excerpt: null, body: null, coverImage: null, coverImageAlt: null });
  assert.equal(draft.published, false);
  assert.equal(draft.publishedAt, null);
});
test("publicering av inlägg: published=true, datum första gången", () => {
  const now = new Date("2026-12-20T07:00:00Z");
  const fresh = postForPublish({ ...post, published: false, publishedAt: null }, { ...post, published: false, publishedAt: null }, now);
  assert.equal(fresh.published, true);
  assert.equal(fresh.publishedAt, now.toISOString());
  const again = postForPublish({ ...post, title: "Ny" }, post, now);
  assert.equal(again.publishedAt, post.publishedAt, "behåller ursprungligt publiceringsdatum");
});

console.log("konflikt (base_revision_id)");
test("samma bas → ingen konflikt", () => {
  assert.equal(hasPublishConflict({ baseRevisionId: "r1", latestRevisionId: "r1" }), false);
  assert.equal(hasPublishConflict({ baseRevisionId: null, latestRevisionId: null }), false);
});
test("någon annan publicerade emellan → konflikt", () => {
  assert.equal(hasPublishConflict({ baseRevisionId: "r1", latestRevisionId: "r2" }), true);
  assert.equal(hasPublishConflict({ baseRevisionId: null, latestRevisionId: "r2" }), true);
});
test("Publicera ändå (force) → ingen konflikt", () => {
  assert.equal(hasPublishConflict({ baseRevisionId: "r1", latestRevisionId: "r2", force: true }), false);
});

console.log("retention");
test("behåller 50 senaste och allt yngre än 90 dagar", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const revs = Array.from({ length: 60 }, (_, i) => ({ id: `r${i}`, createdAt: new Date(now.getTime() - i * 3 * DAY) }));
  // r0..r49 behålls (50 senaste). r50..r59 är 150–177 dagar gamla → rensas.
  assert.deepEqual(revisionsToPrune(revs, now).sort(), Array.from({ length: 10 }, (_, i) => `r${50 + i}`).sort());
});
test("fler än 50 men alla unga → inget rensas", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const revs = Array.from({ length: 80 }, (_, i) => ({ id: `r${i}`, createdAt: new Date(now.getTime() - i * DAY) }));
  assert.deepEqual(revisionsToPrune(revs, now), []);
});
test("gamla men färre än 50 → inget rensas; ordningen i indata spelar ingen roll", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const revs = Array.from({ length: 10 }, (_, i) => ({ id: `r${i}`, createdAt: new Date(now.getTime() - (400 + i) * DAY) }));
  assert.deepEqual(revisionsToPrune(revs.reverse(), now), []);
});

console.log("aktivitetslogg");
test("content.draft_saved högst en per 10 min", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(draftSavedLogDue(null, now), true);
  assert.equal(draftSavedLogDue(new Date(now.getTime() - 9 * MIN), now), false);
  assert.equal(draftSavedLogDue(new Date(now.getTime() - 10 * MIN), now), true);
});

console.log("schemaläggning: svensk tid ↔ UTC");
test("vintertid: 20 dec 08:00 = 07:00 UTC", () => {
  const r = stockholmLocalToUtc("2026-12-20", "08:00");
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.at.toISOString(), "2026-12-20T07:00:00.000Z");
});
test("sommartid: 15 jun 08:00 = 06:00 UTC", () => {
  const r = stockholmLocalToUtc("2027-06-15", "08:00");
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.at.toISOString(), "2027-06-15T06:00:00.000Z");
});
test("klockan ställs fram (28 mars 2027 02:30 finns inte) → fel", () => {
  const r = stockholmLocalToUtc("2027-03-28", "02:30");
  assert.equal(r.ok, false);
  if (!r.ok) assert.match(r.error, /sommartid/);
});
test("dagen klockan ställs fram: 01:59 vinter, 03:00 sommar", () => {
  const a = stockholmLocalToUtc("2027-03-28", "01:59");
  const b = stockholmLocalToUtc("2027-03-28", "03:00");
  assert.ok(a.ok && b.ok);
  if (a.ok && b.ok) {
    assert.equal(a.at.toISOString(), "2027-03-28T00:59:00.000Z");
    assert.equal(b.at.toISOString(), "2027-03-28T01:00:00.000Z");
  }
});
test("klockan ställs tillbaka (31 okt 2027 02:30 finns två gånger) → första (sommartid)", () => {
  const r = stockholmLocalToUtc("2027-10-31", "02:30");
  assert.ok(r.ok);
  if (r.ok) assert.equal(r.at.toISOString(), "2027-10-31T00:30:00.000Z");
});
test("ogiltiga värden", () => {
  assert.equal(stockholmLocalToUtc("2026-02-30", "08:00").ok, false);
  assert.equal(stockholmLocalToUtc("2026-12-20", "24:00").ok, false);
  assert.equal(stockholmLocalToUtc("", "08:00").ok, false);
  assert.equal(stockholmLocalToUtc("20/12/2026", "08:00").ok, false);
});
test("rundtur UTC → fält → UTC", () => {
  for (const iso of ["2026-12-20T07:00:00.000Z", "2027-07-01T21:45:00.000Z", "2027-03-28T01:00:00.000Z"]) {
    const inputs = utcToStockholmInputs(new Date(iso));
    const back = stockholmLocalToUtc(inputs.date, inputs.time);
    assert.ok(back.ok);
    if (back.ok) assert.equal(back.at.toISOString(), iso);
  }
  assert.deepEqual(utcToStockholmInputs(new Date("2026-12-31T23:30:00Z")), { date: "2027-01-01", time: "00:30" });
});
test("minst 2 minuter fram, högst 1 år", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.match(validateScheduledAt(new Date(now.getTime() + MIN), now) ?? "", /två minuter/);
  assert.equal(validateScheduledAt(new Date(now.getTime() + 2 * MIN), now), null);
  assert.equal(validateScheduledAt(new Date("2027-12-01T12:00:00Z"), now), null);
  assert.match(validateScheduledAt(new Date("2027-12-01T12:01:00Z"), now) ?? "", /ett år/);
  assert.match(validateScheduledAt(new Date(now.getTime() - DAY), now) ?? "", /två minuter/);
});
test("format: kort och långt, svensk tid", () => {
  const at = new Date("2026-12-20T07:00:00Z");
  assert.equal(formatScheduleShort(at, new Date("2026-12-01T00:00:00Z")), "20 dec 08:00");
  assert.equal(formatScheduleShort(at, new Date("2025-12-01T00:00:00Z")), "20 dec 2026 08:00");
  assert.equal(formatScheduleLong(at), "söndag 20 december 2026 kl. 08:00");
});

console.log("märken");
test("Utkast / Schemalagd / väntar – sajten är låst", () => {
  const now = new Date("2026-12-01T00:00:00Z");
  const at = new Date("2026-12-20T07:00:00Z");
  assert.deepEqual(draftStatus({ scheduledAt: null, locked: false, now }), { kind: "draft", label: "Utkast" });
  assert.deepEqual(draftStatus({ scheduledAt: at, locked: false, now }), { kind: "scheduled", label: "Schemalagd 20 dec 08:00" });
  assert.deepEqual(draftStatus({ scheduledAt: at, locked: true, now }), {
    kind: "waiting-locked",
    label: "Schemalagd 20 dec 08:00 · väntar – sajten är låst",
  });
});

console.log("poster (entry)");
test("entry är en enhetstyp och EntryDocument tolkas", () => {
  assert.equal(isEntityType("entry"), true);
  const doc = parseEntityData("entry", { slug: "anna", data: { namn: "Anna", n: 3, bild: { value: "/a.jpg", alt: "A" } } });
  assert.deepEqual(doc, { slug: "anna", data: { namn: "Anna", n: 3, bild: { value: "/a.jpg", alt: "A" } } });
  assert.deepEqual(parseEntityData("entry", { slug: null, data: {} }), { slug: null, data: {} });
  assert.equal(parseEntityData("entry", { slug: 3, data: {} }), null);
  assert.equal(parseEntityData("entry", { slug: "x" }), null);
  assert.equal(parseEntityData("entry", null), null);
});
test("fältvis skillnad för en post: slug, text, nummer, ja/nej och bild + alt", () => {
  const before = { slug: "anna", data: { namn: "Anna", n: 3, aktiv: true, bild: { value: "/a.jpg", alt: "A" } } };
  const after = { slug: "anna-b", data: { namn: "Anna B", n: 4, aktiv: false, bild: { value: "/a.jpg", alt: "B" } } };
  const changes = diffEntityData("entry", before, after);
  assert.deepEqual(
    changes.map((c) => [c.field, c.before, c.after]),
    [
      ["slug", "anna", "anna-b"],
      ["namn", "Anna", "Anna B"],
      ["n", "3", "4"],
      ["aktiv", "Ja", "Nej"],
      ["bild.alt", "A", "B"],
    ],
  );
  assert.equal(entityDataEqual("entry", before, JSON.parse(JSON.stringify(before))), true);
});
test("planSave för en post i utkastläge tar bort ett utkast som blivit likt live", () => {
  const live = { slug: "a", data: { namn: "A" } };
  assert.deepEqual(planSave({ type: "entry", draftMode: true, live, next: { slug: "a", data: { namn: "A" } }, draftScheduled: false }), { action: "remove-draft" });
  assert.equal(planSave({ type: "entry", draftMode: true, live, next: { slug: "a", data: { namn: "B" } }, draftScheduled: false }).action, "draft");
  assert.equal(planSave({ type: "entry", draftMode: false, live, next: { slug: "a", data: { namn: "B" } }, draftScheduled: false }).action, "direct");
});

console.log(`\n${passed} tester gick igenom.`);
