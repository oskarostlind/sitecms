/**
 * npm run test:permissions:db — behörighetsmatrisen mot en riktig Postgres.
 *
 *   DATABASE_DRIVER=pg DATABASE_URL=postgres://… npm run test:permissions:db
 *
 * Anropar VARJE skrivande server action som gäller en sajt (raderna i
 * lib/permissions/matrix.ts) som var och en av rollerna
 *   ägare · redaktör · "Skribent" (posts.edit + pages.edit:[home] + collections.edit:[medarbetare]) ·
 *   "Säljare" (quotes.view) · medlem i en annan sajt
 * i utkastläge och utan utkastläge, och jämför tillåtet/nekat med matrisens
 * krav (requirementAllows). Därefter: alla skrivningar på en låst sajt
 * (billing) som ägare — bara säkerhetsventilen och det som medvetet är
 * öppet får gå igenom. Sist "Begär publicering" hela vägen och
 * filtreringen av loggen/menyn.
 *
 * En skrivande action utan fixture här får testet att falla (en ny action
 * ska både ha en matrisrad och provas här). Auth, next/cache och
 * next/headers byts ut i ./fixtures/permissions-db/stubs.ts; nätverk är avstängt.
 */
import "./fixtures/permissions-db/stubs";
import { config } from "dotenv";
config({ path: ".env.local" });
// Engångsvärden (API-nyckel, hemlighet) krypteras med AUTH_SECRET.
process.env.AUTH_SECRET ||= "permissions-db-test";

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { and, eq, inArray, like, sql } from "drizzle-orm";
import { Client as PgClient } from "pg";
import { db } from "../lib/db";
import {
  apiKeys,
  auditLogs,
  blocks,
  collections,
  contentRevisions,
  contentTranslations,
  entries,
  media,
  memberships,
  pages,
  posts,
  publishRequestQuota,
  publishRequests,
  quoteRequests,
  seoMeta,
  services,
  siteRoles,
  sites,
  users,
} from "../lib/db/schema";
import { apiKeyColumns, generateApiKey } from "../lib/api-keys";
import { resolveAccess, type Access, type ContentEntity, type PermissionSet } from "../lib/permissions";
import { requirementAllows } from "../lib/permissions/rules";
import { ACTION_MATRIX, type MatrixRow } from "../lib/permissions/matrix";
import { FORBIDDEN_PERMISSION_MESSAGE, getCustomRoleNav, getSiteAccess, requirePageViewById } from "../lib/permissions/guard";
import { filterActivityRows, listPendingPublishRequests, requireCollectionView, requireEntityView, requireHistoryView } from "../lib/permissions/content-guard";
import { SITE_LOCKED_MESSAGE, isSiteLocked } from "../lib/billing/guard";
import { notifyPublishRequest } from "../lib/permissions/publish-request";
import { recordRevision, saveEntity, getDraft, loadLive } from "../lib/content/store";
import { servicesEntityId, applyPagePatch, type PageData } from "../lib/content/model";
import type { AuthUser } from "../lib/guard";

import * as accountActions from "../lib/actions/account";
import * as collectionActions from "../lib/actions/collections";
import * as contentActions from "../lib/actions/content";
import * as integrationActions from "../lib/actions/integration";
import * as localeActions from "../lib/actions/locales";
import * as mediaActions from "../lib/actions/media";
import * as memberActions from "../lib/actions/members";
import * as pageActions from "../lib/actions/pages";
import * as postActions from "../lib/actions/posts";
import * as previewActions from "../lib/actions/preview";
import * as publishRequestActions from "../lib/actions/publish-request";
import * as quoteActions from "../lib/actions/quotes";
import * as roleActions from "../lib/actions/roles";
import * as seoActions from "../lib/actions/seo";
import * as serviceActions from "../lib/actions/services";
import * as siteActions from "../lib/actions/sites";
import * as structureActions from "../lib/actions/structure";
import * as translationActions from "../lib/actions/translations";
import * as undoActions from "../lib/actions/undo";
import * as userActions from "../lib/actions/users";
import { DELETED_USER_LABEL } from "../lib/account-deletion";

void accountActions;

const SLUG_PREFIX = "perm-db-test-";
const EMAIL_DOMAIN = "@perm-db-test.local";

type RoleName = "ägare" | "redaktör" | "Skribent" | "Säljare" | "annan sajt";
const ROLES: RoleName[] = ["ägare", "redaktör", "Skribent", "Säljare", "annan sajt"];

// Skribenten får spara men INTE publicera: inlägg, sidan home och samlingen medarbetare.
const WRITER_PERMISSIONS: PermissionSet = { "posts.edit": true, "pages.edit": ["home"], "collections.edit": ["medarbetare"] };
const SELLER_PERMISSIONS: PermissionSet = { "quotes.view": true };

type User = AuthUser;

function asUser(row: typeof users.$inferSelect): User {
  return { id: row.id, email: row.email, name: row.name ?? "", role: row.role === "admin" ? "admin" : "customer" };
}

function setUser(user: User | null) {
  globalThis.__permTestUser = user;
}

// ---------------------------------------------------------------------------
// Fixture-sajt
// ---------------------------------------------------------------------------

type FreshSite = {
  id: string;
  name: string;
  draftMode: boolean;
  writerRoleId: string;
  sellerRoleId: string;
  homeId: string;
  aboutId: string;
  homeBlockId: string;
  aboutBlockId: string;
  publishedPostId: string;
  draftPostId: string;
  serviceId: string;
  seoId: string;
  publishedEntryId: string;
  draftEntryId: string;
  mediaId: string;
  quoteId: string;
  apiKeyId: string;
  extraMembershipId: string;
};

let counter = 0;
let people: Record<Exclude<RoleName, "annan sajt">, User> & { outsider: User; extra: User; lockedOwner: User };
let otherSiteId = "";

async function freshSite(draftMode: boolean, owner: User = people["ägare"]): Promise<FreshSite> {
  counter += 1;
  const name = `Behörighetstest ${counter}`;
  const [site] = await db
    .insert(sites)
    // Två språk så att översättningsvägarna (`locale: "en"`) går hela vägen.
    .values({ name, slug: `${SLUG_PREFIX}${counter}-${randomUUID().slice(0, 8)}`, draftMode, createdByUserId: owner.id, locales: ["sv", "en"] })
    .returning({ id: sites.id });
  const siteId = site.id;
  const [writerRole] = await db.insert(siteRoles).values({ siteId, name: "Skribent", permissions: WRITER_PERMISSIONS }).returning({ id: siteRoles.id });
  const [sellerRole] = await db.insert(siteRoles).values({ siteId, name: "Säljare", permissions: SELLER_PERMISSIONS }).returning({ id: siteRoles.id });
  const memberRows = await db
    .insert(memberships)
    .values([
      { userId: owner.id, siteId, role: "owner" },
      { userId: people["redaktör"].id, siteId, role: "editor" },
      { userId: people["Skribent"].id, siteId, role: "editor", customRoleId: writerRole.id },
      { userId: people["Säljare"].id, siteId, role: "editor", customRoleId: sellerRole.id },
      { userId: people.extra.id, siteId, role: "editor" },
    ])
    .returning({ id: memberships.id, userId: memberships.userId });
  const extraMembershipId = memberRows.find((m) => m.userId === people.extra.id)!.id;

  const [home] = await db.insert(pages).values({ siteId, slug: "home", title: "Startsida", sortOrder: 0 }).returning({ id: pages.id });
  const [about] = await db.insert(pages).values({ siteId, slug: "om-oss", title: "Om oss", sortOrder: 1 }).returning({ id: pages.id });
  const [homeBlock] = await db.insert(blocks).values({ siteId, pageId: home.id, key: "hero.title", type: "text", value: "Hej" }).returning({ id: blocks.id });
  const [aboutBlock] = await db.insert(blocks).values({ siteId, pageId: about.id, key: "hero.title", type: "text", value: "Om" }).returning({ id: blocks.id });
  const [publishedPost] = await db
    .insert(posts)
    .values({ siteId, slug: "publicerat", title: "Publicerat", published: true, publishedAt: new Date() })
    .returning({ id: posts.id });
  const [draftPost] = await db.insert(posts).values({ siteId, slug: "utkast", title: "Utkast", published: false }).returning({ id: posts.id });
  const [service] = await db.insert(services).values({ siteId, title: "Tjänst", sortOrder: 0 }).returning({ id: services.id });
  const [seo] = await db.insert(seoMeta).values({ siteId, pageSlug: "home", title: "Hem", description: "", ogImage: "" }).returning({ id: seoMeta.id });
  const [collection] = await db
    .insert(collections)
    .values({
      siteId,
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      hasSlug: true,
      sortable: true,
      fields: [{ key: "namn", type: "text", label: "Namn", help: null, required: true }],
    })
    .returning({ id: collections.id });
  const [publishedEntry] = await db
    .insert(entries)
    .values({ siteId, collectionId: collection.id, slug: "anna", data: { namn: "Anna" }, sortOrder: 0, published: true, publishedAt: new Date() })
    .returning({ id: entries.id });
  const [draftEntry] = await db
    .insert(entries)
    .values({ siteId, collectionId: collection.id, slug: "bo", data: { namn: "Bo" }, sortOrder: 1, published: false })
    .returning({ id: entries.id });
  const [mediaRow] = await db.insert(media).values({ siteId, url: "https://example.invalid/a.jpg", filename: "a.jpg" }).returning({ id: media.id });
  const [quote] = await db
    .insert(quoteRequests)
    .values({ siteId, name: "Kund Kundsson", phone: "070", email: "kund@example.invalid", jobType: "Bygg", description: "Hej" })
    .returning({ id: quoteRequests.id });
  const [key] = await db.insert(apiKeys).values({ siteId, name: "nyckel", ...apiKeyColumns(generateApiKey()) }).returning({ id: apiKeys.id });

  return {
    id: siteId,
    name,
    draftMode,
    writerRoleId: writerRole.id,
    sellerRoleId: sellerRole.id,
    homeId: home.id,
    aboutId: about.id,
    homeBlockId: homeBlock.id,
    aboutBlockId: aboutBlock.id,
    publishedPostId: publishedPost.id,
    draftPostId: draftPost.id,
    serviceId: service.id,
    seoId: seo.id,
    publishedEntryId: publishedEntry.id,
    draftEntryId: draftEntry.id,
    mediaId: mediaRow.id,
    quoteId: quote.id,
    apiKeyId: key.id,
    extraMembershipId,
  };
}

function fd(values: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(values)) form.set(k, v);
  return form;
}

// ---------------------------------------------------------------------------
// Fixtures: en per skrivande action (minst en variant)
// ---------------------------------------------------------------------------

type Prepared = {
  call: () => Promise<unknown>;
  /** Enheterna anropet gäller (för entity-krav). */
  entities?: ContentEntity[];
  published?: boolean;
  /** Ersätter sajtens utkastläge i förväntan (t.ex. översättningar som skrivs live). */
  draftMode?: boolean;
};
/** `path` = nyckeln i matrisradens `paths` (krävs när raden har vägar). */
type Variant = { label: string; path?: string; prepare: (s: FreshSite) => Promise<Prepared> | Prepared };

const HOME: ContentEntity = { type: "page", pageSlug: "home" };
const ABOUT: ContentEntity = { type: "page", pageSlug: "om-oss" };
const POST: ContentEntity = { type: "post" };
const SERVICES: ContentEntity = { type: "services" };
const SEO: ContentEntity = { type: "seo" };
const ENTRY: ContentEntity = { type: "entry", collectionKey: "medarbetare" };

const tomorrow = (() => {
  const d = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  return d.toISOString().slice(0, 10);
})();

type ContentTarget = { siteId: string; type: "page" | "post" | "services" | "seo" | "entry"; entityId: string; locale?: string };

const contentTargets = (s: FreshSite): { label: string; path: string; target: ContentTarget; entity: ContentEntity }[] => [
  { label: "home", path: "page", target: { siteId: s.id, type: "page", entityId: s.homeId }, entity: HOME },
  { label: "om-oss", path: "page", target: { siteId: s.id, type: "page", entityId: s.aboutId }, entity: ABOUT },
  { label: "inlägg", path: "post", target: { siteId: s.id, type: "post", entityId: s.publishedPostId }, entity: POST },
  { label: "tjänster", path: "services", target: { siteId: s.id, type: "services", entityId: servicesEntityId(s.id) }, entity: SERVICES },
  { label: "seo", path: "seo", target: { siteId: s.id, type: "seo", entityId: "home" }, entity: SEO },
  { label: "post", path: "entry", target: { siteId: s.id, type: "entry", entityId: s.publishedEntryId }, entity: ENTRY },
  { label: "home (en)", path: "locale", target: { siteId: s.id, type: "page", entityId: s.homeId, locale: "en" }, entity: HOME },
  { label: "om-oss (en)", path: "locale", target: { siteId: s.id, type: "page", entityId: s.aboutId, locale: "en" }, entity: ABOUT },
  { label: "inlägg (en)", path: "locale", target: { siteId: s.id, type: "post", entityId: s.publishedPostId, locale: "en" }, entity: POST },
  { label: "post (en)", path: "locale", target: { siteId: s.id, type: "entry", entityId: s.publishedEntryId, locale: "en" }, entity: ENTRY },
];

const CONTENT_LABELS = ["home", "om-oss", "inlägg", "tjänster", "seo", "post", "home (en)", "om-oss (en)", "inlägg (en)", "post (en)"];

function contentVariants(run: (target: ContentTarget) => Promise<unknown>): Variant[] {
  return CONTENT_LABELS.map((label) => {
    const path = contentTargets({ id: "" } as FreshSite).find((x) => x.label === label)!.path;
    return {
      label,
      path,
      prepare: (s: FreshSite) => {
        const t = contentTargets(s).find((x) => x.label === label)!;
        return { call: () => run(t.target), entities: [t.entity] };
      },
    };
  });
}

/** Revision att återställa/ångra (ägaren skapar den före anropet). */
async function revisionFor(ref: { siteId: string; type: "page" | "post" | "entry"; entityId: string; locale?: string }): Promise<string> {
  const revisionId = await recordRevision(ref, "direct", { userId: people["ägare"].id, email: people["ägare"].email });
  assert.ok(revisionId, `revision för ${ref.type} ${ref.locale ?? ""}`);
  return revisionId!;
}

const FIXTURES: Record<string, Variant[]> = {
  // ägarsaker
  "lib/actions/sites.ts#updateSiteSettings": [{ label: "", prepare: (s) => ({ call: () => siteActions.updateSiteSettings(s.id, fd({ name: s.name })) }) }],
  "lib/actions/sites.ts#regenerateRevalidateSecret": [{ label: "", prepare: (s) => ({ call: () => siteActions.regenerateRevalidateSecret(s.id) }) }],
  "lib/actions/sites.ts#createApiKey": [{ label: "", prepare: (s) => ({ call: () => siteActions.createApiKey(s.id, fd({ name: "ny" })) }) }],
  "lib/actions/sites.ts#deleteApiKey": [{ label: "", prepare: (s) => ({ call: () => siteActions.deleteApiKey(s.id, s.apiKeyId) }) }],
  "lib/actions/sites.ts#removeSite": [{ label: "", prepare: (s) => ({ call: () => siteActions.removeSite(s.id, fd({ confirmName: s.name })) }) }],
  "lib/actions/members.ts#inviteMember": [{ label: "", prepare: (s) => ({ call: () => memberActions.inviteMember(s.id, fd({ email: `ny-${s.id.slice(0, 6)}${EMAIL_DOMAIN}`, role: "editor" })) }) }],
  "lib/actions/members.ts#resendInvite": [{ label: "", prepare: (s) => ({ call: () => memberActions.resendInvite(s.id, randomUUID()) }) }],
  "lib/actions/members.ts#revokeInvite": [{ label: "", prepare: (s) => ({ call: () => memberActions.revokeInvite(s.id, randomUUID()) }) }],
  "lib/actions/members.ts#changeMemberRole": [{ label: "", prepare: (s) => ({ call: () => memberActions.changeMemberRole(s.id, s.extraMembershipId, fd({ role: "editor" })) }) }],
  "lib/actions/members.ts#removeMember": [{ label: "", prepare: (s) => ({ call: () => memberActions.removeMember(s.id, s.extraMembershipId) }) }],
  "lib/actions/roles.ts#createRole": [{ label: "", prepare: (s) => ({ call: () => roleActions.createRole(s.id, fd({ name: "Ny roll", "perm.posts.edit": "on" })) }) }],
  "lib/actions/roles.ts#updateRole": [{ label: "", prepare: (s) => ({ call: () => roleActions.updateRole(s.id, s.sellerRoleId, fd({ name: "Säljare", "perm.quotes.view": "on" })) }) }],
  "lib/actions/roles.ts#deleteRole": [{ label: "", prepare: (s) => ({ call: () => roleActions.deleteRole(s.id, randomUUID()) }) }],
  "lib/actions/structure.ts#createPage": [{ label: "", prepare: (s) => ({ call: () => structureActions.createPage(s.id, fd({ title: "Ny sida", slug: "ny-sida" })) }) }],
  "lib/actions/structure.ts#renamePage": [{ label: "", prepare: (s) => ({ call: () => structureActions.renamePage(s.id, s.aboutId, fd({ title: "Om", slug: "om-oss" })) }) }],
  "lib/actions/structure.ts#deletePage": [{ label: "", prepare: (s) => ({ call: () => structureActions.deletePage(s.id, s.aboutId) }) }],
  "lib/actions/structure.ts#createBlock": [{ label: "", prepare: (s) => ({ call: () => structureActions.createBlock(s.id, s.homeId, fd({ key: "nytt.falt", type: "text" })) }) }],
  "lib/actions/structure.ts#deleteBlock": [{ label: "", prepare: (s) => ({ call: () => structureActions.deleteBlock(s.id, s.homeId, s.homeBlockId) }) }],
  "lib/actions/locales.ts#addSiteLocale": [{ label: "", prepare: (s) => ({ call: () => localeActions.addSiteLocale(s.id, fd({ locale: "en" })) }) }],
  "lib/actions/locales.ts#removeSiteLocale": [{ label: "", prepare: (s) => ({ call: () => localeActions.removeSiteLocale(s.id, "en", fd({})) }) }],
  "lib/actions/locales.ts#setSiteDefaultLocale": [{ label: "", prepare: (s) => ({ call: () => localeActions.setSiteDefaultLocale(s.id, fd({ locale: "sv" })) }) }],
  "lib/actions/integration.ts#checkConnection": [{ label: "", prepare: (s) => ({ call: () => integrationActions.checkConnection(s.id) }) }],
  "lib/actions/seo.ts#runSeoScoreNow": [{ label: "", prepare: (s) => ({ call: () => seoActions.runSeoScoreNow(s.id) }) }],
  "lib/actions/content.ts#setDraftMode": [{ label: "", prepare: (s) => ({ call: () => contentActions.setDraftMode(s.id, fd({ draftMode: "on" })) }) }],

  // innehåll
  "lib/actions/pages.ts#updateBlocks": [
    { label: "home", prepare: (s) => ({ call: () => pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Nytt" }]), entities: [HOME] }) },
    { label: "om-oss", prepare: (s) => ({ call: () => pageActions.updateBlocks(s.id, [{ blockId: s.aboutBlockId, value: "Nytt" }]), entities: [ABOUT] }) },
    {
      label: "home+om-oss",
      prepare: (s) => ({
        call: () => pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "A" }, { blockId: s.aboutBlockId, value: "B" }]),
        entities: [HOME, ABOUT],
      }),
    },
  ],
  "lib/actions/preview.ts#startPreviewSession": [{ label: "", prepare: (s) => ({ call: () => previewActions.startPreviewSession(s.id) }) }],
  "lib/actions/preview.ts#setPreviewOverrides": [
    { label: "home", prepare: (s) => ({ call: () => previewActions.setPreviewOverrides(s.id, "x".repeat(32), [{ blockId: s.homeBlockId, value: "P" }]), entities: [HOME] }) },
    { label: "om-oss", prepare: (s) => ({ call: () => previewActions.setPreviewOverrides(s.id, "x".repeat(32), [{ blockId: s.aboutBlockId, value: "P" }]), entities: [ABOUT] }) },
  ],
  "lib/actions/preview.ts#endPreviewSession": [{ label: "", prepare: (s) => ({ call: () => previewActions.endPreviewSession(s.id, "x".repeat(32)) }) }],
  "lib/actions/posts.ts#savePost": [
    { label: "nytt", prepare: (s) => ({ call: () => postActions.savePost(fd({ siteId: s.id, title: "Nytt inlägg" })), entities: [POST] }) },
    { label: "befintligt", prepare: (s) => ({ call: () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "Ändrat" })), entities: [POST] }) },
  ],
  "lib/actions/posts.ts#unpublishPost": [{ label: "", prepare: (s) => ({ call: () => postActions.unpublishPost(s.id, s.publishedPostId), entities: [POST] }) }],
  "lib/actions/posts.ts#deletePost": [
    { label: "publicerat", prepare: (s) => ({ call: () => postActions.deletePost(s.id, s.publishedPostId), entities: [POST], published: true }) },
    { label: "opublicerat", prepare: (s) => ({ call: () => postActions.deletePost(s.id, s.draftPostId), entities: [POST], published: false }) },
  ],
  "lib/actions/services.ts#createService": [{ label: "", prepare: (s) => ({ call: () => serviceActions.createService(s.id), entities: [SERVICES] }) }],
  "lib/actions/services.ts#updateService": [{ label: "", prepare: (s) => ({ call: () => serviceActions.updateService(s.id, s.serviceId, fd({ title: "Ändrad" })), entities: [SERVICES] }) }],
  "lib/actions/services.ts#deleteService": [{ label: "", prepare: (s) => ({ call: () => serviceActions.deleteService(s.id, s.serviceId), entities: [SERVICES] }) }],
  "lib/actions/services.ts#moveService": [{ label: "", prepare: (s) => ({ call: () => serviceActions.moveService(s.id, s.serviceId, "down"), entities: [SERVICES] }) }],
  "lib/actions/seo.ts#createSeoMeta": [{ label: "", prepare: (s) => ({ call: () => seoActions.createSeoMeta(s.id, fd({ pageSlug: "om-oss" })), entities: [SEO] }) }],
  "lib/actions/seo.ts#updateSeoMeta": [{ label: "", prepare: (s) => ({ call: () => seoActions.updateSeoMeta(s.id, s.seoId, fd({ title: "Ny" })), entities: [SEO] }) }],
  "lib/actions/seo.ts#deleteSeoMeta": [{ label: "", prepare: (s) => ({ call: () => seoActions.deleteSeoMeta(s.id, s.seoId), entities: [SEO] }) }],
  "lib/actions/collections.ts#saveEntryAction": [
    { label: "ny", path: "new", prepare: (s) => ({ call: () => collectionActions.saveEntryAction(s.id, "medarbetare", null, { values: { namn: "Cia" } }), entities: [ENTRY] }) },
    { label: "opublicerad", path: "existing", prepare: (s) => ({ call: () => collectionActions.saveEntryAction(s.id, "medarbetare", s.draftEntryId, { values: { namn: "Bo 2" } }), entities: [ENTRY] }) },
    {
      // Utkastläge: utkast (redigeringsrätt räcker). Annars live + content.publish.
      label: "publicerad",
      path: "existing",
      prepare: (s) => ({ call: () => collectionActions.saveEntryAction(s.id, "medarbetare", s.publishedEntryId, { values: { namn: "Anna 2" } }), entities: [ENTRY] }),
    },
  ],
  "lib/actions/collections.ts#setEntryPublishedAction": [
    { label: "publicera", path: "publish", prepare: (s) => ({ call: () => collectionActions.setEntryPublishedAction(s.id, "medarbetare", s.draftEntryId, true), entities: [ENTRY] }) },
    {
      label: "publicera utkast",
      path: "publish",
      prepare: async (s) => {
        // Ett sparat utkast på den publicerade posten (i utkastläge = publishDraft).
        await saveEntity({ siteId: s.id, type: "entry", entityId: s.publishedEntryId }, { slug: "anna", data: { namn: "Anna (utkast)" } } as never, {
          canPublish: true,
          draftMode: true,
          actor: { userId: people["ägare"].id, email: people["ägare"].email },
        });
        return { call: () => collectionActions.setEntryPublishedAction(s.id, "medarbetare", s.publishedEntryId, true), entities: [ENTRY] };
      },
    },
    { label: "avpublicera", path: "unpublish", prepare: (s) => ({ call: () => collectionActions.setEntryPublishedAction(s.id, "medarbetare", s.publishedEntryId, false), entities: [ENTRY] }) },
  ],
  "lib/actions/collections.ts#deleteEntryAction": [
    { label: "publicerad", prepare: (s) => ({ call: () => collectionActions.deleteEntryAction(s.id, "medarbetare", s.publishedEntryId), entities: [ENTRY], published: true }) },
    { label: "opublicerad", prepare: (s) => ({ call: () => collectionActions.deleteEntryAction(s.id, "medarbetare", s.draftEntryId), entities: [ENTRY], published: false }) },
  ],
  "lib/actions/collections.ts#moveEntryAction": [{ label: "", prepare: (s) => ({ call: () => collectionActions.moveEntryAction(s.id, "medarbetare", s.draftEntryId, "up"), entities: [ENTRY] }) }],
  "lib/actions/collections.ts#reorderVisibleEntriesAction": [
    { label: "", prepare: (s) => ({ call: () => collectionActions.reorderVisibleEntriesAction(s.id, "medarbetare", [s.draftEntryId, s.publishedEntryId]), entities: [ENTRY] }) },
  ],
  "lib/actions/content.ts#publishContent": contentVariants((t) => contentActions.publishContent(t)),
  "lib/actions/content.ts#discardContentDraft": contentVariants((t) => contentActions.discardContentDraft(t)),
  "lib/actions/content.ts#scheduleContent": contentVariants((t) => contentActions.scheduleContent(t, tomorrow, "08:00")),
  "lib/actions/content.ts#cancelContentSchedule": contentVariants((t) => contentActions.cancelContentSchedule(t)),
  "lib/actions/content.ts#restoreContentRevision": [
    { label: "home", path: "page", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "page", entityId: s.homeId });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [HOME] };
    } },
    { label: "om-oss", path: "page", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "page", entityId: s.aboutId });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [ABOUT] };
    } },
    { label: "inlägg", path: "post", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "post", entityId: s.publishedPostId });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [POST] };
    } },
    { label: "post", path: "entry", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "entry", entityId: s.publishedEntryId });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [ENTRY] };
    } },
    { label: "home (en)", path: "locale", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "page", entityId: s.homeId, locale: "en" });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [HOME] };
    } },
    { label: "om-oss (en)", path: "locale", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "page", entityId: s.aboutId, locale: "en" });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [ABOUT] };
    } },
    { label: "post (en)", path: "locale", prepare: async (s) => {
      const id = await revisionFor({ siteId: s.id, type: "entry", entityId: s.publishedEntryId, locale: "en" });
      return { call: () => contentActions.restoreContentRevision(s.id, id), entities: [ENTRY] };
    } },
  ],
  "lib/actions/undo.ts#undoActivity": [
    {
      label: "block på home",
      path: "blocks",
      prepare: async (s) => {
        const [row] = await db
          .insert(auditLogs)
          .values({ userId: people["ägare"].id, userEmail: people["ägare"].email, siteId: s.id, action: "blocks.update", detail: "x", undoData: { kind: "blocks", blocks: [{ blockId: s.homeBlockId, value: "Gammalt", alt: null }] } })
          .returning({ id: auditLogs.id });
        return { call: () => undoActions.undoActivity(row.id), entities: [HOME] };
      },
    },
    {
      label: "block på om-oss",
      path: "blocks",
      prepare: async (s) => {
        const [row] = await db
          .insert(auditLogs)
          .values({ userId: people["ägare"].id, userEmail: people["ägare"].email, siteId: s.id, action: "blocks.update", detail: "x", undoData: { kind: "blocks", blocks: [{ blockId: s.aboutBlockId, value: "Gammalt", alt: null }] } })
          .returning({ id: auditLogs.id });
        return { call: () => undoActions.undoActivity(row.id), entities: [ABOUT] };
      },
    },
    {
      label: "inlägg",
      path: "post",
      prepare: async (s) => {
        const [post] = await db.select().from(posts).where(eq(posts.id, s.publishedPostId));
        const snapshot = {
          id: post.id, siteId: s.id, slug: post.slug, title: "Gammal titel", excerpt: null, body: null,
          coverImage: null, coverImageAlt: null, published: true, publishedAt: new Date().toISOString(),
        };
        const [row] = await db
          .insert(auditLogs)
          .values({ userId: people["ägare"].id, userEmail: people["ägare"].email, siteId: s.id, action: "posts.update", detail: "x", undoData: { kind: "post.update", post: snapshot } })
          .returning({ id: auditLogs.id });
        return { call: () => undoActions.undoActivity(row.id), entities: [POST] };
      },
    },
    {
      label: "revision: post",
      path: "revision",
      prepare: async (s) => {
        const revisionId = await revisionFor({ siteId: s.id, type: "entry", entityId: s.publishedEntryId });
        const [row] = await db
          .insert(auditLogs)
          .values({ userId: people["ägare"].id, userEmail: people["ägare"].email, siteId: s.id, action: "entries.update", detail: "x", undoData: { kind: "revision", entityType: "entry", entityId: s.publishedEntryId, locale: "", revisionId } })
          .returning({ id: auditLogs.id });
        return { call: () => undoActions.undoActivity(row.id), entities: [ENTRY] };
      },
    },
    {
      label: "revision: om-oss (en)",
      path: "revision",
      prepare: async (s) => {
        const revisionId = await revisionFor({ siteId: s.id, type: "page", entityId: s.aboutId, locale: "en" });
        const [row] = await db
          .insert(auditLogs)
          .values({ userId: people["ägare"].id, userEmail: people["ägare"].email, siteId: s.id, action: "translations.save", detail: "x", undoData: { kind: "revision", entityType: "page", entityId: s.aboutId, locale: "en", revisionId } })
          .returning({ id: auditLogs.id });
        return { call: () => undoActions.undoActivity(row.id), entities: [ABOUT] };
      },
    },
  ],
  "lib/actions/translations.ts#saveTranslationAction": [
    // Utkastläge: utkast på språket (redigeringsrätt räcker). Annars live + content.publish.
    { label: "home", path: "page", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "page", s.homeId, fd({ "block:hero.title": "Hello" })), entities: [HOME] }) },
    { label: "om-oss", path: "page", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "page", s.aboutId, fd({ "block:hero.title": "About" })), entities: [ABOUT] }) },
    { label: "inlägg", path: "post", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "post", s.publishedPostId, fd({ title: "Published" })), entities: [POST] }) },
    { label: "tjänster", path: "services", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "services", s.id, fd({})), entities: [SERVICES] }) },
    { label: "seo", path: "seo", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "seo", "home", fd({ title: "Home" })), entities: [SEO] }) },
    { label: "post", path: "entry", prepare: (s) => ({ call: () => translationActions.saveTranslationAction(s.id, "en", "entry", s.publishedEntryId, fd({ "entry:namn": "Anna EN" })), entities: [ENTRY] }) },
  ],
  "lib/actions/publish-request.ts#requestPublishAction": contentVariants((t) => publishRequestActions.requestPublishAction(t)),
  "lib/actions/media.ts#deleteMedia": [{ label: "", prepare: (s) => ({ call: () => mediaActions.deleteMedia(s.id, s.mediaId) }) }],
  "lib/actions/quotes.ts#setQuoteStatus": [{ label: "", prepare: (s) => ({ call: () => quoteActions.setQuoteStatus(s.id, s.quoteId, fd({ status: "answered" })) }) }],
  "lib/actions/quotes.ts#deleteQuote": [{ label: "", prepare: (s) => ({ call: () => quoteActions.deleteQuote(s.id, s.quoteId) }) }],
};

// ---------------------------------------------------------------------------
// Utfall
// ---------------------------------------------------------------------------

type Outcome = "tillåten" | "nekad" | "låst";
const NO_ACCESS_MESSAGE = "Du har inte åtkomst till den här sajten.";
let errorsAfterGuard = 0;
const errorSamples = new Map<string, string>();

function redirectUrl(err: unknown): string | null {
  const digest = (err as { digest?: unknown })?.digest;
  if (typeof digest !== "string" || !digest.startsWith("NEXT_REDIRECT")) return null;
  return digest.split(";")[2] ?? "";
}

function classifyRedirect(url: string): Outcome {
  if (url.includes("error=locked")) return "låst";
  if (url.includes("error=forbidden-permission") || url.includes("error=owner-only") || url.startsWith("/admin?error=forbidden") || url.startsWith("/login")) {
    return "nekad";
  }
  return "tillåten";
}

async function run(key: string, call: () => Promise<unknown>): Promise<Outcome> {
  // Actions loggar fel de själva hanterar (blob utan nyckel, mejl utan Resend) — tysta dem här.
  const quiet = { error: console.error, log: console.log };
  console.error = () => {};
  console.log = () => {};
  try {
    return await runLoud(key, call);
  } finally {
    console.error = quiet.error;
    console.log = quiet.log;
  }
}

async function runLoud(key: string, call: () => Promise<unknown>): Promise<Outcome> {
  try {
    const result = await call();
    if (result && typeof result === "object" && "ok" in result && (result as { ok: unknown }).ok === false) {
      const r = result as { error?: string; code?: string };
      if (r.code === "forbidden" || r.error === FORBIDDEN_PERMISSION_MESSAGE[0] || r.error === NO_ACCESS_MESSAGE) return "nekad";
      if (r.code === "locked" || r.error === SITE_LOCKED_MESSAGE[0]) return "låst";
    }
    return "tillåten";
  } catch (err) {
    const url = redirectUrl(err);
    if (url !== null) return classifyRedirect(url);
    // Ett fel EFTER guarden (t.ex. ogiltig testdata) — guarden släppte igenom.
    errorsAfterGuard += 1;
    if (!errorSamples.has(key)) errorSamples.set(key, err instanceof Error ? err.message.slice(0, 120) : String(err));
    return "tillåten";
  }
}

function userFor(role: RoleName): User {
  return role === "annan sajt" ? people.outsider : people[role];
}

function accessFor(role: RoleName): Access | null {
  switch (role) {
    case "ägare":
      return resolveAccess({ isAdmin: false, membershipRole: "owner" });
    case "redaktör":
      return resolveAccess({ isAdmin: false, membershipRole: "editor" });
    case "Skribent":
      return resolveAccess({ isAdmin: false, membershipRole: "editor", customRolePermissions: WRITER_PERMISSIONS });
    case "Säljare":
      return resolveAccess({ isAdmin: false, membershipRole: "editor", customRolePermissions: SELLER_PERMISSIONS });
    case "annan sajt":
      return null;
  }
}

function siteBoundWrites(): MatrixRow[] {
  return ACTION_MATRIX.filter((row) => row.access === "skriver" && !["public", "user", "admin"].includes(row.requirement.kind));
}

// ---------------------------------------------------------------------------

/**
 * Antal frågor som väntar på ett lås just nu. Egen anslutning ur poolen
 * (autocommit): pg_stat_activity läses som en ögonblicksbild per
 * transaktion, så frågan får inte ställas i en öppen transaktion.
 */
async function lockWaiters(): Promise<number> {
  const result = await db.execute(
    sql`select count(*)::int as n from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and pid <> pg_backend_pid()`,
  );
  const rows = (Array.isArray(result) ? result : (result as unknown as { rows: { n: number }[] }).rows) as { n: number }[];
  return Number(rows[0]?.n ?? 0);
}

let passed = 0;
async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    console.error(`  ✗ ${name}`);
    throw err;
  }
}

async function cleanup() {
  const old = await db.select({ id: sites.id }).from(sites).where(like(sites.slug, `${SLUG_PREFIX}%`));
  if (old.length) {
    const ids = old.map((s) => s.id);
    // Roller är NO ACTION mot medlemskap: ta medlemskapen först.
    await db.delete(memberships).where(inArray(memberships.siteId, ids));
    await db.delete(sites).where(inArray(sites.id, ids));
  }
  await db.delete(users).where(like(users.email, `%${EMAIL_DOMAIN}`));
}

async function sweep(draftMode: boolean) {
  const rows = siteBoundWrites();
  const mismatches: string[] = [];
  let calls = 0;
  for (const row of rows) {
    const key = `${row.file}#${row.name}`;
    for (const variant of FIXTURES[key] ?? []) {
      const path = row.paths ? row.paths.find((p) => p.key === variant.path) : undefined;
      if (row.paths && !path) throw new Error(`${key} [${variant.label}]: fixturen saknar giltig väg (path)`);
      const requirement = path?.requirement ?? row.requirement;
      for (const role of ROLES) {
        const site = await freshSite(draftMode);
        setUser(people["ägare"]);
        const prepared = await variant.prepare(site);
        setUser(userFor(role));
        const outcome = await run(key, prepared.call);
        setUser(null);
        calls += 1;
        const expectedAllowed = requirementAllows(requirement, {
          loggedIn: true,
          isAdmin: false,
          access: accessFor(role),
          draftMode: prepared.draftMode ?? draftMode,
          entities: prepared.entities,
          published: prepared.published,
        });
        const expected: Outcome = expectedAllowed ? "tillåten" : "nekad";
        if (outcome !== expected) {
          mismatches.push(`${row.name}${variant.label ? ` [${variant.label}]` : ""}${path ? ` (väg ${path.key})` : ""} som ${role}: väntade ${expected}, fick ${outcome}`);
        }
      }
    }
  }
  assert.deepEqual(mismatches, [], `avvikelser mot matrisen (utkastläge ${draftMode ? "på" : "av"}):\n${mismatches.join("\n")}`);
  return calls;
}

async function main() {
  if (process.env.DATABASE_DRIVER !== "pg") {
    console.log("Hoppar över: kräver DATABASE_DRIVER=pg och en lokal Postgres (se docs/RELEASE-1.0.md).");
    return;
  }
  await cleanup();

  const mk = async (name: string, local: string, createdAt?: Date) =>
    asUser(
      (
        await db
          .insert(users)
          .values({ email: `${local}${EMAIL_DOMAIN}`, name, role: "customer", emailVerifiedAt: new Date(), ...(createdAt ? { createdAt } : {}) })
          .returning()
      )[0],
    );
  people = {
    "ägare": await mk("Ägare Ägarsson", "agare"),
    "redaktör": await mk("Redaktör Redaktörsson", "redaktor"),
    Skribent: await mk("Sara Skribent", "skribent"),
    "Säljare": await mk("Sam Säljare", "saljare"),
    outsider: await mk("Annan Annansson", "annan"),
    extra: await mk("Extra Medlem", "extra"),
    lockedOwner: await mk("Låst Ägare", "last", new Date(Date.now() - 400 * 24 * 3600 * 1000)),
  };
  const [other] = await db.insert(sites).values({ name: "Annan sajt", slug: `${SLUG_PREFIX}annan`, createdByUserId: people.outsider.id }).returning({ id: sites.id });
  otherSiteId = other.id;
  await db.insert(memberships).values({ userId: people.outsider.id, siteId: otherSiteId, role: "owner" });

  await test("varje skrivande action som gäller en sajt har en fixture här (ny action → lägg till)", async () => {
    const missing = siteBoundWrites()
      .map((row) => `${row.file}#${row.name}`)
      .filter((key) => !FIXTURES[key] || FIXTURES[key].length === 0);
    assert.deepEqual(missing, []);
    const stale = Object.keys(FIXTURES).filter((key) => !ACTION_MATRIX.some((row) => `${row.file}#${row.name}` === key));
    assert.deepEqual(stale, []);
    // Varje väg i matrisen (poster, översättningar, Ångra via revision …) har minst en fixture,
    // och varje fixture på en rad med vägar pekar på en väg som finns.
    const uncovered: string[] = [];
    const unknown: string[] = [];
    for (const row of siteBoundWrites()) {
      const key = `${row.file}#${row.name}`;
      const variants = FIXTURES[key] ?? [];
      if (!row.paths) {
        for (const v of variants) if (v.path) unknown.push(`${key} [${v.label}] → ${v.path} (raden har inga vägar)`);
        continue;
      }
      for (const path of row.paths) if (!variants.some((v) => v.path === path.key)) uncovered.push(`${key} → ${path.key}`);
      for (const v of variants) if (!row.paths.some((p) => p.key === v.path)) unknown.push(`${key} [${v.label}] → ${v.path ?? "(ingen väg)"}`);
    }
    assert.deepEqual(uncovered, [], `vägar utan fixture: ${uncovered.join(", ")}`);
    assert.deepEqual(unknown, [], `fixtures utan väg i matrisen: ${unknown.join(", ")}`);
  });

  let total = 0;
  await test("alla skrivande actions × 5 roller stämmer med matrisen — utkastläge PÅ", async () => {
    total += await sweep(true);
  });
  await test("alla skrivande actions × 5 roller stämmer med matrisen — utkastläge AV", async () => {
    total += await sweep(false);
  });

  await test("låst sajt (billing): varje skrivning nekas ägaren utom säkerhetsventilen och det medvetet öppna", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_test_permissions_db";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_permissions_db";
    try {
      const probe = await freshSite(true, people.lockedOwner);
      assert.equal(await isSiteLocked(probe.id), true, "fixture-sajten ska vara låst");
      const wrong: string[] = [];
      for (const row of siteBoundWrites()) {
        const key = `${row.file}#${row.name}`;
        const variant = FIXTURES[key][0];
        const site = await freshSite(true, people.lockedOwner);
        setUser(people.lockedOwner);
        const prepared = await variant.prepare(site);
        // requestPublishAction: ägaren får inte begära (kan publicera själv) → prova som Skribent.
        const actor = row.name === "requestPublishAction" ? people.Skribent : people.lockedOwner;
        setUser(actor);
        const outcome = await run(key, prepared.call);
        setUser(null);
        total += 1;
        const expected: Outcome = row.billing === "ja" ? "låst" : "tillåten";
        if (outcome !== expected) wrong.push(`${row.name}: väntade ${expected}, fick ${outcome}`);
      }
      assert.deepEqual(wrong, [], wrong.join("\n"));
    } finally {
      delete process.env.STRIPE_SECRET_KEY;
      delete process.env.STRIPE_WEBHOOK_SECRET;
    }
  });

  await test("Begär publicering: Skribent sparar utkast på home → begär → ägaren ser den → publicerar → borta", async () => {
    const s = await freshSite(true);
    setUser(people.Skribent);
    const saved = await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Utkast från Skribent" }]);
    assert.equal(saved.ok, true);
    assert.equal(saved.ok && saved.mode, "draft");
    const requested = await publishRequestActions.requestPublishAction({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal(requested.ok, true, JSON.stringify(requested));
    // Skribent kan inte publicera själv.
    const selfPublish = await contentActions.publishContent({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal(selfPublish.ok, false);
    assert.equal(!selfPublish.ok && selfPublish.code, "forbidden");

    const ownerAccess = (await getSiteAccess(people["ägare"], s.id))!;
    const writerAccess = (await getSiteAccess(people.Skribent, s.id))!;
    const sellerAccess = (await getSiteAccess(people["Säljare"], s.id))!;
    const pending = await listPendingPublishRequests(s.id, ownerAccess);
    assert.equal(pending.length, 1);
    assert.equal(pending[0].requestedBy, "Sara Skribent");
    assert.equal(pending[0].title, "Startsida");
    assert.equal(pending[0].locale, "", "standardspråket lagras som ''");
    assert.equal((await listPendingPublishRequests(s.id, writerAccess)).length, 0);
    assert.equal((await listPendingPublishRequests(s.id, sellerAccess)).length, 0);

    setUser(people["ägare"]);
    const published = await contentActions.publishContent({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal(published.ok, true, JSON.stringify(published));
    setUser(null);
    assert.equal((await listPendingPublishRequests(s.id, ownerAccess)).length, 0);
    const left = await db.select().from(publishRequests).where(eq(publishRequests.siteId, s.id));
    assert.equal(left.length, 0, "clearPublishRequest efter publicering");
    const [block] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.id, s.homeBlockId));
    assert.equal(block.value, "Utkast från Skribent");
  });

  await test("Begär publicering: Förkasta tar bort begäran; utan utkast → no-draft; om-oss → nekad", async () => {
    const s = await freshSite(true);
    setUser(people.Skribent);
    const none = await publishRequestActions.requestPublishAction({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal(!none.ok && none.code, "no-draft");
    const about = await publishRequestActions.requestPublishAction({ siteId: s.id, type: "page", entityId: s.aboutId });
    assert.equal(!about.ok && about.code, "forbidden");
    await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Ett till utkast" }]);
    assert.equal((await publishRequestActions.requestPublishAction({ siteId: s.id, type: "page", entityId: s.homeId })).ok, true);
    const discarded = await contentActions.discardContentDraft({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal(discarded.ok, true);
    setUser(null);
    assert.equal((await db.select().from(publishRequests).where(eq(publishRequests.siteId, s.id))).length, 0);
  });

  await test("tenant: block, sidor och poster från en annan sajt ger ingen behörighet", async () => {
    const a = await freshSite(true);
    const b = await freshSite(true);
    setUser(people.Skribent);
    // Block från sajt B skickat till sajt A: ignoreras (ingen känd sida på A) — inget skrivs på B.
    await pageActions.updateBlocks(a.id, [{ blockId: b.homeBlockId, value: "Intrång" }]);
    const draftB = await getDraft({ siteId: b.id, type: "page", entityId: b.homeId });
    assert.equal(draftB, null);
    // Sida från B som mål på A → finns inte på A → nekad för egen roll.
    const cross = await contentActions.discardContentDraft({ siteId: a.id, type: "page", entityId: b.homeId });
    assert.equal(!cross.ok && cross.code, "forbidden");
    setUser(people.outsider);
    const outsider = await run("tenant", () => pageActions.updateBlocks(a.id, [{ blockId: a.homeBlockId, value: "x" }]));
    assert.equal(outsider, "nekad");
    setUser(null);
  });

  await test("aktivitetsloggen och menyn: Säljare ser förfrågningar, inte inlägg/medlemmar; menyn har samlingsmålen", async () => {
    const s = await freshSite(true);
    const rows = [
      { action: "quotes.status", detail: "Markerade Kund Kundssons förfrågan" },
      { action: "posts.update", detail: "Uppdaterade inlägget" },
      { action: "members.invite", detail: "Bjöd in x@y" },
      { action: "content.published", detail: "Publicerade: Startsida" },
    ];
    const seller = (await getSiteAccess(people["Säljare"], s.id))!;
    const writer = (await getSiteAccess(people.Skribent, s.id))!;
    const editor = (await getSiteAccess(people["redaktör"], s.id))!;
    assert.deepEqual(filterActivityRows(seller, rows).map((r) => r.action), ["quotes.status"]);
    assert.deepEqual(filterActivityRows(writer, rows).map((r) => r.action), ["posts.update", "content.published"]);
    assert.equal(filterActivityRows(editor, rows).length, 4);
    const nav = await getCustomRoleNav(people.Skribent);
    assert.deepEqual(nav[s.id]?.keys, ["pages.edit", "posts.edit", "collections.edit"]);
    assert.deepEqual(nav[s.id]?.collections, ["medarbetare"]);
    assert.equal((await getCustomRoleNav(people["redaktör"]))[s.id], undefined, "redaktör utan egen roll: menyn som idag");
  });

  await test("live-läget: Skribent kan inte ändra det publicerade (utkastläge AV)", async () => {
    const s = await freshSite(false);
    setUser(people.Skribent);
    const result = await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Direkt" }]);
    setUser(null);
    assert.equal(result.ok, false);
    const live = await loadLive({ siteId: s.id, type: "page", entityId: s.homeId });
    assert.equal((live?.data as PageData).blocks["hero.title"].value, "Hej");
    void applyPagePatch;
    void saveEntity;
  });

  await test("spara men inte publicera (utkastläge PÅ): Skribent sparar utkast för sida, inlägg, post och översättning — publicering nekas", async () => {
    const s = await freshSite(true);
    setUser(people.Skribent);
    // Sida (home)
    const page = await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Utkast" }]);
    assert.equal(page.ok && page.mode, "draft", JSON.stringify(page));
    // Inlägg (publicerat): utkast, det publicerade orört
    await run("savePost", () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "Utkasttitel" })));
    assert.ok(await getDraft({ siteId: s.id, type: "post", entityId: s.publishedPostId }), "inläggsutkast");
    // Post (publicerad): utkast
    const entry = await collectionActions.saveEntryAction(s.id, "medarbetare", s.publishedEntryId, { values: { namn: "Anna (utkast)" } });
    assert.equal(entry.ok && entry.mode, "draft", JSON.stringify(entry));
    // Översättningar (sida och post): utkast på språket
    for (const [type, id, field, value] of [
      ["page", s.homeId, "block:hero.title", "Hello"],
      ["entry", s.publishedEntryId, "entry:namn", "Anna EN"],
    ] as const) {
      const outcome = await run("saveTranslationAction", () => translationActions.saveTranslationAction(s.id, "en", type, id, fd({ [field]: value })));
      assert.equal(outcome, "tillåten", `översättning ${type}`);
      assert.ok(await getDraft({ siteId: s.id, type, entityId: id, locale: "en" }), `översättningsutkast ${type}`);
    }
    // Publicera nekas för alla
    const targets = [
      { siteId: s.id, type: "page" as const, entityId: s.homeId },
      { siteId: s.id, type: "post" as const, entityId: s.publishedPostId },
      { siteId: s.id, type: "entry" as const, entityId: s.publishedEntryId },
      { siteId: s.id, type: "page" as const, entityId: s.homeId, locale: "en" },
      { siteId: s.id, type: "entry" as const, entityId: s.publishedEntryId, locale: "en" },
    ];
    for (const t of targets) {
      const r = await contentActions.publishContent(t);
      assert.equal(!r.ok && r.code, "forbidden", `publicera ${t.type} ${t.locale ?? ""}`);
      const sch = await contentActions.scheduleContent(t, tomorrow, "08:00");
      assert.equal(!sch.ok && sch.code, "forbidden", `schemalägg ${t.type} ${t.locale ?? ""}`);
    }
    const pub = await collectionActions.setEntryPublishedAction(s.id, "medarbetare", s.publishedEntryId, true);
    assert.equal(pub.ok, false, "setEntryPublishedAction(true) nekas");
    setUser(null);
    // Live orört
    const [block] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.id, s.homeBlockId));
    assert.equal(block.value, "Hej");
    const [post] = await db.select({ title: posts.title }).from(posts).where(eq(posts.id, s.publishedPostId));
    assert.equal(post.title, "Publicerat");
    const [e] = await db.select({ data: entries.data }).from(entries).where(eq(entries.id, s.publishedEntryId));
    assert.deepEqual(e.data, { namn: "Anna" });
  });

  await test("spara men inte publicera (utkastläge AV): Skribent kan inte spara live (sida, inlägg, post, översättning)", async () => {
    const s = await freshSite(false);
    setUser(people.Skribent);
    assert.equal(await run("updateBlocks", () => pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "x" }])), "nekad");
    assert.equal(await run("savePost", () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "x" }))), "nekad");
    assert.equal(await run("saveEntryAction", () => collectionActions.saveEntryAction(s.id, "medarbetare", s.publishedEntryId, { values: { namn: "x" } })), "nekad");
    assert.equal(await run("saveTranslationAction", () => translationActions.saveTranslationAction(s.id, "en", "page", s.homeId, fd({ "block:hero.title": "x" }))), "nekad");
    setUser(null);
  });

  await test("sidor: redigeringsvyer och historik med ?locale= och typ=entry kräver enhetens behörighet", async () => {
    const s = await freshSite(true);
    const cases: { label: string; call: () => Promise<unknown>; allowed: Record<RoleName, boolean> }[] = [
      { label: "historik typ=entry (samma på alla språk)", call: () => requireHistoryView(s.id, { typ: "entry", id: s.publishedEntryId }), allowed: { "ägare": true, "redaktör": true, Skribent: true, "Säljare": false, "annan sajt": false } },
      { label: "historik typ=page om-oss", call: () => requireHistoryView(s.id, { typ: "page", id: s.aboutId }), allowed: { "ägare": true, "redaktör": true, Skribent: false, "Säljare": false, "annan sajt": false } },
      { label: "historik typ=services", call: () => requireHistoryView(s.id, { typ: "services", id: servicesEntityId(s.id) }), allowed: { "ägare": true, "redaktör": true, Skribent: false, "Säljare": false, "annan sajt": false } },
      { label: "sida home ?locale=en", call: () => requirePageViewById(s.id, s.homeId), allowed: { "ägare": true, "redaktör": true, Skribent: true, "Säljare": false, "annan sajt": false } },
      { label: "post ?locale=en", call: () => requireCollectionView(s.id, "medarbetare"), allowed: { "ägare": true, "redaktör": true, Skribent: true, "Säljare": false, "annan sajt": false } },
      { label: "översättningsvy entry", call: () => requireEntityView(s.id, "entry", s.publishedEntryId), allowed: { "ägare": true, "redaktör": true, Skribent: true, "Säljare": false, "annan sajt": false } },
      { label: "översättningsvy seo", call: () => requireEntityView(s.id, "seo", "home"), allowed: { "ägare": true, "redaktör": true, Skribent: false, "Säljare": false, "annan sajt": false } },
    ];
    const wrong: string[] = [];
    for (const c of cases) {
      for (const role of ROLES) {
        setUser(userFor(role));
        const outcome = await run(c.label, c.call);
        setUser(null);
        const expected: Outcome = c.allowed[role] ? "tillåten" : "nekad";
        if (outcome !== expected) wrong.push(`${c.label} som ${role}: väntade ${expected}, fick ${outcome}`);
      }
    }
    assert.deepEqual(wrong, [], wrong.join("\n"));
  });

  // -------------------------------------------------------------------------
  // Granskningen av release 1.0 (docs/RELEASE-1.0.md "Granskning och rättningar")
  // -------------------------------------------------------------------------

  await test("granskning 1: Skribent sparar i ett schemalagt utkast → schemaläggningen tas bort, ogranskad text publiceras aldrig", async () => {
    const s = await freshSite(true);
    const far = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const targets = [
      { label: "sida", t: { siteId: s.id, type: "page" as const, entityId: s.homeId } },
      { label: "inlägg", t: { siteId: s.id, type: "post" as const, entityId: s.publishedPostId } },
      { label: "post", t: { siteId: s.id, type: "entry" as const, entityId: s.publishedEntryId } },
      { label: "översättning", t: { siteId: s.id, type: "page" as const, entityId: s.homeId, locale: "en" } },
    ];
    // Ägaren sparar utkast och schemalägger.
    setUser(people["ägare"]);
    await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Ägarens text" }]);
    await run("savePost", () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "Ägarens titel" })));
    await collectionActions.saveEntryAction(s.id, "medarbetare", s.publishedEntryId, { values: { namn: "Anna (ägaren)" } });
    await run("saveTranslationAction", () => translationActions.saveTranslationAction(s.id, "en", "page", s.homeId, fd({ "block:hero.title": "Owner" })));
    for (const { label, t } of targets) {
      const r = await contentActions.scheduleContent(t, tomorrow, "08:00");
      assert.equal(r.ok, true, `schemalägg ${label}: ${JSON.stringify(r)}`);
    }
    // Skribenten (utan publiceringsrätt) sparar i samma utkast.
    setUser(people.Skribent);
    const page = await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Skribentens text" }]);
    assert.equal(page.ok && page.mode, "draft");
    assert.equal(page.ok && page.draft?.scheduledAt, null, "sparsvaret visar att schemaläggningen är borta");
    await run("savePost", () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "Skribentens titel" })));
    const entry = await collectionActions.saveEntryAction(s.id, "medarbetare", s.publishedEntryId, { values: { namn: "Anna (skribenten)" } });
    assert.equal(entry.ok, true, JSON.stringify(entry));
    await run("saveTranslationAction", () => translationActions.saveTranslationAction(s.id, "en", "page", s.homeId, fd({ "block:hero.title": "Writer" })));
    setUser(null);
    for (const { label, t } of targets) {
      const draft = await getDraft(t);
      assert.ok(draft, `utkastet finns kvar (${label})`);
      assert.equal(draft.scheduledAt, null, `schemaläggningen nollad (${label})`);
      assert.equal(draft.scheduledBy, null, `scheduled_by nollad (${label})`);
    }
    const logs = await db
      .select({ detail: auditLogs.detail })
      .from(auditLogs)
      .where(and(eq(auditLogs.siteId, s.id), eq(auditLogs.action, "content.schedule_canceled")));
    assert.equal(logs.length, 4, "en aktivitetsrad per borttagen schemaläggning");
    // Cron/lat publicering långt senare: inget av det ogranskade går live.
    const { publishDue } = await import("../lib/content/store");
    const due = await publishDue({ siteId: s.id, now: far });
    assert.equal(due.published, 0);
    const [block] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.id, s.homeBlockId));
    assert.equal(block.value, "Hej");
    const [post] = await db.select({ title: posts.title }).from(posts).where(eq(posts.id, s.publishedPostId));
    assert.equal(post.title, "Publicerat");

    // Den som HAR publiceringsrätt behåller sin schemaläggning när hen sparar.
    setUser(people["redaktör"]);
    assert.equal((await contentActions.scheduleContent(targets[0].t, tomorrow, "08:00")).ok, true);
    const again = await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Redaktörens text" }]);
    setUser(null);
    assert.ok(again.ok && again.draft?.scheduledAt, "redaktörens sparning behåller schemaläggningen");
    assert.ok((await getDraft(targets[0].t))?.scheduledAt);
  });

  await test("granskning 8: Begär publicering — högst 10 mejlutskick per användare och sajt och timme, begäran sparas ändå", async () => {
    const s = await freshSite(true);
    const s2 = await freshSite(true);
    const home: ContentEntity = { type: "page", pageSlug: "home" };
    const request = (siteId: string, by: User, entityId = randomUUID()) =>
      notifyPublishRequest({ siteId, entity: home, entityType: "page", entityId, entityLabel: "sidan Startsida", path: `/admin/sites/${siteId}`, requestedBy: by });
    const quiet = console.error;
    console.error = () => {};
    try {
      const results = [];
      for (let i = 0; i < 11; i += 1) results.push(await request(s.id, people.Skribent));
      assert.deepEqual(results.slice(0, 10).map((r) => r.rateLimited), Array(10).fill(false), "de tio första får mejla");
      assert.equal(results[10].rateLimited, true, "den elfte får inget mejl");
      assert.equal(results[10].userLimited, true);
      assert.equal(results[10].mailed, 0);
      const saved = await db.select().from(publishRequests).where(eq(publishRequests.siteId, s.id));
      assert.equal(saved.length, 11, "alla begäranden sparas");
      // Kvoten gäller per användare och sajt.
      assert.equal((await request(s2.id, people.Skribent)).rateLimited, false, "annan sajt: egen kvot");
      assert.equal((await request(s.id, people["redaktör"])).rateLimited, false, "annan användare: egen kvot");
      // Enhetens timspärr förbrukar ingen plats i kvoten.
      const same = randomUUID();
      assert.equal((await request(s2.id, people.Skribent, same)).rateLimited, false);
      for (let i = 0; i < 5; i += 1) assert.equal((await request(s2.id, people.Skribent, same)).userLimited, undefined);
      // Efter en timme börjar ett nytt fönster.
      await db.update(publishRequestQuota).set({ windowStart: new Date(Date.now() - 61 * 60 * 1000) }).where(eq(publishRequestQuota.siteId, s.id));
      assert.equal((await request(s.id, people.Skribent)).rateLimited, false, "nytt fönster");
    } finally {
      console.error = quiet;
    }
  });

  await test("granskning 9: radera utan publiceringsrätt — publiceras posten/inlägget under tiden raderas ingenting", async () => {
    const s = await freshSite(true);
    // En annan anslutning publicerar och håller radlåset tills raderingen (som har
    // passerat guarden med "opublicerad") står och väntar på låset.
    async function publishDuring(table: "posts" | "entries", id: string, action: () => Promise<unknown>): Promise<Outcome> {
      const other = new PgClient({ connectionString: process.env.DATABASE_URL });
      await other.connect();
      try {
        await other.query("begin");
        await other.query(`update ${table} set published = true, published_at = now() where id = $1`, [id]);
        const pending = run(`radera ${table}`, action);
        for (let i = 0; i < 300; i += 1) {
          const waiting = await lockWaiters();
          if (waiting > 0) break;
          await new Promise((resolve) => setTimeout(resolve, 10));
        }
        await other.query("commit");
        return await pending;
      } finally {
        await other.end();
      }
    }
    setUser(people.Skribent);
    const post = await publishDuring("posts", s.draftPostId, () => postActions.deletePost(s.id, s.draftPostId));
    const entry = await publishDuring("entries", s.draftEntryId, () => collectionActions.deleteEntryAction(s.id, "medarbetare", s.draftEntryId));
    setUser(null);
    assert.equal(post, "nekad", "inlägget publicerades under tiden → nekad");
    assert.equal(entry, "nekad", "posten publicerades under tiden → nekad");
    assert.equal((await db.select().from(posts).where(eq(posts.id, s.draftPostId))).length, 1, "det publicerade inlägget finns kvar");
    assert.equal((await db.select().from(entries).where(eq(entries.id, s.draftEntryId))).length, 1, "den publicerade posten finns kvar");
    // Utan kapplöpning: Skribent tar bort ett opublicerat inlägg som förut; ägaren tar bort det publicerade.
    const [extra] = await db.insert(posts).values({ siteId: s.id, slug: "extra", title: "Extra", published: false }).returning({ id: posts.id });
    setUser(people.Skribent);
    await run("deletePost", () => postActions.deletePost(s.id, extra.id));
    setUser(people["ägare"]);
    await run("deletePost", () => postActions.deletePost(s.id, s.draftPostId));
    setUser(null);
    assert.equal((await db.select().from(posts).where(inArray(posts.id, [extra.id, s.draftPostId]))).length, 0);
  });

  await test("granskning 10: Ångra två gånger samtidigt — bara en ångring går igenom", async () => {
    const s = await freshSite(false);
    setUser(people["ägare"]);
    await run("savePost", () => postActions.savePost(fd({ siteId: s.id, postId: s.publishedPostId, title: "Ändrad titel" })));
    const [log] = await db
      .select({ id: auditLogs.id })
      .from(auditLogs)
      .where(and(eq(auditLogs.siteId, s.id), eq(auditLogs.action, "posts.update")));
    assert.ok(log, "ångringsbar loggpost");
    const results = await Promise.all([0, 1, 2].map(() => undoActions.undoActivity(log.id)));
    setUser(null);
    assert.equal(results.filter((r) => r.ok).length, 1, JSON.stringify(results));
    assert.ok(results.filter((r) => !r.ok).every((r) => !r.ok && r.error === "Ändringen är redan ångrad."), JSON.stringify(results));
    const undoLogs = await db.select().from(auditLogs).where(and(eq(auditLogs.siteId, s.id), eq(auditLogs.action, "activity.undo")));
    assert.equal(undoLogs.length, 1, "en enda ångring loggad");
    const [post] = await db.select({ title: posts.title }).from(posts).where(eq(posts.id, s.publishedPostId));
    assert.equal(post.title, "Publicerat");
  });

  await test("granskning 11: sajtens layout publicerar förfallna utkast bara för medlemmar", async () => {
    const s = await freshSite(true);
    const { default: SiteLayout } = await import("../app/(sv)/admin/sites/[siteId]/layout");
    setUser(people["ägare"]);
    await pageActions.updateBlocks(s.id, [{ blockId: s.homeBlockId, value: "Förfallen" }]);
    setUser(null);
    const { contentDrafts } = await import("../lib/db/schema");
    await db.update(contentDrafts).set({ scheduledAt: new Date(Date.now() - 60_000) }).where(eq(contentDrafts.siteId, s.id));
    const homeValue = async () => (await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.id, s.homeBlockId)))[0].value;
    // Inloggad men inte medlem: inget publiceras (och layouten själv redirectar inte).
    setUser(people.outsider);
    await SiteLayout({ children: null, params: Promise.resolve({ siteId: s.id }) });
    assert.equal(await homeValue(), "Hej", "en icke-medlem satte igång publiceringen");
    // Medlem (vilken roll som helst): förfallna utkast publiceras.
    setUser(people["Säljare"]);
    await SiteLayout({ children: null, params: Promise.resolve({ siteId: s.id }) });
    setUser(null);
    assert.equal(await homeValue(), "Förfallen");
  });

  await test("granskning 12: aktivitetsloggen för updateBlocks nämner bara sajtens egna sidor", async () => {
    const s = await freshSite(false);
    const other = await freshSite(false);
    setUser(people["ägare"]);
    const result = await pageActions.updateBlocks(s.id, [
      { blockId: s.homeBlockId, value: "Ny rubrik" },
      { blockId: other.aboutBlockId, value: "Intrång" },
    ]);
    setUser(null);
    assert.equal(result.ok, true, JSON.stringify(result));
    const [log] = await db.select({ detail: auditLogs.detail }).from(auditLogs).where(and(eq(auditLogs.siteId, s.id), eq(auditLogs.action, "blocks.update")));
    assert.ok(log?.detail?.endsWith("på Startsida"), `loggraden räknade med en annan sajts sida: ${log?.detail}`);
    const [foreign] = await db.select({ value: blocks.value }).from(blocks).where(eq(blocks.id, other.aboutBlockId));
    assert.equal(foreign.value, "Om", "den andra sajtens block rördes inte");
  });

  await test("kontoradering anonymiserar release 1.0:s spår (revisioner, begäranden, poster, översättningar) och e-posten i aktivitetsloggen — admin raderar och användaren själv", async () => {
    const s = await freshSite(true);
    const [adminRow] = await db
      .insert(users)
      .values({ email: `admin-radering${EMAIL_DOMAIN}`, name: "Admin Raderare", role: "admin", emailVerifiedAt: new Date() })
      .returning();
    const admin = asUser(adminRow);
    const home = { siteId: s.id, type: "page" as const, entityId: s.homeId };
    const owner = people["ägare"];
    const ownerRevision = await recordRevision(home, "direct", { userId: owner.id, email: owner.email });
    assert.ok(ownerRevision);

    for (const how of ["admin raderar", "användaren avslutar själv"] as const) {
      const [row] = await db
        .insert(users)
        .values({ email: `radera-${how === "admin raderar" ? "a" : "b"}${EMAIL_DOMAIN}`, name: "Ska Raderas", role: "customer", emailVerifiedAt: new Date() })
        .returning();
      const victim = asUser(row);
      await db.insert(memberships).values({ userId: victim.id, siteId: s.id, role: "editor" });
      const revisionId = await recordRevision(home, "direct", { userId: victim.id, email: victim.email });
      assert.ok(revisionId);
      const entityId = randomUUID();
      await notifyPublishRequest({ siteId: s.id, entity: { type: "page", pageSlug: "home" }, entityType: "page", entityId, entityLabel: "sidan Startsida", path: `/admin/sites/${s.id}`, requestedBy: victim });
      await db.update(entries).set({ createdBy: victim.id, updatedBy: victim.id }).where(eq(entries.id, s.draftEntryId));
      await db
        .insert(contentTranslations)
        .values({ siteId: s.id, entityType: "page", entityId: s.homeId, locale: "en", data: {}, updatedBy: victim.id })
        .onConflictDoUpdate({ target: [contentTranslations.siteId, contentTranslations.entityType, contentTranslations.entityId, contentTranslations.locale], set: { updatedBy: victim.id } });
      // Aktivitetsloggen: en egen rad och en rad av ägaren som nämner adressen (annat skiftläge).
      const [ownLog] = await db
        .insert(auditLogs)
        .values({ userId: victim.id, userEmail: victim.email, siteId: s.id, action: "blocks.update", detail: "Ändrade texten på Startsida" })
        .returning({ id: auditLogs.id });
      const [mentionLog] = await db
        .insert(auditLogs)
        .values({ userId: owner.id, userEmail: owner.email, siteId: s.id, action: "members.invite", detail: `Bjöd in ${victim.email.toUpperCase()} som redaktör` })
        .returning({ id: auditLogs.id });
      const logsBefore = new Date(Date.now() - 1000);

      let url: string | null = null;
      if (how === "admin raderar") {
        setUser(admin);
        try {
          await userActions.deleteUserAction(victim.id);
        } catch (err) {
          url = redirectUrl(err);
        }
        assert.equal(url, "/admin/anvandare?deleted=1");
      } else {
        setUser(victim);
        // signOut i stubben kastar — kontot är då redan raderat.
        await assert.rejects(() => accountActions.closeAccountAction(fd({ confirmEmail: victim.email })), /signOut anropas inte i testet/);
      }
      setUser(null);

      assert.equal((await db.select({ id: users.id }).from(users).where(eq(users.id, victim.id))).length, 0, `${how}: kontot är borta`);
      const [rev] = await db.select().from(contentRevisions).where(eq(contentRevisions.id, revisionId));
      assert.equal(rev.createdBy, null, `${how}: revisionens created_by`);
      assert.equal(rev.createdByEmail, DELETED_USER_LABEL, `${how}: revisionens created_by_email`);
      const [request] = await db.select().from(publishRequests).where(and(eq(publishRequests.siteId, s.id), eq(publishRequests.entityId, entityId)));
      assert.ok(request, `${how}: begäran finns kvar`);
      assert.equal(request.requestedBy, null);
      assert.equal(request.requestedByEmail, DELETED_USER_LABEL, `${how}: begärans requested_by_email`);
      const [entry] = await db.select({ createdBy: entries.createdBy, updatedBy: entries.updatedBy }).from(entries).where(eq(entries.id, s.draftEntryId));
      assert.deepEqual(entry, { createdBy: null, updatedBy: null }, `${how}: postens created_by/updated_by`);
      const [translation] = await db
        .select({ updatedBy: contentTranslations.updatedBy })
        .from(contentTranslations)
        .where(and(eq(contentTranslations.siteId, s.id), eq(contentTranslations.entityId, s.homeId), eq(contentTranslations.locale, "en")));
      assert.equal(translation.updatedBy, null, `${how}: översättningens updated_by`);
      const leaks = await db
        .select({ id: contentRevisions.id })
        .from(contentRevisions)
        .where(eq(contentRevisions.createdByEmail, victim.email));
      assert.deepEqual(leaks, [], `${how}: ingen revision bär adressen`);

      const [own] = await db.select().from(auditLogs).where(eq(auditLogs.id, ownLog.id));
      assert.equal(own.userEmail, DELETED_USER_LABEL, `${how}: egna loggrader får "Borttagen användare"`);
      assert.equal(own.detail, "Ändrade texten på Startsida", `${how}: fritext utan adress rörs inte`);
      const [mention] = await db.select().from(auditLogs).where(eq(auditLogs.id, mentionLog.id));
      assert.equal(mention.userEmail, owner.email, `${how}: andras loggrader behåller sin avsändare`);
      assert.equal(mention.detail, `Bjöd in ${DELETED_USER_LABEL} som redaktör`, `${how}: adressen i andras fritext ersätts`);
      const logLeaks = await db
        .select({ id: auditLogs.id, action: auditLogs.action, detail: auditLogs.detail })
        .from(auditLogs)
        .where(sql`lower(${auditLogs.userEmail}) = lower(${victim.email}) or strpos(lower(coalesce(${auditLogs.detail}, '')), lower(${victim.email})) > 0`);
      assert.deepEqual(logLeaks, [], `${how}: ingen loggrad bär adressen — inte heller raderingens egen rad`);
      const deletionAction = how === "admin raderar" ? "users.delete" : "account.delete";
      const deletionLogs = await db
        .select({ detail: auditLogs.detail, userEmail: auditLogs.userEmail })
        .from(auditLogs)
        .where(and(eq(auditLogs.action, deletionAction), sql`${auditLogs.createdAt} >= ${logsBefore}`));
      assert.equal(deletionLogs.length, 1, `${how}: raderingen loggas en gång`);
      assert.ok(!deletionLogs[0].detail?.includes("Ska Raderas"), `${how}: raderingens rad saknar namnet`);
      if (how === "användaren avslutar själv") assert.equal(deletionLogs[0].userEmail, DELETED_USER_LABEL);
      else assert.equal(deletionLogs[0].userEmail, admin.email);
    }
    // Andras revisioner rörs inte.
    const [kept] = await db.select().from(contentRevisions).where(eq(contentRevisions.id, ownerRevision));
    assert.equal(kept.createdBy, owner.id);
    assert.equal(kept.createdByEmail, owner.email);
  });

  console.log(`\npermissions-db: ${passed} tester gröna (${total} anrop mot actions, ${errorsAfterGuard} fel efter guarden)`);
  if (errorSamples.size) {
    console.log("Fel efter guarden (guarden släppte igenom, testdatan räckte inte hela vägen — förväntat för vissa):");
    for (const [key, msg] of errorSamples) console.log(`  · ${key}: ${msg}`);
  }
  await cleanup();
}

main()
  .then(() => process.exit(0))
  .catch(async (err) => {
    console.error(err);
    try {
      await cleanup();
    } catch {
      // ignorera
    }
    process.exit(1);
  });
