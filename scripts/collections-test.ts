/**
 * npm run test:collections — samlingarnas rena regler (docs/RELEASE-1.0.md Fas 2),
 * utan databas: deklarationer, schema v1/v2, postdata per fälttyp,
 * sammanslagning av dolda fält, ordning och API-serialisering.
 */
import assert from "node:assert/strict";
import { validateSchema, SCHEMA_VERSION } from "../lib/schema-validate";
import {
  entryTitle,
  isAllowedUrl,
  isValidIsoDate,
  mergeEntryData,
  validateCollectionDeclarations,
  validateEntryData,
} from "../lib/collections/validate";
import {
  collectionToApi,
  columnsFromDocument,
  documentFromRow,
  editorValuesFromData,
  entryToApi,
  parseEntryDocument,
} from "../lib/collections/serialize";
import {
  applySubsetOrder,
  describeCollectionSync,
  fieldSignature,
  isCompleteOrder,
  mergeCollectionFields,
  moveInOrder,
} from "../lib/collections/rules";
import { COLLECTION_LIMITS, type CollectionField } from "../lib/collections/types";
import { diffEntityData, parseEntityData, planSave } from "../lib/content/model";
import { entryFields, TRANSLATABLE_ENTRY_FIELD_TYPES } from "../lib/i18n/fields";

let passed = 0;
function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
  } catch (err) {
    console.error(`✗ ${name}`);
    throw err;
  }
}

const medarbetare = {
  key: "medarbetare",
  label: "Medarbetare",
  singular: "Medarbetare",
  titleField: "namn",
  slug: true,
  sortable: true,
  fields: [
    { key: "namn", type: "text", label: "Namn", required: true },
    { key: "roll", type: "text", label: "Roll" },
    { key: "bild", type: "image", label: "Porträtt" },
    { key: "bio", type: "richtext", label: "Om mig" },
    { key: "aktiv", type: "boolean", label: "Aktiv" },
    { key: "start", type: "date", label: "Anställd" },
    { key: "avdelning", type: "select", label: "Avdelning", options: ["Bygg", { value: "el", label: "El" }] },
    { key: "lon", type: "number", label: "Timpris", min: 0, max: 2000, integer: true },
    { key: "hemsida", type: "url", label: "Länk" },
  ],
};

// ---------------------------------------------------------------------------
// Deklarationer
// ---------------------------------------------------------------------------

test("giltig deklaration normaliseras", () => {
  const { collections, issues } = validateCollectionDeclarations([medarbetare]);
  assert.deepEqual(issues, []);
  assert.equal(collections.length, 1);
  const c = collections[0];
  assert.equal(c.key, "medarbetare");
  assert.equal(c.titleField, "namn");
  assert.equal(c.slug, true);
  assert.equal(c.sortable, true);
  assert.equal(c.fields.length, 9);
  assert.deepEqual(c.fields[6].options, [
    { value: "Bygg", label: "Bygg" },
    { value: "el", label: "El" },
  ]);
  assert.equal(c.fields[7].integer, true);
  assert.equal(c.fields[7].min, 0);
  assert.equal(c.fields[1].required, false);
  assert.equal(c.fields[0].label, "Namn");
});

test("standardvärden: singular = label, titleField = första textfältet, type = text", () => {
  const { collections, issues } = validateCollectionDeclarations([
    { key: "projekt", label: " Projekt ", fields: [{ key: "bild", type: "image" }, { key: "rubrik" }] },
  ]);
  assert.deepEqual(issues, []);
  assert.equal(collections[0].label, "Projekt");
  assert.equal(collections[0].singular, "Projekt");
  assert.equal(collections[0].titleField, "rubrik");
  assert.equal(collections[0].fields[1].type, "text");
  assert.equal(collections[0].slug, false);
  assert.equal(collections[0].sortable, false);
  assert.equal(collections[0].fields[1].label, null);
});

test("titleField måste finnas och vara text", () => {
  const a = validateCollectionDeclarations([{ ...medarbetare, titleField: "saknas" }]);
  assert.ok(a.issues.some((i) => i.includes("titleField") && i.includes("finns inte")));
  const b = validateCollectionDeclarations([{ ...medarbetare, titleField: "lon" }]);
  assert.ok(b.issues.some((i) => i.includes("måste vara ett fält av typen text")));
  const c = validateCollectionDeclarations([{ key: "x", label: "X", fields: [{ key: "bild", type: "image" }] }]);
  assert.ok(c.issues.some((i) => i.includes("minst ett fält av typen text")));
});

test("nycklar: mönster och dubbletter", () => {
  const { issues } = validateCollectionDeclarations([
    { ...medarbetare, key: "Medarbetare" },
    { ...medarbetare, key: "a b" },
    { ...medarbetare },
    { ...medarbetare },
    { key: "f", label: "F", fields: [{ key: "1namn" }, { key: "namn" }, { key: "namn" }] },
  ]);
  assert.ok(issues.some((i) => i.startsWith('collections[0].key: "Medarbetare" är ogiltig')));
  assert.ok(issues.some((i) => i.startsWith("collections[1].key")));
  assert.ok(issues.some((i) => i.includes('collections[3].key: "medarbetare" finns redan i collections[2]')));
  assert.ok(issues.some((i) => i.startsWith("collections[4].fields[0].key")));
  assert.ok(issues.some((i) => i.includes("collections[4].fields[2].key") && i.includes("finns redan")));
});

test("gränser: 20 samlingar, 30 fält, tomma fält", () => {
  const many = Array.from({ length: COLLECTION_LIMITS.collections + 1 }, (_, i) => ({ ...medarbetare, key: `c${i}` }));
  assert.ok(validateCollectionDeclarations(many).issues[0].includes("högst 20 samlingar"));
  const exactly = Array.from({ length: COLLECTION_LIMITS.collections }, (_, i) => ({ ...medarbetare, key: `c${i}` }));
  assert.deepEqual(validateCollectionDeclarations(exactly).issues, []);
  const fields = Array.from({ length: 31 }, (_, i) => ({ key: `f${i}` }));
  assert.ok(validateCollectionDeclarations([{ key: "x", label: "X", fields }]).issues[0].includes("högst 30 fält"));
  assert.ok(validateCollectionDeclarations([{ key: "x", label: "X", fields: [] }]).issues[0].includes("listan är tom"));
  assert.ok(validateCollectionDeclarations([{ key: "x", label: "X" }]).issues[0].includes("fields: saknas"));
  assert.ok(validateCollectionDeclarations({}).issues[0].includes("måste vara en lista"));
});

test("fälttyper och typspecifika regler", () => {
  const { issues } = validateCollectionDeclarations([
    {
      key: "x",
      label: "X",
      fields: [
        { key: "t", type: "text", maxLength: 0 },
        { key: "u", type: "video" },
        { key: "s", type: "select" },
        { key: "s2", type: "select", options: ["a", "a", ""] },
        { key: "n", type: "number", min: 5, max: 1 },
        { key: "o", type: "text", options: ["a"] },
        { key: "r", type: "text", required: "ja" },
      ],
    },
  ]);
  assert.ok(issues.some((i) => i.includes("fields[0].maxLength")));
  assert.ok(issues.some((i) => i.includes('fields[1].type: "video" stöds inte')));
  assert.ok(issues.some((i) => i.includes("fields[2].options: ett val-fält behöver")));
  assert.ok(issues.some((i) => i.includes("fields[3].options[1]") && i.includes("finns redan")));
  assert.ok(issues.some((i) => i.includes("fields[3].options[2]")));
  assert.ok(issues.some((i) => i.includes("fields[4]: min (5) är större än max (1)")));
  assert.ok(issues.some((i) => i.includes("fields[5].options: gäller bara")));
  assert.ok(issues.some((i) => i.includes("fields[6].required: måste vara true eller false")));
});

// ---------------------------------------------------------------------------
// Schema v1/v2
// ---------------------------------------------------------------------------

const pages = [{ slug: "home", title: "Start", blocks: [{ key: "hero.title" }] }];

test("SCHEMA_VERSION är 2", () => assert.equal(SCHEMA_VERSION, 2));

test("v1 utan collections: oförändrat, collections = null", () => {
  const result = validateSchema({ version: 1, pages });
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.schema.version, 1);
  assert.equal(result.schema.collections, null);
  assert.equal(result.schema.prune, false);
  assert.equal(result.schema.pages[0].blocks[0].type, "text");
  const noVersion = validateSchema({ pages });
  assert.ok(noVersion.ok && noVersion.schema.version === 1 && noVersion.schema.collections === null);
});

test("v2 med collections valideras; tom lista är tillåten", () => {
  const result = validateSchema({ version: 2, pages, collections: [medarbetare] });
  assert.ok(result.ok);
  if (result.ok) {
    assert.equal(result.schema.version, 2);
    assert.equal(result.schema.collections?.length, 1);
  }
  const empty = validateSchema({ version: 2, pages, collections: [] });
  assert.ok(empty.ok && Array.isArray(empty.schema.collections) && empty.schema.collections.length === 0);
  const v2NoCollections = validateSchema({ version: 2, pages });
  assert.ok(v2NoCollections.ok && v2NoCollections.schema.collections === null);
});

test("okänd version och ogiltiga samlingar ger fel med sökväg", () => {
  const v3 = validateSchema({ version: 3, pages });
  assert.ok(!v3.ok && v3.issues[0].startsWith("version: måste vara 1 eller 2"));
  const bad = validateSchema({ version: 2, pages, collections: [{ key: "x" }] });
  assert.ok(!bad.ok && bad.issues.some((i) => i.startsWith("collections[0].label: saknas")));
});

// ---------------------------------------------------------------------------
// Postdata
// ---------------------------------------------------------------------------

const fields = validateCollectionDeclarations([medarbetare]).collections[0].fields;

test("giltig post normaliseras per typ", () => {
  const result = validateEntryData(fields, {
    namn: "  Anna  ",
    roll: "Snickare\nlärling",
    bild: { value: "https://blob.example/anna.jpg", alt: " Anna i verkstan " },
    bio: "**Hej**\r\nrad två",
    aktiv: "on",
    start: "2024-02-29",
    avdelning: "el",
    lon: "650",
    hemsida: "https://anna.se",
    okand: "ignoreras",
  });
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.deepEqual(result.data, {
    namn: "Anna",
    roll: "Snickare lärling",
    bild: { value: "https://blob.example/anna.jpg", alt: "Anna i verkstan" },
    bio: "**Hej**\nrad två",
    aktiv: true,
    start: "2024-02-29",
    avdelning: "el",
    lon: 650,
    hemsida: "https://anna.se",
  });
});

test("tomma värden blir null (boolean false); required ger fel", () => {
  const result = validateEntryData(fields, {});
  assert.ok(!result.ok);
  if (!result.ok) assert.deepEqual(Object.keys(result.fieldErrors), ["namn"]);
  const ok = validateEntryData(fields, { namn: "Bo", bild: { value: "", alt: "x" }, bio: "  \n " });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.data.roll, null);
    assert.equal(ok.data.bild, null);
    assert.equal(ok.data.bio, null);
    assert.equal(ok.data.aktiv, false);
    assert.equal(ok.data.lon, null);
  }
});

test("fel per fälttyp", () => {
  const result = validateEntryData(fields, {
    namn: "x".repeat(COLLECTION_LIMITS.textLength + 1),
    start: "2026-02-30",
    avdelning: "VVS",
    lon: "6,5",
    hemsida: "javascript:alert(1)",
    bild: { value: "ftp://x/y.jpg" },
  });
  assert.ok(!result.ok);
  if (result.ok) return;
  assert.deepEqual(Object.keys(result.fieldErrors).sort(), ["avdelning", "bild", "hemsida", "lon", "namn", "start"]);
  assert.match(result.fieldErrors.lon, /heltal/);
  assert.match(result.fieldErrors.start, /giltigt datum/);
});

test("number: decimalkomma, min/max, skräp", () => {
  const f: CollectionField[] = [{ key: "n", type: "number", label: "Pris", help: null, required: false, min: 1, max: 10 }];
  const ok = validateEntryData(f, { n: "2,5" });
  assert.ok(ok.ok && ok.data.n === 2.5);
  const num = validateEntryData(f, { n: 3 });
  assert.ok(num.ok && num.data.n === 3);
  for (const bad of ["0", "11", "12abc", "1e3", "NaN"]) {
    assert.ok(!validateEntryData(f, { n: bad }).ok, bad);
  }
  assert.ok(!validateEntryData(f, { n: true }).ok);
});

test("text maxLength och multiline", () => {
  const f: CollectionField[] = [
    { key: "t", type: "text", label: null, help: null, required: false, maxLength: 5 },
    { key: "m", type: "text", label: null, help: null, required: false, multiline: true },
  ];
  assert.ok(!validateEntryData(f, { t: "sexsex" }).ok);
  const ok = validateEntryData(f, { t: "fem", m: "rad1\nrad2" });
  assert.ok(ok.ok && ok.data.m === "rad1\nrad2");
  assert.ok(!validateEntryData(f, { t: 5 }).ok);
});

test("url- och datumregler", () => {
  for (const good of ["https://a.se", "http://a.se/x?y=1", "/kontakt", "mailto:info@a.se", "tel:+46701234567"]) {
    assert.ok(isAllowedUrl(good), good);
  }
  for (const bad of ["javascript:alert(1)", "a.se", "//evil.com", "https://a se", "data:text/html,x", "mailto:"]) {
    assert.ok(!isAllowedUrl(bad), bad);
  }
  assert.ok(isValidIsoDate("2024-02-29"));
  assert.ok(!isValidIsoDate("2023-02-29"));
  assert.ok(!isValidIsoDate("2024-2-1"));
});

test("bild som sträng godtas; ja/nej ignorerar required", () => {
  const f: CollectionField[] = [
    { key: "b", type: "image", label: null, help: null, required: true },
    { key: "j", type: "boolean", label: null, help: null, required: true },
  ];
  const ok = validateEntryData(f, { b: "/bilder/a.jpg" });
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.deepEqual(ok.data.b, { value: "/bilder/a.jpg", alt: null });
    assert.equal(ok.data.j, false);
  }
  assert.ok(!validateEntryData(f, { b: { value: "", alt: "" } }).ok);
});

test("dolda fält valideras inte och deras data behålls vid sparning", () => {
  const withHidden: CollectionField[] = [
    { key: "namn", type: "text", label: null, help: null, required: true },
    { key: "gammal", type: "text", label: null, help: null, required: true, hidden: true },
  ];
  const result = validateEntryData(withHidden, { namn: "Ny" });
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.deepEqual(mergeEntryData(withHidden, { namn: "Gammal", gammal: "kvar" }, result.data), { namn: "Ny", gammal: "kvar" });
  assert.equal(entryTitle("namn", { namn: "Ny" }), "Ny");
  assert.equal(entryTitle("namn", {}), "");
});

// ---------------------------------------------------------------------------
// Schema-sync: fält
// ---------------------------------------------------------------------------

test("mergeCollectionFields: försvunna fält döljs, prune tar bort, återkommande blir synliga", () => {
  const stored: CollectionField[] = [
    { key: "a", type: "text", label: null, help: null, required: false },
    { key: "b", type: "text", label: null, help: null, required: false },
    { key: "c", type: "text", label: null, help: null, required: false, hidden: true },
  ];
  const declared: CollectionField[] = [
    { key: "a", type: "text", label: "A", help: null, required: true },
    { key: "c", type: "number", label: null, help: null, required: false },
  ];
  const kept = mergeCollectionFields(stored, declared, false);
  assert.deepEqual(kept.fields.map((f) => [f.key, Boolean(f.hidden)]), [
    ["a", false],
    ["c", false],
    ["b", true],
  ]);
  assert.deepEqual(kept.hiddenKeys, ["b"]);
  assert.deepEqual(kept.prunedKeys, []);
  assert.equal(kept.fields[1].type, "number");
  const pruned = mergeCollectionFields(stored, declared, true);
  assert.deepEqual(pruned.fields.map((f) => f.key), ["a", "c"]);
  assert.deepEqual(pruned.prunedKeys, ["b"]);
});

test("fieldSignature är oberoende av nyckelordning (jsonb)", () => {
  const a: CollectionField[] = [{ key: "x", type: "text", label: null, help: null, required: false }];
  const b = [JSON.parse('{"help":null,"required":false,"type":"text","label":null,"key":"x"}')] as CollectionField[];
  assert.equal(fieldSignature(a), fieldSignature(b));
  const c: CollectionField[] = [{ key: "x", type: "text", label: "X", help: null, required: false }];
  assert.notEqual(fieldSignature(a), fieldSignature(c));
});

test("describeCollectionSync", () => {
  assert.equal(
    describeCollectionSync({
      created: 1,
      updated: 2,
      pruned: { collections: 0, fields: 0 },
      orphans: [{ collection: "x", field: "y" }],
      orphanCollections: [],
    }),
    "Synkade samlingar: 1 skapad, 2 uppdaterade, 1 fält dolda (datat finns kvar)",
  );
  assert.equal(
    describeCollectionSync({ created: 0, updated: 0, pruned: { collections: 0, fields: 0 }, orphans: [], orphanCollections: [] }),
    "Synkade samlingar: inga ändringar",
  );
});

// ---------------------------------------------------------------------------
// Ordning
// ---------------------------------------------------------------------------

test("moveInOrder", () => {
  assert.deepEqual(moveInOrder(["a", "b", "c"], "b", "up"), ["b", "a", "c"]);
  assert.deepEqual(moveInOrder(["a", "b", "c"], "b", "down"), ["a", "c", "b"]);
  assert.equal(moveInOrder(["a", "b"], "a", "up"), null);
  assert.equal(moveInOrder(["a", "b"], "b", "down"), null);
  assert.equal(moveInOrder(["a"], "x", "up"), null);
});

test("applySubsetOrder behåller övriga posters platser", () => {
  assert.deepEqual(applySubsetOrder(["a", "b", "c", "d", "e"], ["d", "b", "c"]), ["a", "d", "b", "c", "e"]);
  assert.deepEqual(applySubsetOrder(["a", "b"], []), ["a", "b"]);
  assert.equal(applySubsetOrder(["a", "b"], ["a", "a"]), null);
  assert.equal(applySubsetOrder(["a", "b"], ["z"]), null);
});

test("isCompleteOrder", () => {
  assert.ok(isCompleteOrder(["a", "b"], ["b", "a"]));
  assert.ok(!isCompleteOrder(["a", "b"], ["a"]));
  assert.ok(!isCompleteOrder(["a", "b"], ["a", "a"]));
  assert.ok(!isCompleteOrder(["a", "b"], ["a", "c"]));
});

// ---------------------------------------------------------------------------
// Serialisering
// ---------------------------------------------------------------------------

const storedFields: CollectionField[] = [
  ...fields,
  { key: "borttagen", type: "text", label: null, help: null, required: false, hidden: true },
];
const collectionRow = {
  key: "medarbetare",
  label: "Medarbetare",
  singular: "Medarbetare",
  description: null,
  titleField: "namn",
  hasSlug: true,
  sortable: true,
  fields: storedFields,
};
const entryRow = {
  id: "11111111-1111-4111-8111-111111111111",
  slug: "anna",
  sortOrder: 0,
  publishedAt: new Date("2026-11-30T10:00:00Z"),
  updatedAt: new Date("2026-11-30T11:00:00Z"),
  data: {
    namn: "Anna",
    bild: { value: "https://blob.example/anna.jpg", alt: "Anna" },
    bio: "**Hej**",
    avdelning: "borttaget-val",
    lon: "inte ett tal",
    borttagen: "hemligt",
  },
};

test("entryToApi: richtext med html, bild med alt, dolda fält utelämnas", () => {
  const api = entryToApi(collectionRow, entryRow);
  assert.equal(api.title, "Anna");
  assert.equal(api.slug, "anna");
  assert.equal(api.publishedAt, "2026-11-30T10:00:00.000Z");
  assert.deepEqual(api.data.bild, { value: "https://blob.example/anna.jpg", alt: "Anna" });
  assert.deepEqual(api.data.bio, { value: "**Hej**", html: "<p><strong>Hej</strong></p>" });
  assert.equal(api.data.aktiv, false);
  assert.equal(api.data.roll, null);
  assert.equal(api.data.avdelning, null, "värde som inte längre är ett alternativ");
  assert.equal(api.data.lon, null, "värde av fel typ efter typbyte");
  assert.ok(!("borttagen" in api.data));
  assert.deepEqual(Object.keys(api.data), fields.map((f) => f.key));
});

test("collectionToApi döljer dolda fält och visar options för select", () => {
  const api = collectionToApi(collectionRow);
  assert.equal(api.slug, true);
  assert.equal(api.fields.length, fields.length);
  assert.deepEqual(api.fields.find((f) => f.key === "avdelning")?.options?.map((o) => o.value), ["Bygg", "el"]);
  assert.ok(!("options" in api.fields[0]));
});

test("slug skickas inte när samlingen saknar slug", () => {
  assert.equal(entryToApi({ ...collectionRow, hasSlug: false }, entryRow).slug, null);
});

test("dokument (Fas 1:s lagringsform) är en djup kopia och går fram och tillbaka", () => {
  const doc = documentFromRow(entryRow);
  assert.deepEqual(doc, { slug: "anna", data: entryRow.data });
  (doc.data.bild as { alt: string }).alt = "ändrad";
  assert.equal((entryRow.data.bild as { alt: string }).alt, "Anna");
  assert.deepEqual(columnsFromDocument(doc).data.bild, { value: "https://blob.example/anna.jpg", alt: "ändrad" });
  assert.deepEqual(parseEntryDocument(JSON.parse(JSON.stringify(doc))), doc);
  assert.equal(parseEntryDocument({ slug: "x" }), null);
  assert.equal(parseEntryDocument(null), null);
});

test("editorValuesFromData", () => {
  const values = editorValuesFromData(storedFields, entryRow.data);
  assert.equal(values.namn, "Anna");
  assert.deepEqual(values.bild, { value: "https://blob.example/anna.jpg", alt: "Anna" });
  assert.equal(values.aktiv, false);
  assert.equal(values.lon, "");
  assert.ok(!("borttagen" in values));
  // Runda: formulärvärden → validering → samma data för giltiga fält.
  const round = validateEntryData(storedFields, { ...values, avdelning: "Bygg" });
  assert.ok(round.ok);
  if (round.ok) assert.deepEqual(round.data.bild, { value: "https://blob.example/anna.jpg", alt: "Anna" });
});

// --- Integrationen (B/C): EntryDocument är utkastens/revisionernas form -------------
test("EntryDocument ↔ content_drafts/content_revisions (entity_type entry): oförändrad rundtur", () => {
  const document = documentFromRow(entryRow);
  const stored = JSON.parse(JSON.stringify(document)); // som jsonb
  const parsed = parseEntityData("entry", stored);
  assert.deepEqual(parsed, document);
  assert.deepEqual(columnsFromDocument(parsed!), { slug: entryRow.slug, data: entryRow.data });
  assert.deepEqual(parseEntryDocument(stored), parsed, "samma tolkning i båda modulerna");
  // Dolda (orphan) fält följer med i dokumentet — de skrivs tillbaka vid publicering.
  assert.ok("borttagen" in parsed!.data);
});
test("utkast för en post: samma innehåll som live → inget utkast; ändrat fält → fältvis skillnad", () => {
  const live = documentFromRow(entryRow);
  assert.deepEqual(planSave({ type: "entry", draftMode: true, live, next: documentFromRow(entryRow), draftScheduled: false }), { action: "remove-draft" });
  const next = { ...live, data: { ...live.data, namn: "Anna B" } };
  assert.deepEqual(diffEntityData("entry", live, next).map((c) => c.field), ["namn"]);
});
test("översättningsbara postfält: text och richtext; select delas i 1.0", () => {
  assert.deepEqual([...TRANSLATABLE_ENTRY_FIELD_TYPES], ["text", "richtext"]);
  const defs = storedFields.map((f) => ({ ...f, label: f.label ?? f.key }));
  const names = entryFields(defs, entryRow.data, null).map((f) => f.name);
  for (const name of names) {
    const key = name.replace(/^entry:/, "");
    const type = storedFields.find((f) => f.key === key)!.type;
    assert.ok(type === "text" || type === "richtext", `${key} (${type}) ska inte vara översättbart`);
  }
});

console.log(`collections: ${passed} tester gröna`);
