/**
 * Kontrollerar public/openapi.json mot koden: npm run test:openapi
 *
 *   1. Varje route under app/api/v1 (route.ts + exporterade metoder) finns i
 *      specen, och varje operation i specen finns som route. Allt i båda riktningar.
 *   2. Specen hänger ihop: alla $ref går att slå upp, varje {parameter} i en
 *      sökväg är deklarerad, operationId är unika och alla operationer kräver
 *      x-api-key och beskriver 401.
 *   3. Varje exempel i specen validerar mot sitt schema.
 *   4. Golden-svaren i scripts/fixtures/*golden*.json (koden före ?locale,
 *      samma byte som API:t ger utan parameter) validerar mot schemat för
 *      sin route och statuskod. Schemana har additionalProperties: false, så
 *      ett nytt eller borttaget fält i API:t får testet att falla.
 *
 * Specen skrivs av scripts/openapi.mjs (npm run openapi); test:openapi kör först
 * `openapi.mjs --check` så att JSON-filen inte kan drifta från skriptet.
 *
 * Ingen databas och inga beroenden: en liten JSON Schema-validator för den
 * delmängd specen använder ligger nedan.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const SPEC_PATH = join(ROOT, "public/openapi.json");
const API_DIR = join(ROOT, "app/api/v1");
const METHODS = ["get", "post", "put", "patch", "delete"] as const;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Obj = { [key: string]: Json };

const spec = JSON.parse(readFileSync(SPEC_PATH, "utf8")) as Obj;
const failures: string[] = [];
const check = (ok: boolean, message: string) => {
  if (!ok) failures.push(message);
};

// --- $ref --------------------------------------------------------------------

function resolve(ref: string): Json {
  assert.ok(ref.startsWith("#/"), `bara lokala $ref stöds: ${ref}`);
  let node: Json = spec;
  for (const part of ref.slice(2).split("/")) {
    if (node === null || typeof node !== "object" || Array.isArray(node) || !(part in node)) {
      throw new Error(`$ref går inte att slå upp: ${ref}`);
    }
    node = (node as Obj)[part];
  }
  return node;
}

function deref<T extends Json>(node: T): Json {
  let current: Json = node;
  for (let i = 0; i < 10 && current && typeof current === "object" && !Array.isArray(current) && typeof current.$ref === "string"; i++) {
    current = resolve(current.$ref);
  }
  return current;
}

// --- minimal JSON Schema-validator ----------------------------------------------

function typeOf(value: Json): string {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function typeMatches(expected: string, value: Json): boolean {
  const actual = typeOf(value);
  return expected === actual || (expected === "number" && actual === "integer");
}

const FORMATS: Record<string, RegExp> = {
  "date-time": /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/,
  date: /^\d{4}-\d{2}-\d{2}$/,
  uuid: /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
  email: /^[^\s@]+@[^\s@]+$/,
};

/** Fel som strängar med JSON-sökväg; tom lista = giltigt. */
function validate(schemaNode: Json, value: Json, path = "$"): string[] {
  const schema = deref(schemaNode);
  if (schema === true || schema === undefined) return [];
  if (schema === false) return [`${path}: inget värde tillåts`];
  if (typeof schema !== "object" || schema === null || Array.isArray(schema)) return [`${path}: ogiltigt schema`];
  const s = schema as Obj;
  const errors: string[] = [];

  if (s.anyOf) {
    const options = s.anyOf as Json[];
    const results = options.map((option) => validate(option, value, path));
    if (!results.some((r) => r.length === 0)) {
      errors.push(`${path}: matchar inget alternativ i anyOf (${results.map((r) => r[0]).join(" | ")})`);
    }
  }
  if (s.allOf) for (const part of s.allOf as Json[]) errors.push(...validate(part, value, path));
  if (s.type !== undefined) {
    const types = Array.isArray(s.type) ? (s.type as string[]) : [s.type as string];
    if (!types.some((t) => typeMatches(t, value))) {
      return [...errors, `${path}: väntade ${types.join("|")}, fick ${typeOf(value)}`];
    }
  }
  if ("const" in s && JSON.stringify(s.const) !== JSON.stringify(value)) errors.push(`${path}: väntade ${JSON.stringify(s.const)}`);
  if (Array.isArray(s.enum) && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(value))) {
    errors.push(`${path}: ${JSON.stringify(value)} finns inte i enum ${JSON.stringify(s.enum)}`);
  }

  if (typeof value === "string") {
    if (typeof s.minLength === "number" && value.length < s.minLength) errors.push(`${path}: kortare än ${s.minLength}`);
    if (typeof s.maxLength === "number" && value.length > s.maxLength) errors.push(`${path}: längre än ${s.maxLength}`);
    if (typeof s.pattern === "string" && !new RegExp(s.pattern, "u").test(value)) errors.push(`${path}: matchar inte ${s.pattern}`);
    if (typeof s.format === "string" && FORMATS[s.format] && !FORMATS[s.format].test(value)) errors.push(`${path}: inte ${s.format}: ${value}`);
  }
  if (typeof value === "number") {
    if (typeof s.minimum === "number" && value < s.minimum) errors.push(`${path}: mindre än ${s.minimum}`);
    if (typeof s.maximum === "number" && value > s.maximum) errors.push(`${path}: större än ${s.maximum}`);
  }
  if (Array.isArray(value)) {
    if (typeof s.minItems === "number" && value.length < s.minItems) errors.push(`${path}: färre än ${s.minItems} element`);
    if (typeof s.maxItems === "number" && value.length > s.maxItems) errors.push(`${path}: fler än ${s.maxItems} element`);
    if (s.items !== undefined) value.forEach((item, i) => errors.push(...validate(s.items, item, `${path}[${i}]`)));
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const properties = (s.properties ?? {}) as Obj;
    for (const key of (s.required ?? []) as string[]) {
      if (!(key in value)) errors.push(`${path}: saknar ${key}`);
    }
    if (typeof s.maxProperties === "number" && Object.keys(value).length > s.maxProperties) {
      errors.push(`${path}: fler än ${s.maxProperties} fält`);
    }
    for (const [key, child] of Object.entries(value)) {
      if (key in properties) errors.push(...validate(properties[key], child, `${path}.${key}`));
      else if (s.additionalProperties === false) errors.push(`${path}: oväntat fält ${key}`);
      else if (s.additionalProperties && typeof s.additionalProperties === "object") {
        errors.push(...validate(s.additionalProperties, child, `${path}.${key}`));
      }
    }
  }
  return errors;
}

// Validatorns egna tester (så att ett grönt resultat betyder något).
{
  const schema: Obj = {
    type: "object",
    properties: { a: { type: ["string", "null"] }, b: { type: "integer", minimum: 0 }, c: { anyOf: [{ type: "boolean" }, { type: "string", const: "x" }] } },
    required: ["a"],
    additionalProperties: false,
  };
  assert.deepEqual(validate(schema, { a: null, b: 1, c: "x" }), []);
  assert.ok(validate(schema, { a: 1 }).length > 0, "fel typ");
  assert.ok(validate(schema, { b: 1 }).length > 0, "saknat fält");
  assert.ok(validate(schema, { a: "", z: 1 }).length > 0, "oväntat fält");
  assert.ok(validate(schema, { a: "", b: -1 }).length > 0, "minimum");
  assert.ok(validate(schema, { a: "", c: "y" }).length > 0, "anyOf/const");
  assert.ok(validate({ type: "number" }, 3).length === 0, "integer är ett number");
}

// --- 1. Routes i koden ↔ operationer i specen -----------------------------------------

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return entry.name === "route.ts" ? [full] : [];
  });
}

const codeOps = new Set<string>();
for (const file of walk(API_DIR)) {
  const rel = relative(API_DIR, file).split(sep).slice(0, -1);
  const path = `/api/v1/${rel.map((seg) => seg.replace(/^\[(.+)\]$/, "{$1}")).join("/")}`;
  const source = readFileSync(file, "utf8");
  const exported = [...source.matchAll(/export\s+(?:async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)\b|export\s+const\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map(
    (m) => (m[1] ?? m[2]).toLowerCase(),
  );
  check(exported.length > 0, `${relative(ROOT, file)}: hittade ingen exporterad metod`);
  for (const method of exported) codeOps.add(`${method.toUpperCase()} ${path}`);
}

const paths = spec.paths as Obj;
const specOps = new Set<string>();
for (const [path, item] of Object.entries(paths)) {
  for (const method of METHODS) if ((item as Obj)[method]) specOps.add(`${method.toUpperCase()} ${path}`);
}

for (const op of codeOps) check(specOps.has(op), `route saknas i public/openapi.json: ${op}`);
for (const op of specOps) check(codeOps.has(op), `operation i public/openapi.json utan route under app/api/v1: ${op}`);

// --- 2. Specen hänger ihop ------------------------------------------------------

check(spec.openapi === "3.1.0", "openapi ska vara 3.1.0");
function collectRefs(node: Json, out: string[] = []): string[] {
  if (Array.isArray(node)) node.forEach((n) => collectRefs(n, out));
  else if (node && typeof node === "object") {
    for (const [k, v] of Object.entries(node)) {
      if (k === "$ref" && typeof v === "string") out.push(v);
      else collectRefs(v, out);
    }
  }
  return out;
}
for (const ref of new Set(collectRefs(spec))) {
  try {
    resolve(ref);
  } catch (err) {
    failures.push((err as Error).message);
  }
}

const operationIds = new Set<string>();
const globalSecurity = JSON.stringify(spec.security ?? []);
for (const [path, item] of Object.entries(paths)) {
  for (const method of METHODS) {
    const op = (item as Obj)[method] as Obj | undefined;
    if (!op) continue;
    const label = `${method.toUpperCase()} ${path}`;
    const id = op.operationId as string;
    check(Boolean(id) && !operationIds.has(id), `${label}: operationId saknas eller är dubblerad (${id})`);
    operationIds.add(id);
    check(globalSecurity.includes("ApiKey") || JSON.stringify(op.security ?? []).includes("ApiKey"), `${label}: kräver inte x-api-key`);
    const responses = (op.responses ?? {}) as Obj;
    check("401" in responses, `${label}: saknar 401`);
    check(Object.keys(responses).some((s) => /^2\d\d$/.test(s)), `${label}: saknar 2xx-svar`);
    const declared = new Set(
      ((op.parameters ?? []) as Json[]).map((p) => deref(p) as Obj).filter((p) => p.in === "path").map((p) => p.name as string),
    );
    for (const [, name] of path.matchAll(/\{([^}]+)\}/g)) check(declared.has(name), `${label}: sökvägsparametern {${name}} är inte deklarerad`);
    for (const name of declared) check(path.includes(`{${name}}`), `${label}: parametern ${name} finns inte i sökvägen`);
  }
}

// --- 3. Exemplen validerar mot sina scheman -------------------------------------

let exampleCount = 0;
function checkMedia(label: string, contentNode: Json) {
  const content = deref(contentNode) as Obj | null;
  if (!content) return;
  for (const [mediaType, mediaNode] of Object.entries(content)) {
    const media = mediaNode as Obj;
    if (!media.schema) continue;
    const examples = (media.examples ?? {}) as Obj;
    for (const [name, exNode] of Object.entries(examples)) {
      const exampleValue = (deref(exNode) as Obj).value;
      exampleCount++;
      const errors = validate(media.schema, exampleValue);
      check(errors.length === 0, `${label} ${mediaType} exempel "${name}": ${errors.slice(0, 3).join("; ")}`);
    }
  }
}
for (const [path, item] of Object.entries(paths)) {
  for (const method of METHODS) {
    const op = (item as Obj)[method] as Obj | undefined;
    if (!op) continue;
    const label = `${method.toUpperCase()} ${path}`;
    if (op.requestBody) checkMedia(`${label} request`, (deref(op.requestBody) as Obj).content);
    for (const [status, respNode] of Object.entries((op.responses ?? {}) as Obj)) {
      const resp = deref(respNode) as Obj;
      if (resp.content) checkMedia(`${label} ${status}`, resp.content);
    }
  }
}
check(exampleCount >= 20, `för få exempel validerade (${exampleCount})`);

// --- 4. Golden-svaren validerar mot schemat för sin route --------------------------

const templates = [...specOps].map((op) => {
  const [method, path] = op.split(" ");
  return { method: method.toLowerCase(), path, parts: path.split("/") };
});

/** "sites/[slug]/collections/team?limit=1" → GET-operationen vars mall matchar (literala segment först). */
function findOperation(key: string): { label: string; op: Obj } | null {
  const parts = `/api/v1/${key.split("?")[0]}`.split("/");
  const candidates = templates
    .filter((t) => t.method === "get" && t.parts.length === parts.length)
    .filter((t) => t.parts.every((seg, i) => seg === parts[i] || /^\{.+\}$/.test(seg)))
    .sort((a, b) => b.parts.filter((s) => !s.startsWith("{")).length - a.parts.filter((s) => !s.startsWith("{")).length);
  const best = candidates[0];
  if (!best) return null;
  return { label: `GET ${best.path}`, op: (paths[best.path] as Obj).get as Obj };
}

let goldenCount = 0;
for (const file of readdirSync(join(ROOT, "scripts/fixtures")).filter((f) => /golden.*\.json$/.test(f))) {
  const golden = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures", file), "utf8")) as Record<string, { status: number; body: string }>;
  for (const [key, snap] of Object.entries(golden)) {
    const found = findOperation(key);
    check(found !== null, `${file} "${key}": ingen operation i specen matchar`);
    if (!found) continue;
    const responses = found.op.responses as Obj;
    const respNode = responses[String(snap.status)];
    check(respNode !== undefined, `${file} "${key}": ${found.label} beskriver inte status ${snap.status}`);
    if (respNode === undefined) continue;
    const media = ((deref(respNode) as Obj).content as Obj | undefined)?.["application/json"] as Obj | undefined;
    check(Boolean(media?.schema), `${file} "${key}": ${found.label} ${snap.status} saknar JSON-schema`);
    if (!media?.schema) continue;
    const errors = validate(media.schema, JSON.parse(snap.body) as Json);
    goldenCount++;
    check(errors.length === 0, `${file} "${key}" mot ${found.label} ${snap.status}: ${errors.slice(0, 5).join("; ")}`);
  }
}
check(goldenCount >= 10, `för få golden-svar validerade (${goldenCount})`);

// --- resultat -------------------------------------------------------------------

if (failures.length > 0) {
  console.error(`openapi: ${failures.length} fel\n${failures.map((f) => `  ✘ ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(
  `openapi: ${codeOps.size} operationer i app/api/v1 = specen, ${exampleCount} exempel och ${goldenCount} golden-svar validerade`,
);
