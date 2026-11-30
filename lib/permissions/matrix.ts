/**
 * Behörighetsmatrisen (docs/RELEASE-1.0.md, "Behörighetsmatrisen"): varje
 * server action i lib/actions/*.ts (+ lib/auth-actions.ts) och varje
 * page.tsx/layout.tsx/route.ts under app/admin/ och app/api/ (utom
 * app/api/v1 med API-nyckel, stripe och cron).
 *
 * Ren data — används av
 * - scripts/permissions-test.ts (statiskt: varje export/fil måste ha en rad,
 *   och `verify` måste stå i funktionens kropp/filen — en ny action utan rad
 *   eller utan guard får testet att falla),
 * - scripts/permissions-db-test.ts (anropar varje skrivande action per roll
 *   och jämför tillåtet/nekat med `requirement`).
 *
 * Billing: "ja" = billing-guarden i samma anrop som behörigheten
 * (requireWritePermission/requireEntityWrite/check*-varianterna/requireSiteOwnerWrite).
 */
import type { Requirement } from "./rules";

export type Billing =
  | "ja"
  /** docs/BILLING.md: att ta bort åtkomst får aldrig blockeras (ta bort medlem, återkalla inbjudan, radera nyckel/sajt). */
  | "säkerhetsventil"
  /** Läsning eller egen session — ingen skrivning av sajtens innehåll. */
  | "nej (läser)"
  /** Gäller inte en sajt (konto, inloggning, admin). */
  | "ingen sajt"
  /** Medvetet öppet på låst sajt, se `note`. */
  | "medvetet öppet";

export type MatrixRow = {
  /** Sökväg från repo-roten. */
  file: string;
  /** Exportens namn (actions) eller "page"/"layout"/"GET"/"POST". */
  name: string;
  access: "läser" | "skriver";
  requirement: Requirement;
  /** Läsbar guard i tabellen. */
  guard: string;
  /** Text som måste finnas i funktionens kropp (actions) eller filen (sidor). Saknas för helt publika vägar. */
  verify?: string;
  billing: Billing;
  note?: string;
};

const OWNER_WRITE = "requireSiteOwnerWrite(siteId)";

/** Server actions. */
export const ACTION_MATRIX: readonly MatrixRow[] = [
  // --- konto, inloggning, admin (ingen sajt) ---
  { file: "lib/actions/account.ts", name: "changePasswordAction", access: "skriver", requirement: { kind: "user" }, guard: "requireUser()", verify: "requireUser()", billing: "ingen sajt" },
  { file: "lib/actions/account.ts", name: "closeAccountAction", access: "skriver", requirement: { kind: "user" }, guard: "requireUser()", verify: "requireUser()", billing: "ingen sajt" },
  { file: "lib/actions/auth.ts", name: "signupAction", access: "skriver", requirement: { kind: "public" }, guard: "publik (registrering)", billing: "ingen sajt" },
  { file: "lib/actions/auth.ts", name: "verifyEmailAction", access: "skriver", requirement: { kind: "public" }, guard: "engångstoken", verify: "consumeToken(token", billing: "ingen sajt" },
  { file: "lib/actions/auth.ts", name: "resendVerificationAction", access: "skriver", requirement: { kind: "public" }, guard: "publik (avslöjar inget)", billing: "ingen sajt" },
  { file: "lib/actions/auth.ts", name: "forgotPasswordAction", access: "skriver", requirement: { kind: "public" }, guard: "publik (avslöjar inget)", billing: "ingen sajt" },
  { file: "lib/actions/auth.ts", name: "resetPasswordWithTokenAction", access: "skriver", requirement: { kind: "public" }, guard: "engångstoken", verify: "token", billing: "ingen sajt" },
  { file: "lib/auth-actions.ts", name: "loginAction", access: "skriver", requirement: { kind: "public" }, guard: "Auth.js signIn", billing: "ingen sajt" },
  { file: "lib/auth-actions.ts", name: "loginWithGoogleAction", access: "skriver", requirement: { kind: "public" }, guard: "Auth.js signIn", verify: "signIn(", billing: "ingen sajt" },
  { file: "lib/auth-actions.ts", name: "logoutAction", access: "skriver", requirement: { kind: "public" }, guard: "Auth.js signOut", verify: "signOut(", billing: "ingen sajt" },
  { file: "lib/actions/billing.ts", name: "startCheckout", access: "skriver", requirement: { kind: "user" }, guard: "requireUser() (eget konto)", verify: "requireUser()", billing: "ingen sajt" },
  { file: "lib/actions/billing.ts", name: "openBillingPortal", access: "skriver", requirement: { kind: "user" }, guard: "requireUser() (eget konto)", verify: "requireUser()", billing: "ingen sajt" },
  { file: "lib/actions/billing-admin.ts", name: "grantExemptAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/billing-admin.ts", name: "revokeExemptAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/billing-admin.ts", name: "changeTrialAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/users.ts", name: "inviteUserAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/users.ts", name: "deleteUserAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/users.ts", name: "resetPasswordAction", access: "skriver", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "ingen sajt" },
  { file: "lib/actions/members.ts", name: "acceptInviteWithPasswordAction", access: "skriver", requirement: { kind: "public" }, guard: "inbjudningstoken", verify: "token", billing: "ingen sajt" },
  { file: "lib/actions/members.ts", name: "acceptInviteAction", access: "skriver", requirement: { kind: "user" }, guard: "requireUser() + inbjudningstoken (rätt e-post)", verify: "requireUser()", billing: "ingen sajt" },
  { file: "lib/actions/members.ts", name: "switchAccountForInviteAction", access: "skriver", requirement: { kind: "public" }, guard: "Auth.js signOut", verify: "signOut(", billing: "ingen sajt" },
  { file: "lib/actions/sites.ts", name: "createSite", access: "skriver", requirement: { kind: "user" }, guard: "requireUser() + canCreateSite (billing)", verify: "canCreateSite", billing: "ja", note: "Billing via canCreateSite (låst konto/gräns)." },

  // --- ägarsaker ---
  { file: "lib/actions/sites.ts", name: "updateSiteSettings", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/sites.ts", name: "regenerateRevalidateSecret", access: "skriver", requirement: { kind: "owner", capability: "integration" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/sites.ts", name: "createApiKey", access: "skriver", requirement: { kind: "owner", capability: "integration" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/sites.ts", name: "deleteApiKey", access: "skriver", requirement: { kind: "owner", capability: "integration" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "säkerhetsventil" },
  { file: "lib/actions/sites.ts", name: "removeSite", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "säkerhetsventil" },
  { file: "lib/actions/members.ts", name: "inviteMember", access: "skriver", requirement: { kind: "owner", capability: "members" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/members.ts", name: "resendInvite", access: "skriver", requirement: { kind: "owner", capability: "members" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/members.ts", name: "revokeInvite", access: "skriver", requirement: { kind: "owner", capability: "members" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "säkerhetsventil" },
  { file: "lib/actions/members.ts", name: "changeMemberRole", access: "skriver", requirement: { kind: "owner", capability: "members" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/members.ts", name: "removeMember", access: "skriver", requirement: { kind: "owner", capability: "members" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "säkerhetsventil" },
  { file: "lib/actions/roles.ts", name: "createRole", access: "skriver", requirement: { kind: "owner", capability: "roles" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/roles.ts", name: "updateRole", access: "skriver", requirement: { kind: "owner", capability: "roles" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/roles.ts", name: "deleteRole", access: "skriver", requirement: { kind: "owner", capability: "roles" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/structure.ts", name: "createPage", access: "skriver", requirement: { kind: "owner", capability: "structure" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/structure.ts", name: "renamePage", access: "skriver", requirement: { kind: "owner", capability: "structure" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/structure.ts", name: "deletePage", access: "skriver", requirement: { kind: "owner", capability: "structure" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/structure.ts", name: "createBlock", access: "skriver", requirement: { kind: "owner", capability: "structure" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/structure.ts", name: "deleteBlock", access: "skriver", requirement: { kind: "owner", capability: "structure" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/locales.ts", name: "addSiteLocale", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/locales.ts", name: "removeSiteLocale", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/locales.ts", name: "setSiteDefaultLocale", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/integration.ts", name: "checkConnection", access: "skriver", requirement: { kind: "owner", capability: "integration" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },
  { file: "lib/actions/seo.ts", name: "runSeoScoreNow", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja", note: "Oförändrat enligt Fas 4-tabellen (PageSpeed-kostnad)." },
  { file: "lib/actions/content.ts", name: "setDraftMode", access: "skriver", requirement: { kind: "owner", capability: "settings" }, guard: OWNER_WRITE, verify: OWNER_WRITE, billing: "ja" },

  // --- innehåll ---
  { file: "lib/actions/pages.ts", name: "updateBlocks", access: "skriver", requirement: { kind: "entities", entity: "page", action: "save" }, guard: 'checkBlocksAction(siteId, blockIds, "save") — varje berörd sidas slug', verify: 'checkBlocksAction(siteId, (updates ?? []).map((update) => update?.blockId), "save")', billing: "ja" },
  { file: "lib/actions/preview.ts", name: "startPreviewSession", access: "skriver", requirement: { kind: "permission", permission: "pages.edit" }, guard: 'checkBlocksAction(siteId, [], "edit") — pages.edit (någon sida)', verify: 'checkBlocksAction(siteId, [], "edit")', billing: "ja" },
  { file: "lib/actions/preview.ts", name: "setPreviewOverrides", access: "skriver", requirement: { kind: "entities", entity: "page", action: "edit" }, guard: 'checkBlocksAction(siteId, blockIds, "edit") — varje berörd sida', verify: '"edit")', billing: "ja", note: "Bara användarens egen förhandsgranskning — redigeringsrätt räcker, ingen publicering." },
  { file: "lib/actions/preview.ts", name: "endPreviewSession", access: "skriver", requirement: { kind: "member" }, guard: "requireSiteAccessDetails(siteId)", verify: "requireSiteAccessDetails(siteId)", billing: "nej (läser)", note: "Tar bara bort användarens egen session (städning)." },
  { file: "lib/actions/posts.ts", name: "savePost", access: "skriver", requirement: { kind: "entity", entity: "post", action: "save" }, guard: 'requireEntityAction(siteId, { type: "post" }, "save")', verify: 'requireEntityAction(siteId, { type: "post" }, "save")', billing: "ja" },
  { file: "lib/actions/posts.ts", name: "unpublishPost", access: "skriver", requirement: { kind: "entity", entity: "post", action: "publish" }, guard: 'requireEntityAction(siteId, { type: "post" }, "publish")', verify: 'requireEntityAction(siteId, { type: "post" }, "publish")', billing: "ja" },
  { file: "lib/actions/posts.ts", name: "deletePost", access: "skriver", requirement: { kind: "entity", entity: "post", action: "delete" }, guard: "requirePostDelete(siteId, postId) — publicerat: + content.publish", verify: "requirePostDelete(siteId, postId)", billing: "ja" },
  { file: "lib/actions/services.ts", name: "createService", access: "skriver", requirement: { kind: "entity", entity: "services", action: "save" }, guard: 'requireEntityAction(siteId, { type: "services" }, "save")', verify: 'requireEntityAction(siteId, { type: "services" }, "save")', billing: "ja" },
  { file: "lib/actions/services.ts", name: "updateService", access: "skriver", requirement: { kind: "entity", entity: "services", action: "save" }, guard: 'requireEntityAction(siteId, { type: "services" }, "save")', verify: 'requireEntityAction(siteId, { type: "services" }, "save")', billing: "ja" },
  { file: "lib/actions/services.ts", name: "deleteService", access: "skriver", requirement: { kind: "entity", entity: "services", action: "save" }, guard: 'requireEntityAction(siteId, { type: "services" }, "save")', verify: 'requireEntityAction(siteId, { type: "services" }, "save")', billing: "ja" },
  { file: "lib/actions/services.ts", name: "moveService", access: "skriver", requirement: { kind: "entity", entity: "services", action: "save" }, guard: 'requireEntityAction(siteId, { type: "services" }, "save")', verify: 'requireEntityAction(siteId, { type: "services" }, "save")', billing: "ja" },
  { file: "lib/actions/seo.ts", name: "createSeoMeta", access: "skriver", requirement: { kind: "entity", entity: "seo", action: "save" }, guard: 'requireEntityAction(siteId, { type: "seo" }, "save")', verify: 'requireEntityAction(siteId, { type: "seo" }, "save")', billing: "ja" },
  { file: "lib/actions/seo.ts", name: "updateSeoMeta", access: "skriver", requirement: { kind: "entity", entity: "seo", action: "save" }, guard: 'requireEntityAction(siteId, { type: "seo" }, "save")', verify: 'requireEntityAction(siteId, { type: "seo" }, "save")', billing: "ja" },
  { file: "lib/actions/seo.ts", name: "deleteSeoMeta", access: "skriver", requirement: { kind: "entity", entity: "seo", action: "publish" }, guard: 'requireEntityAction(siteId, { type: "seo" }, "publish") — tas bort live', verify: 'requireEntityAction(siteId, { type: "seo" }, "publish")', billing: "ja" },
  { file: "lib/actions/collections.ts", name: "saveEntryAction", access: "skriver", requirement: { kind: "entity", entity: "entry", action: "save" }, guard: "checkEntrySave(siteId, collectionKey, entryId) — collections.edit[nyckel]; publicerad post: + content.publish (sparas live tills poster får utkast)", verify: "checkEntrySave(siteId, collectionKey, entryId)", billing: "ja" },
  { file: "lib/actions/collections.ts", name: "setEntryPublishedAction", access: "skriver", requirement: { kind: "entity", entity: "entry", action: "publish" }, guard: 'writableActor(siteId, collectionKey, "publish") → checkEntryAction', verify: 'writableActor(siteId, collectionKey, "publish")', billing: "ja" },
  { file: "lib/actions/collections.ts", name: "deleteEntryAction", access: "skriver", requirement: { kind: "entity", entity: "entry", action: "delete" }, guard: "requireEntryDelete(siteId, collectionKey, entryId) — publicerad: + content.publish", verify: "requireEntryDelete(siteId, collectionKey, entryId)", billing: "ja" },
  { file: "lib/actions/collections.ts", name: "moveEntryAction", access: "skriver", requirement: { kind: "entity", entity: "entry", action: "publish" }, guard: 'writableActor(siteId, collectionKey, "publish") — ordningen skrivs live', verify: 'writableActor(siteId, collectionKey, "publish")', billing: "ja" },
  { file: "lib/actions/collections.ts", name: "reorderVisibleEntriesAction", access: "skriver", requirement: { kind: "entity", entity: "entry", action: "publish" }, guard: 'writableActor(siteId, collectionKey, "publish") — ordningen skrivs live', verify: 'writableActor(siteId, collectionKey, "publish")', billing: "ja" },
  { file: "lib/actions/content.ts", name: "publishContent", access: "skriver", requirement: { kind: "entity", entity: "page", action: "publish" }, guard: 'guard(target, "publish") → checkContentTarget; sedan clearPublishRequestFor', verify: 'guard(target, "publish")', billing: "ja", note: "Alla enhetstyper; page som exempel i testet." },
  { file: "lib/actions/content.ts", name: "discardContentDraft", access: "skriver", requirement: { kind: "entity", entity: "page", action: "discard" }, guard: 'guard(target, "discard") → checkContentTarget; sedan clearPublishRequestFor', verify: 'guard(target, "discard")', billing: "ja" },
  { file: "lib/actions/content.ts", name: "scheduleContent", access: "skriver", requirement: { kind: "entity", entity: "page", action: "publish" }, guard: 'guard(target, "publish") → checkContentTarget', verify: 'guard(target, "publish")', billing: "ja" },
  { file: "lib/actions/content.ts", name: "cancelContentSchedule", access: "skriver", requirement: { kind: "entity", entity: "page", action: "publish" }, guard: 'guard(target, "publish") → checkContentTarget', verify: 'guard(target, "publish")', billing: "ja" },
  { file: "lib/actions/content.ts", name: "restoreContentRevision", access: "skriver", requirement: { kind: "entity", entity: "page", action: "restore" }, guard: "requireRevisionRestore(siteId, revisionId) — enheten ur revisionen", verify: "requireRevisionRestore(siteId, revisionId)", billing: "ja" },
  { file: "lib/actions/undo.ts", name: "undoActivity", access: "skriver", requirement: { kind: "entities", entity: "page", action: "undo" }, guard: "checkUndoAction(entry.siteId, entry.undoData) — history.restore + redigera + content.publish per enhet", verify: "checkUndoAction(entry.siteId, entry.undoData)", billing: "ja" },
  { file: "lib/actions/translations.ts", name: "saveTranslationAction", access: "skriver", requirement: { kind: "entity", entity: "page", action: "save" }, guard: "requireTranslationSave(siteId, entityType, entityId) — samma behörighet som enheten; skrivs live tills översättningar får utkast", verify: "requireTranslationSave(siteId, entityType, entityId)", billing: "ja" },
  { file: "lib/actions/publish-request.ts", name: "requestPublishAction", access: "skriver", requirement: { kind: "entity", entity: "page", action: "request" }, guard: 'checkContentTarget(target, "request") + notifyPublishRequest', verify: 'checkContentTarget(target, "request")', billing: "ja" },
  { file: "lib/actions/media.ts", name: "deleteMedia", access: "skriver", requirement: { kind: "permission", permission: "media.manage" }, guard: 'checkWritePermission(user, siteId, "media.manage")', verify: '"media.manage"', billing: "ja" },
  { file: "lib/actions/quotes.ts", name: "setQuoteStatus", access: "skriver", requirement: { kind: "permission", permission: "quotes.manage" }, guard: 'requirePermission(siteId, "quotes.manage")', verify: 'requirePermission(siteId, "quotes.manage")', billing: "medvetet öppet", note: "BILLING.md: förfrågningar ska aldrig tappas; att markera/radera en förfrågan rör inte sajtens innehåll (som före fas 4)." },
  { file: "lib/actions/quotes.ts", name: "deleteQuote", access: "skriver", requirement: { kind: "permission", permission: "quotes.manage" }, guard: 'requirePermission(siteId, "quotes.manage")', verify: 'requirePermission(siteId, "quotes.manage")', billing: "medvetet öppet", note: "Som setQuoteStatus." },
];

/** Exporter i lib/actions som inte är server actions (filer utan "use server"). */
export const NON_ACTION_EXPORTS: readonly { file: string; reason: string }[] = [
  { file: "lib/actions/upload.ts", reason: "konstanter och rena hjälpare för uppladdning (ingen \"use server\")" },
];

/** Sidor, layouter och route handlers. */
export const PAGE_MATRIX: readonly MatrixRow[] = [
  { file: "app/admin/layout.tsx", name: "layout", access: "läser", requirement: { kind: "user" }, guard: "requireUser(); menyn filtreras med getCustomRoleNav (nycklar + samlingsmål)", verify: "getCustomRoleNav(user)", billing: "nej (läser)" },
  { file: "app/admin/page.tsx", name: "page", access: "läser", requirement: { kind: "user" }, guard: "requireUser(); trafik/SEO-poäng per sajt via sitesWithPermission", verify: "sitesWithPermission(user, siteIds", billing: "nej (läser)" },
  { file: "app/admin/abonnemang/page.tsx", name: "page", access: "läser", requirement: { kind: "user" }, guard: "requireUser() (eget konto)", verify: "requireUser()", billing: "nej (läser)" },
  { file: "app/admin/konto/page.tsx", name: "page", access: "läser", requirement: { kind: "user" }, guard: "requireUser() (eget konto)", verify: "requireUser()", billing: "nej (läser)" },
  { file: "app/admin/aktivitet/page.tsx", name: "page", access: "läser", requirement: { kind: "admin" }, guard: 'requireUser() + role === "admin"', verify: 'user.role !== "admin"', billing: "nej (läser)" },
  { file: "app/admin/anvandare/page.tsx", name: "page", access: "läser", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "nej (läser)" },
  { file: "app/admin/tillvaxt/page.tsx", name: "page", access: "läser", requirement: { kind: "admin" }, guard: "requireAdmin()", verify: "requireAdmin()", billing: "nej (läser)" },
  { file: "app/admin/sites/new/page.tsx", name: "page", access: "läser", requirement: { kind: "user" }, guard: "requireUser()", verify: "requireUser()", billing: "nej (läser)" },
  { file: "app/admin/reveal/consume/route.ts", name: "POST", access: "skriver", requirement: { kind: "public" }, guard: "ingen — raderar bara den egna engångscookien", billing: "ingen sajt" },
  { file: "app/admin/sites/[siteId]/layout.tsx", name: "layout", access: "läser", requirement: { kind: "public" }, guard: "ingen behörighet (lat publicering av förfallna utkast); varje sida kontrollerar själv", verify: "publishDueLazily(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/page.tsx", name: "page", access: "läser", requirement: { kind: "member" }, guard: "requireSiteAccessDetails; kort, genvägar, utkast (filterEntityItems), Väntar på publicering (listPendingPublishRequests) och logg (filterActivityRows) per behörighet", verify: "requireSiteAccessDetails(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/aktivitet/page.tsx", name: "page", access: "läser", requirement: { kind: "member" }, guard: "requireSiteAccessDetails + filterActivityRows; Ångra bara med history.restore + content.publish", verify: "filterActivityRows(", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/forfragningar/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "quotes.view" }, guard: 'requirePermission(siteId, "quotes.view")', verify: 'requirePermission(siteId, "quotes.view")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/forfragningar/[quoteId]/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "quotes.view" }, guard: 'requirePermission(siteId, "quotes.view")', verify: 'requirePermission(siteId, "quotes.view")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/historik/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "page", action: "view" }, guard: "requireHistoryView(siteId, searchParams) — enhetens behörighet; Återställ visas med canEntityAction restore", verify: "requireHistoryView(siteId, await searchParams)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/installningar/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "settings" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/integration/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "integration" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/medlemmar/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "members" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/roller/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "roles" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/roller/ny/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "roles" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/roller/[roleId]/page.tsx", name: "page", access: "läser", requirement: { kind: "owner", capability: "roles" }, guard: "requireSiteOwner(siteId)", verify: "requireSiteOwner(siteId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/media/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "media.manage" }, guard: 'requirePermission(siteId, "media.manage")', verify: 'requirePermission(siteId, "media.manage")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/oversattningar/page.tsx", name: "page", access: "läser", requirement: { kind: "any", permissions: ["pages.edit", "posts.edit", "services.edit", "seo.edit", "collections.edit"] }, guard: "requireAnyPermission(CONTENT_EDIT_KEYS) + filterTranslationOverview", verify: "filterTranslationOverview(siteId, access", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/oversattningar/redigera/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "page", action: "view" }, guard: "requireEntityView(siteId, type, id) — enhetens behörighet", verify: "requireEntityView(siteId, query.type, query.id)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/pages/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "pages.edit" }, guard: 'requirePermission(siteId, "pages.edit"); listan filtreras per slug', verify: 'hasPermission(permission, "pages.edit", page.slug)', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/pages/[pageId]/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "page", action: "view" }, guard: "requirePageViewById(siteId, pageId) + draftAccessFor (sparraden)", verify: "requirePageViewById(siteId, pageId)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/posts/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "posts.edit" }, guard: 'requirePermission(siteId, "posts.edit")', verify: 'requirePermission(siteId, "posts.edit")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/posts/new/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "posts.edit" }, guard: 'requirePermission(siteId, "posts.edit")', verify: 'requirePermission(siteId, "posts.edit")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/posts/[postId]/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "posts.edit" }, guard: 'requirePermission(siteId, "posts.edit") + draftAccessFor', verify: 'requirePermission(siteId, "posts.edit")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/samlingar/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "collections.edit" }, guard: 'requirePermission(siteId, "collections.edit"); listan filtreras per nyckel', verify: 'hasPermission(permission, "collections.edit", row.key)', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/samlingar/[key]/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "entry", action: "view" }, guard: "requireCollectionView(siteId, key)", verify: "requireCollectionView(siteId, rawKey)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/samlingar/[key]/ny/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "entry", action: "view" }, guard: "requireCollectionView(siteId, key)", verify: "requireCollectionView(siteId, rawKey)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/samlingar/[key]/[entryId]/page.tsx", name: "page", access: "läser", requirement: { kind: "entity", entity: "entry", action: "view" }, guard: "requireCollectionView(siteId, key)", verify: "requireCollectionView(siteId, rawKey)", billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/seo/page.tsx", name: "page", access: "läser", requirement: { kind: "any", permissions: ["seo.edit", "traffic.view"] }, guard: 'requireAnyPermission(siteId, ["seo.edit", "traffic.view"]); delarna per behörighet', verify: 'requireAnyPermission(siteId, ["seo.edit", "traffic.view"])', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/seo/[seoId]/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "seo.edit" }, guard: 'requirePermission(siteId, "seo.edit") + draftAccessFor', verify: 'requirePermission(siteId, "seo.edit")', billing: "nej (läser)" },
  { file: "app/admin/sites/[siteId]/services/page.tsx", name: "page", access: "läser", requirement: { kind: "permission", permission: "services.edit" }, guard: 'requirePermission(siteId, "services.edit") + draftAccessFor', verify: 'requirePermission(siteId, "services.edit")', billing: "nej (läser)" },
  { file: "app/api/auth/[...nextauth]/route.ts", name: "GET/POST", access: "skriver", requirement: { kind: "public" }, guard: "Auth.js-handlers", verify: "handlers", billing: "ingen sajt" },
  { file: "app/api/indexnow-key/[key]/route.ts", name: "GET", access: "läser", requirement: { kind: "public" }, guard: "publik nyckelfil (IndexNow)", billing: "ingen sajt" },
  { file: "app/api/stats/route.ts", name: "GET", access: "läser", requirement: { kind: "public" }, guard: "Bearer STATS_TOKEN (timingSafeEqual), inga personuppgifter", verify: "timingSafeEqual", billing: "ingen sajt" },
  { file: "app/api/upload/route.ts", name: "POST", access: "skriver", requirement: { kind: "any", permissions: ["media.manage", "pages.edit", "posts.edit", "services.edit", "seo.edit", "collections.edit"] }, guard: "requireUser + checkUploadPermission (media.manage eller någon innehållsbehörighet) + billing", verify: "checkUploadPermission(user, siteId)", billing: "ja" },
];

/** Kataloger som INTE ingår i sidmatrisen (egen auth). */
export const PAGE_MATRIX_EXCLUDED_PREFIXES = ["app/api/v1/", "app/api/stripe/", "app/api/cron/"] as const;
