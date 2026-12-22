/**
 * Skriver public/openapi.json (OpenAPI 3.1 för det publika API:t under app/api/v1).
 *
 *   npm run openapi            skriv filen
 *   npm run openapi -- --check  exit 1 om filen inte är vad skriptet skulle skriva
 *
 * Scheman och statuskoder är skrivna för hand efter route-filerna och
 * app/api/v1/_lib/*. Exemplen kommer ur scripts/fixtures/*golden*.json och
 * språkexemplen på /docs (CONTENT_EN_RESPONSE, ENTRY_EN_RESPONSE i
 * app/(sv)/docs/page.tsx). `npm run test:openapi` kontrollerar att specen
 * täcker exakt de routes som finns och att golden-svaren validerar.
 * Ändra här, inte i JSON-filen.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const CHECK = process.argv.includes("--check");
const g1 = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/i18n-api-golden.json"), "utf8"));
const g2 = JSON.parse(readFileSync(join(ROOT, "scripts/fixtures/i18n-collections-golden.json"), "utf8"));
const gold = (g, k) => JSON.parse(g[k].body);
// Språkexemplen på /docs (från i18n-testerna) — samma text som sidan visar.
const docsSrc = readFileSync(join(ROOT, "app/(sv)/docs/page.tsx"), "utf8");
const docsExample = (name) => JSON.parse(docsSrc.match(new RegExp(`const ${name} = \`([\\s\\S]*?)\`;`))[1]);

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const nullable = (type, extra = {}) => ({ type: [type, "null"], ...extra });
const obj = (properties, required = Object.keys(properties), extra = {}) => ({
  type: "object",
  properties,
  required,
  additionalProperties: false,
  ...extra,
});
const str = (description, extra = {}) => ({ type: "string", ...(description ? { description } : {}), ...extra });

const localeProps = {
  locale: str("The language of the response. Only present when `?locale=` was sent."),
  locales: { type: "array", items: { type: "string" }, description: "All languages of the site. Only with `?locale=`." },
  defaultLocale: str("The site's default language. Only with `?locale=`."),
};
const fallbackProps = {
  fallback: { type: "boolean", description: "Only with `?locale=` for a non-default language: true when at least one field fell back to the default language." },
  fallbackFields: { type: "array", items: { type: "string" }, description: "Only with `?locale=` for a non-default language: the fields that fell back to the default language." },
};

const fieldTypes = ["text", "richtext", "image", "number", "boolean", "date", "select", "url"];

const schemas = {
  Error: obj({ error: str("Description of the error, in Swedish.") }, ["error"], {
    description: "Generic error. `error` is a Swedish message that can be logged or, for 429 on quote requests, shown to the visitor.",
  }),
  LocaleError: obj(
    { error: str("Swedish message that lists the site's languages."), code: { type: "string", const: "locale_unknown" } },
    ["error", "code"],
    { description: "`?locale=` is not a valid language code or a language the site does not have." },
  ),
  PreviewInvalid: obj(
    { error: str(), code: { type: "string", const: "preview_invalid" } },
    ["error", "code"],
    { description: "The `x-sitecms-preview` token is wrong, expired or belongs to another site. Show normal content instead." },
  ),
  SchemaInvalid: obj(
    { error: str(), issues: { type: "array", items: { type: "string" }, description: "One Swedish line per problem, with the JSON path." } },
    ["error", "issues"],
  ),
  QuoteValidationError: obj(
    {
      error: { type: "string", const: "Valideringsfel." },
      fields: { type: "object", additionalProperties: { type: "string" }, description: "Field name → Swedish message." },
    },
    ["error", "fields"],
  ),
  Site: obj({ name: str(), domain: nullable("string") }),
  Block: obj(
    {
      key: str("Field key, e.g. `hero.title`."),
      type: { type: "string", enum: ["text", "richtext", "image"] },
      value: nullable("string", { description: "Text, Markdown (richtext) or image URL." }),
      alt: nullable("string", { description: "Image description (image blocks), otherwise null." }),
      html: nullable("string", { description: "`value` rendered from Markdown (richtext blocks), otherwise null." }),
      label: nullable("string"),
      help: nullable("string"),
      fallback: fallbackProps.fallback,
    },
    ["key", "type", "value", "alt", "html", "label", "help"],
  ),
  Page: obj({
    slug: str(),
    title: str(),
    description: nullable("string"),
    blocks: { type: "array", items: ref("Block") },
  }),
  Service: obj(
    { title: str(), description: nullable("string"), price: nullable("string"), ...fallbackProps },
    ["title", "description", "price"],
  ),
  Seo: obj(
    { pageSlug: str(), title: nullable("string"), description: nullable("string"), ogImage: nullable("string"), ...fallbackProps },
    ["pageSlug", "title", "description", "ogImage"],
  ),
  Content: obj(
    {
      site: ref("Site"),
      pages: { type: "array", items: ref("Page") },
      services: { type: "array", items: ref("Service"), description: "Visible services in order." },
      seo: { type: "array", items: ref("Seo") },
      preview: { type: "boolean", const: true, description: "Only present in live preview (`x-sitecms-preview`)." },
      ...localeProps,
    },
    ["site", "pages", "services", "seo"],
  ),
  PostSummary: obj(
    {
      slug: str(),
      title: str(),
      excerpt: nullable("string"),
      coverImage: nullable("string"),
      coverImageAlt: nullable("string"),
      publishedAt: nullable("string", { format: "date-time" }),
      ...fallbackProps,
    },
    ["slug", "title", "excerpt", "coverImage", "coverImageAlt", "publishedAt"],
  ),
  Post: obj(
    {
      slug: str(),
      title: str(),
      excerpt: nullable("string"),
      body: nullable("string", { description: "Markdown." }),
      bodyHtml: nullable("string", { description: "`body` rendered as HTML." }),
      coverImage: nullable("string"),
      coverImageAlt: nullable("string"),
      publishedAt: nullable("string", { format: "date-time" }),
      ...fallbackProps,
    },
    ["slug", "title", "excerpt", "body", "bodyHtml", "coverImage", "coverImageAlt", "publishedAt"],
  ),
  PostList: obj({ posts: { type: "array", items: ref("PostSummary") }, ...localeProps }, ["posts"]),
  PostResponse: obj({ post: ref("Post"), ...localeProps }, ["post"]),
  SelectOption: obj({ value: str(), label: str() }),
  CollectionField: obj(
    {
      key: str(),
      type: { type: "string", enum: fieldTypes },
      label: nullable("string"),
      help: nullable("string"),
      required: { type: "boolean" },
      options: { type: "array", items: ref("SelectOption"), description: "Only for `select` fields." },
    },
    ["key", "type", "label", "help", "required"],
  ),
  Collection: obj({
    key: str(),
    label: str(),
    singular: str(),
    description: nullable("string"),
    titleField: str(),
    slug: { type: "boolean", description: "Entries have a slug." },
    sortable: { type: "boolean", description: "Entries are ordered manually in the panel." },
    fields: { type: "array", items: ref("CollectionField") },
  }),
  CollectionSummary: obj({
    key: str(),
    label: str(),
    singular: str(),
    description: nullable("string"),
    titleField: str(),
    slug: { type: "boolean" },
    sortable: { type: "boolean" },
    fields: { type: "array", items: ref("CollectionField") },
    entryCount: { type: "integer", minimum: 0, description: "Number of published entries." },
  }),
  FieldValue: {
    description: "A field value: string (text, date, select, url), number, boolean, `{ value, html }` (richtext), `{ value, alt }` (image) or null when empty.",
    anyOf: [
      { type: "string" },
      { type: "number" },
      { type: "boolean" },
      { type: "null" },
      obj({ value: str(), html: str() }),
      obj({ value: str(), alt: nullable("string") }),
    ],
  },
  Entry: obj(
    {
      id: str(null, { format: "uuid" }),
      slug: nullable("string"),
      title: str(),
      sortOrder: { type: "integer" },
      publishedAt: nullable("string", { format: "date-time" }),
      updatedAt: str(null, { format: "date-time" }),
      data: { type: "object", additionalProperties: ref("FieldValue"), description: "Field key → value. Every visible field is present." },
      ...fallbackProps,
    },
    ["id", "slug", "title", "sortOrder", "publishedAt", "updatedAt", "data"],
  ),
  CollectionList: obj({ collections: { type: "array", items: ref("CollectionSummary") }, ...localeProps }, ["collections"]),
  EntryList: obj(
    {
      collection: ref("Collection"),
      entries: { type: "array", items: ref("Entry") },
      total: { type: "integer", minimum: 0 },
      limit: { type: "integer", minimum: 1, maximum: 200 },
      offset: { type: "integer", minimum: 0 },
      ...localeProps,
    },
    ["collection", "entries", "total", "limit", "offset"],
  ),
  EntryResponse: obj({ collection: ref("Collection"), entry: ref("Entry"), ...localeProps }, ["collection", "entry"]),
  SchemaBlockDeclaration: {
    type: "object",
    properties: {
      key: str(null, { pattern: "^[a-zA-Z0-9][a-zA-Z0-9._-]*$", maxLength: 100 }),
      type: { type: "string", enum: ["text", "richtext", "image"], default: "text" },
      label: nullable("string", { maxLength: 200 }),
      help: nullable("string", { maxLength: 1000 }),
      default: nullable("string", { description: "Initial value for new or empty fields. Never overwrites content." }),
      defaultAlt: nullable("string", { maxLength: 1000 }),
    },
    required: ["key"],
  },
  SchemaPageDeclaration: {
    type: "object",
    properties: {
      slug: str(null, { pattern: "^[a-z0-9][a-z0-9._-]*$", maxLength: 100 }),
      title: str(null, { maxLength: 200 }),
      description: nullable("string", { maxLength: 1000 }),
      blocks: { type: "array", items: ref("SchemaBlockDeclaration"), maxItems: 200 },
    },
    required: ["slug", "title"],
  },
  CollectionFieldDeclaration: {
    type: "object",
    properties: {
      key: str(null, { pattern: "^[a-zA-Z][a-zA-Z0-9_-]*$", maxLength: 64 }),
      type: { type: "string", enum: fieldTypes },
      label: nullable("string"),
      help: nullable("string"),
      required: { type: "boolean" },
      options: {
        type: "array",
        description: "`select`: allowed values, as strings or `{ value, label }`.",
        items: { anyOf: [{ type: "string" }, ref("SelectOption")] },
      },
      min: nullable("number"),
      max: nullable("number"),
      integer: { type: "boolean" },
      maxLength: nullable("integer"),
      multiline: { type: "boolean" },
    },
    required: ["key", "type"],
  },
  CollectionDeclaration: {
    type: "object",
    properties: {
      key: str(null, { pattern: "^[a-z0-9][a-z0-9_-]*$", maxLength: 64 }),
      label: str(),
      singular: str(),
      description: nullable("string"),
      titleField: str("A `text` field that is the entry's title."),
      slug: { type: "boolean" },
      sortable: { type: "boolean" },
      fields: { type: "array", items: ref("CollectionFieldDeclaration"), maxItems: 30 },
    },
    required: ["key", "label", "titleField", "fields"],
  },
  SchemaDeclaration: {
    type: "object",
    description: "The site's pages and fields (version 1), plus custom content types (version 2). Unknown top-level fields are ignored.",
    properties: {
      version: { type: "integer", enum: [1, 2], default: 1 },
      pages: { type: "array", items: ref("SchemaPageDeclaration"), maxItems: 100 },
      prune: { type: "boolean", default: false, description: "Remove pages and fields that are not declared." },
      collections: { type: "array", items: ref("CollectionDeclaration"), maxItems: 20 },
      siteUrl: str("Optional public https address of the site. Sets the revalidate URL if the site has none."),
    },
    required: ["pages"],
  },
  CurrentSchemaField: obj(
    {
      key: str(),
      type: { type: "string", enum: fieldTypes },
      label: nullable("string"),
      help: nullable("string"),
      required: { type: "boolean" },
      options: { type: "array", items: ref("SelectOption") },
      min: nullable("number"),
      max: nullable("number"),
      integer: { type: "boolean" },
      maxLength: nullable("integer"),
      multiline: { type: "boolean" },
      hidden: { type: "boolean", description: "The field is no longer declared; its data is kept." },
    },
    ["key", "type", "label", "help", "required"],
  ),
  CurrentSchema: obj({
    version: { type: "integer", const: 1 },
    pages: {
      type: "array",
      items: obj({
        slug: str(),
        title: str(),
        description: nullable("string"),
        blocks: {
          type: "array",
          items: obj({
            key: str(),
            type: { type: "string", enum: ["text", "richtext", "image"] },
            label: nullable("string"),
            help: nullable("string"),
            hasValue: { type: "boolean" },
          }),
        },
      }),
    },
    lastSchemaSyncAt: nullable("string", { format: "date-time" }),
    collections: {
      type: "array",
      items: obj({
        key: str(),
        label: str(),
        singular: str(),
        description: nullable("string"),
        titleField: str(),
        slug: { type: "boolean" },
        sortable: { type: "boolean" },
        fields: { type: "array", items: ref("CurrentSchemaField") },
        entryCount: { type: "integer", minimum: 0 },
      }),
    },
  }),
  Counts: obj({ pages: { type: "integer" }, blocks: { type: "integer" } }),
  CollectionSyncReport: obj({
    created: { type: "integer" },
    updated: { type: "integer" },
    pruned: obj({ collections: { type: "integer" }, fields: { type: "integer" } }),
    orphans: { type: "array", items: obj({ collection: str(), field: str() }) },
    orphanCollections: { type: "array", items: { type: "string" } },
  }),
  SchemaSyncReport: obj(
    {
      ok: { type: "boolean", const: true },
      created: ref("Counts"),
      updated: ref("Counts"),
      orphans: { type: "array", items: obj({ pageSlug: str(), key: str() }) },
      orphanPages: { type: "array", items: { type: "string" } },
      pruned: ref("Counts"),
      syncedAt: str(null, { format: "date-time" }),
      collections: ref("CollectionSyncReport"),
      revalidateUrl: nullable("string", { description: "The site's revalidate URL, masked unless it is the standard path." }),
    },
    ["ok", "created", "updated", "orphans", "orphanPages", "pruned", "syncedAt", "revalidateUrl"],
  ),
  SchemaSyncLocked: obj(
    {
      ok: { type: "boolean", const: true },
      locked: { type: "boolean", const: true },
      message: str(),
      created: ref("Counts"),
      updated: ref("Counts"),
      pruned: ref("Counts"),
      orphans: { type: "array", maxItems: 0 },
      collections: ref("CollectionSyncReport"),
    },
    ["ok", "locked", "message", "created", "updated", "pruned", "orphans"],
    { description: "The account that owns the site has no active subscription: nothing was synced, but the response is 200 so the site's build does not fail." },
  ),
  Health: obj({
    ok: { type: "boolean", const: true },
    site: obj({ name: str(), slug: str() }),
    pages: { type: "integer", minimum: 0 },
    lastSchemaSyncAt: nullable("string", { format: "date-time" }),
    revalidateUrl: nullable("string", { description: "Masked: a deploy hook is shown as `<origin>/••••`." }),
    webhook: obj({
      configured: { type: "boolean" },
      lastStatus: { type: ["string", "null"], enum: ["ok", "failed", null] },
      lastAt: nullable("string", { format: "date-time" }),
      lastError: nullable("string"),
    }),
  }),
  PreviewSession: obj({
    ok: { type: "boolean", const: true },
    expiresAt: str(null, { format: "date-time" }),
    panelOrigin: str("The origin the site should accept postMessage from."),
  }),
  PageviewEvents: obj({
    events: {
      type: "array",
      minItems: 1,
      maxItems: 20,
      items: obj(
        {
          p: str("Path, at most 2048 characters.", { minLength: 1, maxLength: 2048 }),
          r: nullable("string", { description: "Referrer." }),
          q: nullable("string", { description: "Query string (utm_*)." }),
          ua: nullable("string", { description: "User agent. Used for bot filtering and the daily visitor hash, never stored." }),
          ip: nullable("string", { description: "Visitor IP. Only used for the daily visitor hash, never stored." }),
          c: nullable("string", { description: "Country code, e.g. from x-vercel-ip-country." }),
          t: nullable("number", { description: "Client time in ms. Ignored: the day is the server's UTC day." }),
        },
        ["p"],
      ),
    },
  }),
  QuoteAttachment: obj({
    url: str("https URL from the upload endpoint.", { maxLength: 2048 }),
    name: str(null, { maxLength: 200 }),
    contentType: str(),
    size: { type: "integer", minimum: 0 },
  }),
  QuoteRequest: {
    type: "object",
    properties: {
      name: str(null, { minLength: 2, maxLength: 100 }),
      company: nullable("string", { maxLength: 100 }),
      phone: str("A Swedish phone number."),
      email: str(null, { format: "email", maxLength: 200 }),
      jobType: str(null, { maxLength: 100 }),
      machine: nullable("string", { maxLength: 100 }),
      location: nullable("string", { maxLength: 100 }),
      desiredStart: nullable("string", { format: "date", description: "YYYY-MM-DD, not in the past." }),
      description: str(null, { minLength: 10, maxLength: 3000 }),
      consent: { description: "Must be true (or \"true\"/\"on\").", anyOf: [{ type: "boolean", const: true }, { type: "string", enum: ["true", "on"] }] },
      customerType: { type: ["string", "null"], enum: ["privat", "foretag", null] },
      budget: nullable("string", { maxLength: 100 }),
      rot: { type: ["boolean", "string", "null"], description: "ROT deduction. Booleans or the usual form spellings." },
      postalCode: nullable("string", { maxLength: 10 }),
      source: nullable("string", { maxLength: 500 }),
      attachments: { type: ["array", "null"], maxItems: 10, items: ref("QuoteAttachment") },
      extra: { type: ["object", "null"], maxProperties: 20, additionalProperties: { type: "string", maxLength: 500 } },
      ipHash: str("Salted hash of the visitor's IP (hex, 16–128 characters). Enables the rate limit per sender.", { pattern: "^[a-f0-9]{16,128}$" }),
    },
    required: ["name", "phone", "email", "jobType", "description", "consent"],
  },
  QuoteRequestCreated: obj({
    id: str(null, { format: "uuid" }),
    emailStatus: { type: "string", enum: ["sent", "failed", "skipped"] },
  }),
};

// ---------------------------------------------------------------------------
// Exempel (golden-fixturerna och docs-sidans exempel, som kommer från koden)
// ---------------------------------------------------------------------------
const ex = {
  content: gold(g1, "site/content"),
  posts: gold(g1, "site/posts"),
  post: gold(g1, "site/posts/nytt-tak"),
  postMissing: gold(g1, "site/posts/utkast"),
  collections: gold(g2, "site/collections"),
  entries: gold(g2, "site/collections/team"),
  entry: gold(g2, "site/collections/team/anna"),
  collectionMissing: gold(g2, "site/collections/saknas"),
};

const jsonContent = (schema, examples) => ({
  "application/json": { schema, ...(examples ? { examples } : {}) },
});
const one = (value, summary) => ({ default: { ...(summary ? { summary } : {}), value } });
const resp = (description, schema, examples) => ({
  description,
  headers: { "Cache-Control": { $ref: "#/components/headers/CacheControl" } },
  content: jsonContent(schema, examples),
});
const anyOfRefs = (...names) => ({ anyOf: names.map(ref) });

const r401 = { $ref: "#/components/responses/Unauthorized" };
const r400locale = { $ref: "#/components/responses/LocaleUnknown" };

const components = {
  securitySchemes: {
    ApiKey: {
      type: "apiKey",
      in: "header",
      name: "x-api-key",
      description: "The site's API key, created under Integration in the panel. Use it server-side only: it gives read access to all published content and can sync the structure.",
    },
  },
  headers: {
    CacheControl: { description: "Responses are never cached by sitecms. Cache on your side.", schema: { type: "string", example: "private, no-store" } },
  },
  parameters: {
    Locale: {
      name: "locale",
      in: "query",
      required: false,
      description: "Language code, e.g. `en`. Returns the content in that language with field-level fallback to the default language, plus `locale`, `locales` and `defaultLocale` last in the body. Without the parameter (or empty) the response is exactly as without languages. Unknown language: 400 `locale_unknown`.",
      schema: { type: "string" },
    },
    Preview: {
      name: "x-sitecms-preview",
      in: "header",
      required: false,
      description: "Live preview token (sent by the panel to the site's preview route). Adds saved drafts and unsaved panel values and `\"preview\": true`. Invalid or expired: 401 `preview_invalid`.",
      schema: { type: "string" },
    },
    SiteSlug: { name: "slug", in: "path", required: true, description: "The site's slug (older addresses).", schema: { type: "string" } },
    PostSlug: { name: "postSlug", in: "path", required: true, schema: { type: "string" } },
    CollectionKey: { name: "key", in: "path", required: true, description: "The collection's key, e.g. `team`.", schema: { type: "string" } },
    SlugOrId: { name: "slugOrId", in: "path", required: true, description: "The entry's slug or id.", schema: { type: "string" } },
    Limit: { name: "limit", in: "query", required: false, description: "1–200 (higher values are capped at 200). Default 100.", schema: { type: "integer", minimum: 1, default: 100 } },
    Offset: { name: "offset", in: "query", required: false, schema: { type: "integer", minimum: 0, default: 0 } },
  },
  responses: {
    Unauthorized: resp("The `x-api-key` header is missing, or the key is unknown (with the slug addresses: belongs to another site).", ref("Error"), one({ error: "Ogiltig API-nyckel." })),
    LocaleUnknown: resp("Unknown language in `?locale=`.", ref("LocaleError"), one({ error: "Språket \"de\" finns inte på sajten. Sajtens språk: sv, en.", code: "locale_unknown" })),
    SiteNotFound: resp("No site with that slug (only the older slug addresses).", ref("Error"), one({ error: "Sajten hittades inte." })),
  },
  schemas,
};

// ---------------------------------------------------------------------------
// Operationer (en definition, två sökvägar: /site och /sites/{slug})
// ---------------------------------------------------------------------------
const ops = [
  {
    path: "/content",
    method: "get",
    id: "getContent",
    tag: "Content",
    summary: "Get all content",
    description: "The site's name, every page with its blocks in order, visible services and SEO per page. Richtext blocks carry ready `html`; image blocks carry `alt`. Only published content.",
    parameters: ["Locale", "Preview"],
    responses: {
      200: resp("All content.", ref("Content"), {
        default: { summary: "Without ?locale", value: ex.content },
        en: { summary: "?locale=en (fallback per field)", value: docsExample("CONTENT_EN_RESPONSE") },
      }),
      400: r400locale,
      401: resp("Missing or wrong key, or an invalid preview token.", anyOfRefs("Error", "PreviewInvalid"), {
        key: { value: { error: "Ogiltig API-nyckel." } },
        preview: { value: { error: "Förhandsgranskningen har gått ut. Öppna den igen i sitecms.", code: "preview_invalid" } },
      }),
    },
  },
  {
    path: "/posts",
    method: "get",
    id: "listPosts",
    tag: "Posts",
    summary: "List posts",
    description: "Published posts, newest first, without the body (for listing pages).",
    parameters: ["Locale"],
    responses: { 200: resp("Published posts.", ref("PostList"), one(ex.posts)), 400: r400locale, 401: r401 },
  },
  {
    path: "/posts/{postSlug}",
    method: "get",
    id: "getPost",
    tag: "Posts",
    summary: "Get a post",
    description: "One published post with the Markdown `body` and rendered `bodyHtml`. Drafts are not visible.",
    parameters: ["PostSlug", "Locale"],
    responses: {
      200: resp("The post.", ref("PostResponse"), one(ex.post)),
      400: r400locale,
      401: r401,
      404: resp("No published post with that slug.", ref("Error"), one(ex.postMissing)),
    },
  },
  {
    path: "/collections",
    method: "get",
    id: "listCollections",
    tag: "Collections",
    summary: "List collections",
    description: "The site's custom content types with their fields and the number of published entries.",
    parameters: ["Locale"],
    responses: { 200: resp("Collections.", ref("CollectionList"), one(ex.collections)), 400: r400locale, 401: r401 },
  },
  {
    path: "/collections/{key}",
    method: "get",
    id: "listEntries",
    tag: "Collections",
    summary: "List entries in a collection",
    description: "Published entries, in manual order for sortable collections, otherwise newest first. Hidden fields are not sent.",
    parameters: ["CollectionKey", "Limit", "Offset", "Locale"],
    responses: {
      200: resp("Entries.", ref("EntryList"), one(ex.entries)),
      400: resp("Invalid `limit`/`offset`, or unknown language.", anyOfRefs("Error", "LocaleError"), {
        limit: { value: { error: "limit måste vara ett heltal mellan 1 och 200." } },
        locale: { value: { error: "Språket \"de\" finns inte på sajten. Sajtens språk: sv, en.", code: "locale_unknown" } },
      }),
      401: r401,
      404: resp("Unknown collection.", ref("Error"), one(ex.collectionMissing)),
    },
  },
  {
    path: "/collections/{key}/{slugOrId}",
    method: "get",
    id: "getEntry",
    tag: "Collections",
    summary: "Get an entry",
    description: "One published entry, by slug or id.",
    parameters: ["CollectionKey", "SlugOrId", "Locale"],
    responses: {
      200: resp("The entry.", ref("EntryResponse"), {
        default: { summary: "Without ?locale", value: ex.entry },
        en: { summary: "?locale=en", value: docsExample("ENTRY_EN_RESPONSE") },
      }),
      400: r400locale,
      401: r401,
      404: resp("Unknown collection, or no published entry.", ref("Error"), {
        collection: { value: ex.collectionMissing },
        entry: { value: { error: "Posten hittades inte." } },
      }),
    },
  },
  {
    path: "/schema",
    method: "get",
    id: "getSchema",
    tag: "Schema",
    summary: "Get the current structure",
    description: "The pages, fields and collections as they are stored, in the same format as the declaration but without `default` and with `hasValue` per field. Useful for diffing against your config.",
    parameters: [],
    responses: {
      200: resp("The current structure.", ref("CurrentSchema"), one({
        version: 1,
        pages: [{ slug: "om-oss", title: "Om oss", description: null, blocks: [{ key: "intro.title", type: "text", label: "Rubrik", help: null, hasValue: true }] }],
        lastSchemaSyncAt: "2026-12-01T09:14:03.000Z",
        collections: [{
          key: "medarbetare", label: "Medarbetare", singular: "Medarbetare", description: "Visas på /om-oss", titleField: "namn", slug: true, sortable: true,
          fields: [{ key: "namn", help: null, type: "text", label: "Namn", required: true, maxLength: 80, multiline: false }],
          entryCount: 3,
        }],
      })),
      401: r401,
    },
  },
  {
    path: "/schema",
    method: "post",
    id: "syncSchema",
    tag: "Schema",
    summary: "Sync the structure",
    description: "Declares the site's pages and fields (and collections in version 2). Creates what is missing and updates labels and order. Content is never overwritten. `sitecms-<framework> sync` calls this at build time. Max 2 MB.",
    parameters: [],
    requestBody: {
      required: true,
      content: jsonContent(ref("SchemaDeclaration"), one({
        version: 1,
        pages: [{
          slug: "home", title: "Startsida", description: "Det besökaren ser först.",
          blocks: [
            { key: "hero.title", type: "text", label: "Rubrik", help: "Max 60 tecken", default: "Välkommen" },
            { key: "intro.body", type: "richtext", label: "Ingress" },
          ],
        }],
        prune: false,
      })),
    },
    responses: {
      200: resp("Synced (or, for a locked account, not synced but still 200).", anyOfRefs("SchemaSyncReport", "SchemaSyncLocked"), one({
        ok: true,
        created: { pages: 0, blocks: 1 },
        updated: { pages: 1, blocks: 0 },
        orphans: [{ pageSlug: "om-oss", key: "gammal.rubrik" }],
        orphanPages: [],
        pruned: { pages: 0, blocks: 0 },
        syncedAt: "2026-12-01T09:14:03.000Z",
        collections: { created: 1, updated: 0, pruned: { collections: 0, fields: 0 }, orphans: [], orphanCollections: [] },
        revalidateUrl: "https://jjbygg.se/api/sitecms/revalidate",
      })),
      400: resp("The declaration is invalid, or the body is not JSON.", anyOfRefs("SchemaInvalid", "Error"), one({
        error: "Schemat är ogiltigt.",
        issues: ["pages[0].blocks[1].type: \"video\" stöds inte – använd text, richtext, image."],
      })),
      401: r401,
      404: resp("The site was removed during the sync.", ref("Error")),
      409: resp("Another sync for the site was running. Try again.", ref("Error"), one({ error: "En annan schema-sync för sajten pågick samtidigt. Försök igen." })),
      413: resp("The body is larger than 2 MB.", ref("Error")),
      500: resp("Could not save. Nothing was changed.", ref("Error"), one({ error: "Kunde inte spara strukturen. Inget ändrades – försök igen." })),
    },
  },
  {
    path: "/health",
    method: "get",
    id: "getHealth",
    tag: "Site",
    summary: "Check the connection",
    description: "Confirms that the key belongs to a site, and reports pages, last schema sync and the status of the last webhook.",
    parameters: [],
    responses: {
      200: resp("The key works.", ref("Health"), one({
        ok: true,
        site: { name: "JJ Bygg", slug: "jjbygg" },
        pages: 4,
        lastSchemaSyncAt: "2026-10-18T09:14:03.000Z",
        revalidateUrl: "https://jjbygg.se/api/sitecms/revalidate",
        webhook: { configured: true, lastStatus: "ok", lastAt: "2026-10-20T14:02:11.000Z", lastError: null },
      })),
      401: r401,
    },
  },
  {
    path: "/preview",
    method: "get",
    id: "verifyPreview",
    tag: "Site",
    summary: "Verify a live preview token",
    description: "Used by the site's preview route before it turns on draft mode.",
    parameters: [{ ...components.parameters.Preview, required: true }],
    responses: {
      200: resp("The token is valid.", ref("PreviewSession"), one({ ok: true, expiresAt: "2026-10-21T16:42:00.000Z", panelOrigin: "https://sitecms.se" })),
      401: resp("Missing or wrong key, or an invalid preview token.", anyOfRefs("Error", "PreviewInvalid"), one({ error: "Förhandsgranskningen har gått ut. Öppna den igen i sitecms.", code: "preview_invalid" })),
    },
  },
  {
    path: "/events",
    method: "post",
    id: "recordPageviews",
    tag: "Traffic",
    summary: "Record page views",
    description: "Server-to-server from the site's analytics route. Bots are filtered out; IP and user agent are only used for a daily visitor hash and are never stored. Max 20 events and 4 kB per request, 600 events per minute and site.",
    parameters: [],
    requestBody: {
      required: true,
      content: jsonContent(ref("PageviewEvents"), one({ events: [{ p: "/tjanster", r: "https://www.google.com/", ua: "Mozilla/5.0 …", ip: "203.0.113.7", c: "SE" }] })),
    },
    responses: {
      204: { description: "Recorded (also when everything was filtered out).", headers: { "Cache-Control": { $ref: "#/components/headers/CacheControl" } } },
      400: resp("Invalid body.", ref("Error"), one({ error: "events måste vara en lista med minst ett event." })),
      401: r401,
      413: resp("The body is larger than 4 kB.", ref("Error")),
      429: resp("More than 600 events per minute for the site.", ref("Error")),
    },
  },
  {
    path: "/quote-requests",
    method: "post",
    id: "createQuoteRequest",
    tag: "Quote requests",
    summary: "Send a quote request",
    description: "Server-to-server from the site's quote form. Every field is validated again, the request is stored and the company and the customer are e-mailed. Rate limit: 5 per hour and `ipHash`.",
    parameters: [],
    requestBody: {
      required: true,
      content: jsonContent(ref("QuoteRequest"), one({
        name: "Anna Andersson", company: null, phone: "070-123 45 67", email: "anna@example.se", jobType: "Takbyte",
        machine: null, location: "Luleå", desiredStart: "2026-11-15",
        description: "Byta tak på villa, ca 120 kvm. Befintligt tegeltak från 1978.", consent: true,
        customerType: "privat", budget: "100 000–200 000 kr", rot: true, postalCode: "972 31",
        source: "referrer=https://www.google.com/ sida=/offert utm_source=google",
        attachments: [{ url: "https://example.public.blob.vercel-storage.com/quotes/tomt.jpg", name: "tomt.jpg", contentType: "image/jpeg", size: 182331 }],
        extra: { takyta: "120 kvm", "antal-vaningar": "2" },
        ipHash: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      })),
    },
    responses: {
      201: {
        description: "Stored. `emailStatus` says whether the e-mails went out; the request is stored either way.",
        headers: { "Cache-Control": { description: "no-store", schema: { type: "string", example: "no-store" } } },
        content: jsonContent(ref("QuoteRequestCreated"), one({ id: "7c1a2f0e-5b1d-4c62-9a8e-2f1d3c4b5a69", emailStatus: "sent" })),
      },
      400: resp("Invalid JSON or invalid fields.", anyOfRefs("QuoteValidationError", "Error"), one({
        error: "Valideringsfel.",
        fields: { phone: "Ange ett svenskt telefonnummer, t.ex. 070-123 45 67.", consent: "Du behöver godkänna att vi behandlar dina uppgifter." },
      })),
      401: r401,
      429: resp("Too many requests from the same `ipHash`. The Swedish message can be shown to the visitor.", ref("Error"), one({ error: "För många förfrågningar från samma adress. Försök igen om en stund eller ring oss." })),
    },
  },
  {
    path: "/quote-requests/attachments",
    method: "post",
    id: "uploadQuoteAttachment",
    tag: "Quote requests",
    summary: "Upload an attachment",
    description: "Uploads one file (JPG, PNG, WEBP, HEIC or PDF, max 10 MB) before the quote request is sent. The response goes into `attachments` on the request. Rate limit: 30 per hour and `ipHash`, 200 per hour per site without it.",
    parameters: [],
    requestBody: {
      required: true,
      content: {
        "multipart/form-data": {
          schema: {
            type: "object",
            properties: {
              file: { type: "string", format: "binary" },
              ipHash: { type: "string", pattern: "^[a-f0-9]{16,128}$" },
            },
            required: ["file"],
          },
        },
      },
    },
    responses: {
      201: {
        description: "Uploaded.",
        headers: { "Cache-Control": { description: "no-store", schema: { type: "string", example: "no-store" } } },
        content: jsonContent(ref("QuoteAttachment"), one({ url: "https://example.public.blob.vercel-storage.com/quotes/tomt.jpg", name: "tomt.jpg", contentType: "image/jpeg", size: 182331 })),
      },
      400: resp("Missing, empty or unsupported file, or a type that does not match the content.", ref("Error"), one({ error: "Filtypen stöds inte. Använd JPG, PNG, WEBP, HEIC eller PDF." })),
      401: r401,
      413: resp("The file is larger than 10 MB.", ref("Error")),
      429: resp("Too many uploads.", ref("Error")),
      500: resp("The upload failed.", ref("Error")),
      503: resp("Attachments are not configured on the server.", ref("Error")),
    },
  },
];

const paths = {};
const add = (p, method, op) => {
  paths[p] ??= {};
  paths[p][method] = op;
};
// Delade svar i components.responses, så att /site och /sites/{slug} pekar på samma (ingen dubblering).
const cap = (s) => s[0].toUpperCase() + s.slice(1);
for (const op of ops) {
  for (const [status, value] of Object.entries(op.responses)) {
    if (value.$ref) continue;
    const name = `${cap(op.id)}${status}`;
    components.responses[name] = value;
    op.responses[status] = { $ref: `#/components/responses/${name}` };
  }
  if (op.requestBody) {
    const name = `${cap(op.id)}Body`;
    components.requestBodies ??= {};
    components.requestBodies[name] = op.requestBody;
    op.requestBody = { $ref: `#/components/requestBodies/${name}` };
  }
}
for (const op of ops) {
  const params = op.parameters.map((p) => (typeof p === "string" ? { $ref: `#/components/parameters/${p}` } : p));
  const base = {
    tags: [op.tag],
    summary: op.summary,
    description: op.description,
    ...(params.length ? { parameters: params } : {}),
    ...(op.requestBody ? { requestBody: op.requestBody } : {}),
  };
  add(`/api/v1/site${op.path}`, op.method, { operationId: op.id, ...base, responses: op.responses });
  add(`/api/v1/sites/{slug}${op.path}`, op.method, {
    operationId: `${op.id}BySlug`,
    ...base,
    tags: ["Older slug addresses"],
    description: `Older address with the site's slug. Same response as \`${op.method.toUpperCase()} /api/v1/site${op.path}\`, plus 404 for an unknown slug. Existing integrations keep working; new ones use the address without slug.`,
    deprecated: true,
    parameters: [{ $ref: "#/components/parameters/SiteSlug" }, ...params],
    responses: { ...op.responses, 404: op.responses[404] ?? { $ref: "#/components/responses/SiteNotFound" } },
  });
}

const spec = {
  openapi: "3.1.0",
  info: {
    title: "sitecms API",
    version: "1.0.0",
    summary: "Content API for sites connected to sitecms, a Swedish headless CMS run as a service.",
    description:
      "sitecms är ett svenskt headless CMS där företagare redigerar texter, bilder, nyheter, tjänster och priser på sin hemsida själva, och där utvecklaren kopplar sajten med ett npm-paket för Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript.\n\n" +
      "This is the key-based API the npm packages use. The site is identified by the `x-api-key` header. Only published content is returned. All responses are JSON (except `events`, which answers 204) with `Cache-Control: private, no-store`; cache on your side. Error messages are in Swedish. The editing panel is in Swedish and English. sitecms is a hosted service and cannot be self-hosted.\n\n" +
      "Documentation: https://sitecms.se/docs (Swedish). For AI assistants: https://sitecms.se/llms.txt",
    contact: { name: "sitecms", url: "https://sitecms.se", email: "info@oskarostlind.se" },
  },
  externalDocs: { description: "Developer documentation (Swedish)", url: "https://sitecms.se/docs#api" },
  servers: [{ url: "https://sitecms.se", description: "Production" }],
  security: [{ ApiKey: [] }],
  tags: [
    { name: "Content", description: "Pages, blocks, services and SEO." },
    { name: "Posts", description: "News and blog posts." },
    { name: "Collections", description: "Custom content types declared in the site's config." },
    { name: "Schema", description: "Declare and read the site's structure." },
    { name: "Site", description: "Connection check and live preview." },
    { name: "Traffic", description: "Cookie-free page view counting." },
    { name: "Quote requests", description: "Quote request forms on the site." },
    { name: "Older slug addresses", description: "`/api/v1/sites/{slug}/…`: older addresses with the site's slug, kept for existing integrations." },
  ],
  paths,
  components,
};

const OUT = join(ROOT, "public/openapi.json");
const text = `${JSON.stringify(spec, null, 2)}\n`;
if (CHECK) {
  let current = "";
  try {
    current = readFileSync(OUT, "utf8");
  } catch {}
  if (current !== text) {
    console.error("public/openapi.json är inte uppdaterad. Kör npm run openapi (ändra i scripts/openapi.mjs, inte i JSON-filen).");
    process.exit(1);
  }
  console.log("public/openapi.json är uppdaterad.");
} else {
  writeFileSync(OUT, text);
  console.log(`skrev public/openapi.json: ${Object.keys(paths).length} sökvägar`);
}
