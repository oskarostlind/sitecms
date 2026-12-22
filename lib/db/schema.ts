import {
  pgTable,
  uuid,
  text,
  boolean,
  integer,
  jsonb,
  timestamp,
  date,
  uniqueIndex,
  index,
  primaryKey,
  foreignKey,
  check,
  unique,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";
import type { PermissionSet } from "../permissions";
import type { UndoData } from "@/lib/undo-data";
import type { CollectionField, EntryData } from "@/lib/collections/types";
import type { Finding, LighthouseResult } from "@/lib/seo-score/types";
import { BILLING_INTERVALS, PLAN_IDS } from "../billing/plans";

/**
 * Multi-tenant CMS schema.
 * Every content table (pages, blocks, posts, services, seo_meta, media, api_keys)
 * is scoped by siteId so a single database can serve many customer sites.
 */

// ---------------------------------------------------------------------------
// sites
// ---------------------------------------------------------------------------
export const sites = pgTable("sites", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull(),
  domain: text("domain"),
  // Optional ISR/on-demand revalidation webhook for the site's frontend.
  revalidateUrl: text("revalidate_url"),
  revalidateSecret: text("revalidate_secret"),
  // Who created the site (null for sites seeded before self-service existed).
  createdByUserId: uuid("created_by_user_id"),
  // Last successful schema sync from the customer site (POST /api/v1/sites/[slug]/schema).
  lastSchemaSyncAt: timestamp("last_schema_sync_at", { withTimezone: true }),
  // Last connection check from the integration page: 'ok' | 'failed' | null.
  lastConnectionStatus: text("last_connection_status"),
  lastConnectionCheckedAt: timestamp("last_connection_checked_at", { withTimezone: true }),
  // Outcome of the latest revalidate webhook (content save or "Testa
  // anslutningen"): 'ok' | 'failed' | null (never sent). See lib/revalidate.ts.
  lastWebhookStatus: text("last_webhook_status"),
  lastWebhookAt: timestamp("last_webhook_at", { withTimezone: true }),
  // Short Swedish description of why the latest webhook failed (null when ok).
  lastWebhookError: text("last_webhook_error"),
  // Where new quote requests (offertförfrågningar) are e-mailed. Null = the
  // request is only stored and listed in the panel.
  notifyEmail: text("notify_email"),
  // Optional base URL for the live preview (e.g. a branch deploy). Null =
  // fall back to https://{domain}, then the revalidate URL's origin
  // (lib/preview.ts → previewBaseUrl). See docs/LIVE-PREVIEW.md.
  previewUrl: text("preview_url"),
  // Betalning (docs/BILLING.md): sajtens egen provperiodsgräns. Sätts första
  // gången sajten får en betalansvarig (dennes trial_ends_at) och ändras
  // aldrig — en provperiod kan inte förlängas genom att byta ägare.
  billingTrialEndsAt: timestamp("billing_trial_ends_at", { withTimezone: true }),
  // Utkastläge (docs/RELEASE-1.0.md fas 1): true = Spara skriver ett utkast som
  // publiceras separat. Av för befintliga sajter, på för nya (createSite).
  draftMode: boolean("draft_mode").notNull().default(false),
  // Flera språk (docs/RELEASE-1.0.md Fas 3, migration 0015). Standardspråkets
  // innehåll ligger i live-tabellerna; övriga språk i content_translations.
  // Regler (BCP-47, högst 10, standardspråket ingår): lib/i18n/locales.ts.
  defaultLocale: text("default_locale").notNull().default("sv"),
  locales: text("locales").array().notNull().default(sql`'{sv}'::text[]`),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("sites_slug_idx").on(table.slug),
]);

// ---------------------------------------------------------------------------
// users
// ---------------------------------------------------------------------------
export const roleEnumValues = ["admin", "customer"] as const;
export type Role = (typeof roleEnumValues)[number];

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull(),
  // Null until the user has chosen a password (invited users, Google-only accounts).
  passwordHash: text("password_hash"),
  name: text("name").notNull(),
  // 'admin' manages every tenant; 'customer' is scoped via memberships
  // (memberships.role decides owner vs editor per site).
  role: text("role", { enum: roleEnumValues }).notNull().default("customer"),
  // Set when the address has been confirmed (verification link, accepted invite, Google).
  emailVerifiedAt: timestamp("email_verified_at", { withTimezone: true }),
  // First-touch attribution captured on the visitor's first page view
  // (lib/attribution.ts): e.g. "google", "utm:linkedin", "direkt", "ref:example.com".
  signupSource: text("signup_source"),
  // The first public page the visitor landed on, e.g. "/guider/andra-text-pa-hemsidan".
  signupLanding: text("signup_landing"),
  // Panelens språk, "sv" eller "en" (lib/ui-lang.ts). Null = svenska.
  uiLang: text("ui_lang"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("users_email_idx").on(table.email),
  // drizzle-manual/0003 (registreringsstatistik) — deklareras så att `db:push` inte tar bort det.
  index("users_created_at_idx").on(table.createdAt),
]);

// ---------------------------------------------------------------------------
// site_roles (fas 4 — sajtens egna roller, docs/RELEASE-1.0.md)
// ---------------------------------------------------------------------------
/** Högst så här många egna roller per sajt. */
export const MAX_SITE_ROLES = 20;

export const siteRoles = pgTable("site_roles", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  // Normaliserat behörighetsobjekt (lib/permissions). Läs alltid via
  // parsePermissions — okända nycklar och ägarsaker ignoreras.
  permissions: jsonb("permissions").$type<PermissionSet>().notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("site_roles_site_name_idx").on(table.siteId, sql`lower(${table.name})`),
  // Mål för de sammansatta främmande nycklarna (custom_role_id, site_id) i
  // memberships/auth_tokens. En UNIQUE-constraint (inte ett index) så att den
  // skapas i CREATE TABLE före nycklarna även i `drizzle-kit export/push`.
  unique("site_roles_id_site_unique").on(table.id, table.siteId),
  check("site_roles_permissions_object", sql`jsonb_typeof(${table.permissions}) = 'object'`),
]);

// ---------------------------------------------------------------------------
// memberships (links a user to a site they may manage)
// ---------------------------------------------------------------------------
export const membershipRoleEnumValues = ["owner", "editor"] as const;
export type MembershipRole = (typeof membershipRoleEnumValues)[number];

export const memberships = pgTable("memberships", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  // 'owner' manages settings, integration, members and structure; 'editor' edits content.
  role: text("role", { enum: membershipRoleEnumValues }).notNull().default("editor"),
  // Fas 4: egen roll (bara när role = 'editor'). Null = fasta rollen gäller.
  // Sammansatt FK (custom_role_id, site_id) → site_roles(id, site_id) i
  // migration 0016: rollen måste tillhöra samma sajt, och en roll som
  // används går inte att radera.
  customRoleId: uuid("custom_role_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("memberships_user_site_idx").on(table.userId, table.siteId),
  foreignKey({
    name: "memberships_custom_role_site_fk",
    columns: [table.customRoleId, table.siteId],
    foreignColumns: [siteRoles.id, siteRoles.siteId],
  }),
  index("memberships_custom_role_idx").on(table.customRoleId),
  check("memberships_custom_role_editor_only", sql`${table.customRoleId} IS NULL OR ${table.role} = 'editor'`),
]);

// ---------------------------------------------------------------------------
// publish_requests (fas 4 — "Begär publicering")
// ---------------------------------------------------------------------------
/**
 * En medlem utan content.publish har bett om publicering av ett utkast.
 * Samma nyckel som content_drafts (fas 1); locale '' = standardspråket.
 * Raden tas bort när utkastet publiceras eller förkastas (integrationen).
 */
export const publishRequests = pgTable("publish_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  locale: text("locale").notNull().default(""),
  requestedBy: uuid("requested_by").references(() => users.id, { onDelete: "set null" }),
  requestedByEmail: text("requested_by_email").notNull(),
  requestedAt: timestamp("requested_at", { withTimezone: true }).notNull().defaultNow(),
  // Senaste mejlet till publicerare — högst ett per enhet och timme.
  lastNotifiedAt: timestamp("last_notified_at", { withTimezone: true }),
}, (table) => [
  uniqueIndex("publish_requests_entity_idx").on(table.siteId, table.entityType, table.entityId, table.locale),
]);

/**
 * "Begär publicering": mejlkvot per användare och sajt (granskningen, fynd 8,
 * drizzle-manual/0017). Fast fönster: `window_start` + `count`, uppräknat
 * atomiskt i lib/permissions/publish-request.ts.
 */
export const publishRequestQuota = pgTable("publish_request_quota", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
  count: integer("count").notNull().default(0),
}, (table) => [
  uniqueIndex("publish_request_quota_site_user_idx").on(table.siteId, table.userId),
]);

// ---------------------------------------------------------------------------
// pages
// ---------------------------------------------------------------------------
export const pages = pgTable("pages", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  // One line shown under the page title in the editor (from schema sync).
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("pages_site_slug_idx").on(table.siteId, table.slug),
]);

// ---------------------------------------------------------------------------
// blocks (key/value content blocks belonging to a page, e.g. 'hero.title')
// ---------------------------------------------------------------------------
export const blockTypeEnumValues = ["text", "richtext", "image"] as const;
export type BlockType = (typeof blockTypeEnumValues)[number];

export const blocks = pgTable("blocks", {
  id: uuid("id").primaryKey().defaultRandom(),
  pageId: uuid("page_id").notNull().references(() => pages.id, { onDelete: "cascade" }),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  type: text("type", { enum: blockTypeEnumValues }).notNull().default("text"),
  // For type 'image' this holds the media URL; otherwise plain/rich text content.
  value: text("value"),
  // Alt text for type 'image': what the picture shows, for screen readers and
  // search engines. Null/empty means the image is decorative.
  alt: text("alt"),
  // Editor label/help text, usually set by the customer site's schema sync.
  // Null falls back to components/admin/labels.ts.
  label: text("label"),
  help: text("help"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("blocks_page_key_idx").on(table.pageId, table.key),
]);

// ---------------------------------------------------------------------------
// posts
// ---------------------------------------------------------------------------
export const posts = pgTable("posts", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  slug: text("slug").notNull(),
  title: text("title").notNull(),
  excerpt: text("excerpt"),
  body: text("body"), // markdown
  coverImage: text("cover_image"),
  // Alt text for the cover image (accessibility + SEO).
  coverImageAlt: text("cover_image_alt"),
  published: boolean("published").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("posts_site_slug_idx").on(table.siteId, table.slug),
]);

// ---------------------------------------------------------------------------
// services
// ---------------------------------------------------------------------------
export const services = pgTable("services", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  price: text("price"),
  sortOrder: integer("sort_order").notNull().default(0),
  visible: boolean("visible").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// seo_meta
// ---------------------------------------------------------------------------
export const seoMeta = pgTable("seo_meta", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  pageSlug: text("page_slug").notNull(),
  title: text("title"),
  description: text("description"),
  ogImage: text("og_image"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("seo_meta_site_page_idx").on(table.siteId, table.pageSlug),
]);

// ---------------------------------------------------------------------------
// media
// ---------------------------------------------------------------------------
export const media = pgTable("media", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  url: text("url").notNull(),
  filename: text("filename").notNull(),
  contentType: text("content_type"),
  size: integer("size"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// api_keys
// ---------------------------------------------------------------------------
export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  // Klartexten lagras aldrig — bara SHA-256 för uppslag och de fyra sista
  // tecknen för att kunna känna igen nyckeln (se lib/api-keys.ts).
  keyHash: text("key_hash").notNull(),
  keyHint: text("key_hint").notNull(),
  name: text("name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("api_keys_key_hash_idx").on(table.keyHash),
]);

// ---------------------------------------------------------------------------
// auth_tokens (one-time links sent by e-mail: verify, reset, invite)
// ---------------------------------------------------------------------------
export const authTokenTypeEnumValues = ["verify", "reset", "invite"] as const;
export type AuthTokenType = (typeof authTokenTypeEnumValues)[number];

export const authTokens = pgTable("auth_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  // The raw token only ever lives in the e-mail link; we store its sha256.
  tokenHash: text("token_hash").notNull(),
  type: text("type", { enum: authTokenTypeEnumValues }).notNull(),
  // Target user (verify/reset) or invited user row (invite).
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  email: text("email").notNull(),
  // For invites: which site and which membership role is granted on accept.
  siteId: uuid("site_id").references(() => sites.id, { onDelete: "cascade" }),
  membershipRole: text("membership_role", { enum: membershipRoleEnumValues }),
  // Fas 4: egen roll som följer med vid accept (membershipRole är då 'editor').
  // Sammansatt FK mot site_roles(id, site_id) i migration 0016.
  customRoleId: uuid("custom_role_id"),
  invitedByUserId: uuid("invited_by_user_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("auth_tokens_hash_idx").on(table.tokenHash),
  // drizzle-manual/0002 — deklareras så att `db:push` inte tar bort det.
  index("auth_tokens_user_idx").on(table.userId),
  index("auth_tokens_custom_role_idx").on(table.customRoleId),
  foreignKey({
    name: "auth_tokens_custom_role_site_fk",
    columns: [table.customRoleId, table.siteId],
    foreignColumns: [siteRoles.id, siteRoles.siteId],
  }),
  check("auth_tokens_custom_role_editor_only", sql`${table.customRoleId} IS NULL OR ${table.membershipRole} = 'editor'`),
]);

// ---------------------------------------------------------------------------
// preview_sessions (live preview in the page editor, docs/LIVE-PREVIEW.md)
// ---------------------------------------------------------------------------
/** Unsaved block values shown only in a preview session. Replaced wholesale on every update. */
export type PreviewOverrides = {
  blocks: Record<string, { value: string; alt: string | null }>;
};

export const previewSessions = pgTable("preview_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  // sha256-hex of the raw token ("scp_…"). The raw token is never stored.
  tokenHash: text("token_hash").notNull(),
  // Origin the panel ran on when the session was created (from the request,
  // never from the client), e.g. https://sitecms.se or http://localhost:3000.
  panelOrigin: text("panel_origin").notNull(),
  overrides: jsonb("overrides").$type<PreviewOverrides>().notNull().default({ blocks: {} }),
  // now + 2 h, sliding on every setPreviewOverrides.
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("preview_sessions_token_hash_idx").on(table.tokenHash),
  index("preview_sessions_site_expires_idx").on(table.siteId, table.expiresAt),
]);

// ---------------------------------------------------------------------------
// content_drafts + content_revisions (docs/RELEASE-1.0.md fas 1, lib/content/)
// ---------------------------------------------------------------------------
export const contentEntityTypeValues = ["page", "post", "services", "seo", "entry"] as const;
export const contentRevisionKindValues = ["publish", "direct", "scheduled", "restore", "import"] as const;

/**
 * Ett opublicerat utkast per enhet och språk. `data` har samma form som
 * revisionens (lib/content/model.ts). `base_revision_id` = den revision
 * utkastet utgick från — publiceringen jämför den mot senaste revisionen.
 */
export const contentDrafts = pgTable("content_drafts", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  entityType: text("entity_type", { enum: contentEntityTypeValues }).notNull(),
  entityId: text("entity_id").notNull(),
  locale: text("locale").notNull().default(""),
  data: jsonb("data").$type<unknown>().notNull(),
  baseRevisionId: uuid("base_revision_id"),
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  // UTC. Publiceras av /api/cron/publish (QStash vid tiden, lib/qstash.ts) och lat publicering (lib/content/store.ts).
  scheduledAt: timestamp("scheduled_at", { withTimezone: true }),
  scheduledBy: uuid("scheduled_by").references(() => users.id, { onDelete: "set null" }),
  // Senaste content.draft_saved i aktivitetsloggen (högst en per enhet och 10 min).
  loggedAt: timestamp("logged_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("content_drafts_entity_idx").on(table.siteId, table.entityType, table.entityId, table.locale),
  // Lat publicering (hasDueDrafts per sajt) och cronen (publishDue, äldst först) — drizzle-manual/0013.
  index("content_drafts_site_scheduled_idx").on(table.siteId, table.scheduledAt).where(sql`${table.scheduledAt} IS NOT NULL`),
  index("content_drafts_scheduled_idx").on(table.scheduledAt).where(sql`${table.scheduledAt} IS NOT NULL`),
]);

/**
 * Ögonblicksbild av enhetens publicerade läge EFTER en händelse.
 * `parent_revision_id` = föregående revision för enheten; unikt index på
 * (enhet, coalesce(parent)) i migrationen gör publiceringen konfliktsäker.
 */
export const contentRevisions = pgTable("content_revisions", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  entityType: text("entity_type", { enum: contentEntityTypeValues }).notNull(),
  entityId: text("entity_id").notNull(),
  locale: text("locale").notNull().default(""),
  data: jsonb("data").$type<unknown>().notNull(),
  kind: text("kind", { enum: contentRevisionKindValues }).notNull(),
  parentRevisionId: uuid("parent_revision_id"),
  createdBy: uuid("created_by"),
  createdByEmail: text("created_by_email"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("content_revisions_entity_created_idx").on(table.siteId, table.entityType, table.entityId, table.locale, table.createdAt),
  // Konfliktskyddet: högst en revision per föregångare och enhet (drizzle-manual/0013). Deklareras
  // här så att `db:push` inte tar bort det — publiceringens samtidighetsskydd vilar på det.
  uniqueIndex("content_revisions_parent_idx").on(
    table.siteId,
    table.entityType,
    table.entityId,
    table.locale,
    sql`(coalesce(${table.parentRevisionId}, '00000000-0000-0000-0000-000000000000'::uuid))`,
  ),
  // Rensningen i dagliga cronen (drizzle-manual/0013).
  index("content_revisions_created_idx").on(table.createdAt),
]);

// ---------------------------------------------------------------------------
// audit_logs
// ---------------------------------------------------------------------------
export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull(),
  userEmail: text("user_email").notNull(),
  siteId: uuid("site_id").references(() => sites.id, { onDelete: "cascade" }),
  // Machine-readable action key, e.g. 'blocks.update', 'posts.publish'.
  action: text("action").notNull(),
  // Human-readable (Swedish) summary shown in the activity log UI.
  detail: text("detail"),
  // Snapshot of the previous state, captured before the change was written.
  // Present only on entries that can be undone (see lib/undo-data.ts).
  undoData: jsonb("undo_data").$type<UndoData>(),
  // Set when the entry has been undone, so it can only be undone once.
  undoneAt: timestamp("undone_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// quote_requests (offertförfrågningar from a customer site's form)
// ---------------------------------------------------------------------------
export const quoteStatusValues = ["ny", "besvarad", "arkiverad"] as const;
export type QuoteStatus = (typeof quoteStatusValues)[number];

export const quoteEmailStatusValues = ["sent", "failed", "skipped"] as const;
export type QuoteEmailStatus = (typeof quoteEmailStatusValues)[number];

export const quoteCustomerTypeValues = ["privat", "foretag"] as const;
export type QuoteCustomerType = (typeof quoteCustomerTypeValues)[number];

/** One file attached to a quote request (uploaded via …/quote-requests/attachments). */
export type QuoteAttachment = {
  url: string;
  name: string;
  contentType: string;
  size: number;
};

export const quoteRequests = pgTable("quote_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  status: text("status", { enum: quoteStatusValues }).notNull().default("ny"),
  name: text("name").notNull(),
  company: text("company"),
  phone: text("phone").notNull(),
  email: text("email").notNull(),
  jobType: text("job_type").notNull(),
  machine: text("machine"),
  location: text("location"),
  // ISO date (YYYY-MM-DD) the customer would like to start, if given.
  desiredStart: text("desired_start"),
  description: text("description").notNull(),
  consent: boolean("consent").notNull().default(false),
  // --- v2 (0008): all nullable, older sites never send them ---
  customerType: text("customer_type", { enum: quoteCustomerTypeValues }),
  /** Free text / range, max 100 chars. */
  budget: text("budget"),
  /** Wants to use the Swedish ROT tax deduction. */
  rot: boolean("rot"),
  postalCode: text("postal_code"),
  /** Lead source (utm/referrer string from the site), max 500 chars. */
  source: text("source"),
  /** Up to 10 files uploaded through the attachments endpoint. */
  attachments: jsonb("attachments").$type<QuoteAttachment[]>(),
  /** Site-specific extra fields (string → string, max 20 keys). */
  extra: jsonb("extra").$type<Record<string, string>>(),
  // Salted SHA-256 of the sender's IP — used for rate limiting only.
  ipHash: text("ip_hash"),
  // Outcome of the notification e-mails; the request is stored regardless.
  emailStatus: text("email_status", { enum: quoteEmailStatusValues }).notNull().default("skipped"),
  emailError: text("email_error"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("quote_requests_site_created_idx").on(table.siteId, table.createdAt),
]);

// ---------------------------------------------------------------------------
// quote_uploads (files uploaded for a quote request, before it is submitted)
// ---------------------------------------------------------------------------
/**
 * One row per file uploaded via POST …/quote-requests/attachments. Used for
 * the per-IP rate limit and to find orphans: the row is deleted when the
 * request that references the URL is stored, so anything older than a day is
 * an upload whose form was never submitted — its blob is deleted too.
 */
export const quoteUploads = pgTable("quote_uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  ipHash: text("ip_hash"),
  url: text("url").notNull(),
  name: text("name").notNull(),
  contentType: text("content_type").notNull(),
  size: integer("size").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("quote_uploads_site_ip_created_idx").on(table.siteId, table.ipHash, table.createdAt),
  uniqueIndex("quote_uploads_url_idx").on(table.url),
]);

// ---------------------------------------------------------------------------
// traffic_* (egen cookiefri pixel, docs/SEO-TRAFIK.md §2)
// ---------------------------------------------------------------------------
/** Sajtens totaler per dag. Aldrig råevents. */
export const trafficDaily = pgTable("traffic_daily", {
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  views: integer("views").notNull().default(0),
  visitors: integer("visitors").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  primaryKey({ name: "traffic_daily_pk", columns: [table.siteId, table.day] }),
]);

export const trafficDimValues = ["path", "source", "country", "device"] as const;
export type TrafficDim = (typeof trafficDimValues)[number];

/** Sidvisningar per dag och dimension (sökväg, källa, land, enhet). */
export const trafficDailyDims = pgTable("traffic_daily_dims", {
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  dim: text("dim", { enum: trafficDimValues }).notNull(),
  value: text("value").notNull(),
  views: integer("views").notNull().default(0),
}, (table) => [
  primaryKey({ name: "traffic_daily_dims_pk", columns: [table.siteId, table.day, table.dim, table.value] }),
  index("traffic_daily_dims_site_day_dim_idx").on(table.siteId, table.day, table.dim),
]);

/**
 * Finns bara för att räkna unika besökare per dag. Hashen är
 * sha256(salt:day:siteId:ip:ua) och går inte att koppla till nästa dag.
 * Raderas av den dagliga cronen när day < idag − 2.
 */
export const trafficVisitors = pgTable("traffic_visitors", {
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  visitorHash: text("visitor_hash").notNull(),
  views: integer("views").notNull().default(1),
}, (table) => [
  primaryKey({ name: "traffic_visitors_pk", columns: [table.siteId, table.day, table.visitorHash] }),
  index("traffic_visitors_day_idx").on(table.day),
]);

// ---------------------------------------------------------------------------
// seo_scores (docs/SEO-TRAFIK.md §6)
// ---------------------------------------------------------------------------
/** En rad per sajt och dag: totalpoäng, delpoäng, fynd och Lighthouse-resultat. */
export const seoScores = pgTable("seo_scores", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  day: date("day").notNull(),
  score: integer("score").notNull(),
  contentScore: integer("content_score").notNull(),
  // Null när PageSpeed inte kunde köras (ingen domän, fel, kvot).
  lighthouseScore: integer("lighthouse_score"),
  // Reserverad för nivå 2 (teknisk sajtcheck). Alltid null tills vidare.
  techScore: integer("tech_score"),
  findings: jsonb("findings").$type<Finding[]>().notNull().default([]),
  lighthouse: jsonb("lighthouse").$type<LighthouseResult | null>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("seo_scores_site_day_idx").on(table.siteId, table.day),
]);

// ---------------------------------------------------------------------------
// billing_accounts + stripe_events (docs/BILLING.md)
// ---------------------------------------------------------------------------
export const billingStatusValues = ["trialing", "active", "past_due", "canceled", "exempt"] as const;
export type BillingStatus = (typeof billingStatusValues)[number];

/**
 * Betalande part = en users-rad (1:1, skapas lat — lib/billing/access.ts).
 * status/plan/period speglas från Stripe-prenumerationen av webhooken
 * (lib/billing/sync.ts); provperioden sköts helt i appen.
 */
export const billingAccounts = pgTable("billing_accounts", {
  userId: uuid("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  status: text("status", { enum: billingStatusValues }).notNull().default("trialing"),
  plan: text("plan", { enum: PLAN_IDS }),
  interval: text("interval", { enum: BILLING_INTERVALS }),
  trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }).notNull(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }),
  cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
  trialReminderSentAt: timestamp("trial_reminder_sent_at", { withTimezone: true }),
  trialEndedMailSentAt: timestamp("trial_ended_mail_sent_at", { withTimezone: true }),
  // "Betalningen misslyckades"-mejlet. Nollställs när betalningen gått igenom,
  // så nästa misslyckade period får ett nytt mejl — men aldrig två per period.
  paymentFailedMailSentAt: timestamp("payment_failed_mail_sent_at", { withTimezone: true }),
  // Gratis åtkomst från admin (status exempt), /admin/anvandare. Migration 0012.
  exemptNote: text("exempt_note"),
  exemptGrantedBy: uuid("exempt_granted_by"),
  exemptGrantedAt: timestamp("exempt_granted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("billing_accounts_stripe_customer_idx").on(table.stripeCustomerId),
  uniqueIndex("billing_accounts_stripe_subscription_idx").on(table.stripeSubscriptionId),
]);

/** Behandlade Stripe-event (idempotenta webhooks). */
export const stripeEvents = pgTable("stripe_events", {
  id: text("id").primaryKey(),
  type: text("type").notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------------------------------------------------------------------------
// collections + entries (egna innehållstyper, docs/RELEASE-1.0.md Fas 2, migration 0014)
// ---------------------------------------------------------------------------
/**
 * En samling per (sajt, nyckel), skapad/uppdaterad av schema-sync från
 * kundsajtens `collections`. `fields` = deklarationen i ordning; fält som
 * försvunnit ur configen ligger kvar med `hidden: true` (lib/collections/types.ts).
 */
export const collections = pgTable("collections", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  key: text("key").notNull(),
  label: text("label").notNull(),
  singular: text("singular").notNull(),
  description: text("description"),
  titleField: text("title_field").notNull(),
  hasSlug: boolean("has_slug").notNull().default(false),
  sortable: boolean("sortable").notNull().default(false),
  fields: jsonb("fields").$type<CollectionField[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("collections_site_key_idx").on(table.siteId, table.key),
]);

/**
 * En post i en samling. `data` = fältnyckel → värde (lib/collections/types.ts
 * EntryData). Skrivs bara via lib/collections/store.ts.
 */
export const entries = pgTable("entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }),
  // Null när samlingen inte har slug. Unik per samling när den finns.
  slug: text("slug"),
  data: jsonb("data").$type<EntryData>().notNull().default({}),
  sortOrder: integer("sort_order").notNull().default(0),
  published: boolean("published").notNull().default(false),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  createdBy: uuid("created_by"),
  updatedBy: uuid("updated_by"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("entries_collection_slug_idx").on(table.collectionId, table.slug).where(sql`${table.slug} IS NOT NULL`),
  index("entries_collection_sort_idx").on(table.collectionId, table.sortOrder),
  index("entries_collection_published_idx").on(table.collectionId, table.published, table.publishedAt),
  index("entries_site_idx").on(table.siteId),
]);

// ---------------------------------------------------------------------------
// content_translations (flera språk, docs/RELEASE-1.0.md Fas 3, migration 0015)
// ---------------------------------------------------------------------------
/**
 * Publicerad översättning av en enhet till ett annat språk än sajtens
 * standardspråk. `data` har formen i lib/i18n/shapes.ts (samma som Fas 1:s
 * utkast/revisioner för enhetstypen). Läs/skriv via lib/i18n/store.ts.
 */
export const contentTranslations = pgTable("content_translations", {
  id: uuid("id").primaryKey().defaultRandom(),
  siteId: uuid("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  // 'page' | 'post' | 'services' | 'seo' | 'entry' (lib/i18n/shapes.ts TranslatableEntityType)
  entityType: text("entity_type").notNull(),
  // page/post/entry: radens uuid som text · services: sajtens id · seo: page_slug
  entityId: text("entity_id").notNull(),
  locale: text("locale").notNull(),
  data: jsonb("data").$type<Record<string, unknown>>().notNull().default({}),
  updatedBy: uuid("updated_by"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("content_translations_entity_locale_idx").on(table.siteId, table.entityType, table.entityId, table.locale),
  index("content_translations_site_locale_idx").on(table.siteId, table.locale, table.entityType),
]);

// ---------------------------------------------------------------------------
// relations
// ---------------------------------------------------------------------------
export const sitesRelations = relations(sites, ({ many }) => ({
  memberships: many(memberships),
  pages: many(pages),
  blocks: many(blocks),
  posts: many(posts),
  services: many(services),
  seoMeta: many(seoMeta),
  media: many(media),
  apiKeys: many(apiKeys),
  auditLogs: many(auditLogs),
  quoteRequests: many(quoteRequests),
  previewSessions: many(previewSessions),
  siteRoles: many(siteRoles),
}));

export const usersRelations = relations(users, ({ many }) => ({
  memberships: many(memberships),
  authTokens: many(authTokens),
  previewSessions: many(previewSessions),
}));

export const previewSessionsRelations = relations(previewSessions, ({ one }) => ({
  site: one(sites, { fields: [previewSessions.siteId], references: [sites.id] }),
  user: one(users, { fields: [previewSessions.userId], references: [users.id] }),
}));

export const authTokensRelations = relations(authTokens, ({ one }) => ({
  user: one(users, { fields: [authTokens.userId], references: [users.id] }),
  site: one(sites, { fields: [authTokens.siteId], references: [sites.id] }),
}));

export const membershipsRelations = relations(memberships, ({ one }) => ({
  user: one(users, { fields: [memberships.userId], references: [users.id] }),
  site: one(sites, { fields: [memberships.siteId], references: [sites.id] }),
  customRole: one(siteRoles, { fields: [memberships.customRoleId], references: [siteRoles.id] }),
}));

export const siteRolesRelations = relations(siteRoles, ({ one, many }) => ({
  site: one(sites, { fields: [siteRoles.siteId], references: [sites.id] }),
  memberships: many(memberships),
}));

export const pagesRelations = relations(pages, ({ one, many }) => ({
  site: one(sites, { fields: [pages.siteId], references: [sites.id] }),
  blocks: many(blocks),
}));

export const blocksRelations = relations(blocks, ({ one }) => ({
  page: one(pages, { fields: [blocks.pageId], references: [pages.id] }),
  site: one(sites, { fields: [blocks.siteId], references: [sites.id] }),
}));

export const postsRelations = relations(posts, ({ one }) => ({
  site: one(sites, { fields: [posts.siteId], references: [sites.id] }),
}));

export const servicesRelations = relations(services, ({ one }) => ({
  site: one(sites, { fields: [services.siteId], references: [sites.id] }),
}));

export const seoMetaRelations = relations(seoMeta, ({ one }) => ({
  site: one(sites, { fields: [seoMeta.siteId], references: [sites.id] }),
}));

export const mediaRelations = relations(media, ({ one }) => ({
  site: one(sites, { fields: [media.siteId], references: [sites.id] }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  site: one(sites, { fields: [apiKeys.siteId], references: [sites.id] }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  site: one(sites, { fields: [auditLogs.siteId], references: [sites.id] }),
}));

export const quoteRequestsRelations = relations(quoteRequests, ({ one }) => ({
  site: one(sites, { fields: [quoteRequests.siteId], references: [sites.id] }),
}));

export const collectionsRelations = relations(collections, ({ one, many }) => ({
  site: one(sites, { fields: [collections.siteId], references: [sites.id] }),
  entries: many(entries),
}));

export const entriesRelations = relations(entries, ({ one }) => ({
  site: one(sites, { fields: [entries.siteId], references: [sites.id] }),
  collection: one(collections, { fields: [entries.collectionId], references: [collections.id] }),
}));
