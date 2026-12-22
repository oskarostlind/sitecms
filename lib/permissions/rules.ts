/**
 * Rena regler för behörigheterna i hela panelen (docs/RELEASE-1.0.md,
 * "Behörighetsmatrisen"). Inga DB-, Next- eller nätverksimporter — används av
 * servern (lib/permissions/content-guard.ts), av klientkomponenter (menyn)
 * och av testerna (scripts/permissions-test.ts, scripts/permissions-db-test.ts).
 */
import {
  can,
  canAny,
  canEditAnyContent,
  canEditEntity,
  canPublishEntity,
  canRequestPublish,
  canRestoreEntity,
  canSaveEntity,
  type Access,
  type ContentEntity,
  type OwnerCapability,
  type PermissionKey,
  type PermissionScope,
} from "./index";

// ---------------------------------------------------------------------------
// Enhetsåtgärder
// ---------------------------------------------------------------------------

/**
 * Vad en action gör med en innehållsenhet:
 * - `save`    spara (utkast i utkastläge, annars live) — canSaveEntity
 * - `publish` publicera/schemalägga/avbryta schemaläggning, och allt annat som
 *             skriver live oavsett utkastläge (avpublicera, sortera poster,
 *             ta bort SEO) — canPublishEntity
 * - `restore` återställ från historiken — canRestoreEntity
 * - `discard` förkasta utkast — canEditEntity
 * - `delete`  ta bort: publicerad enhet = `publish`, opublicerad = `discard`
 * - `undo`    Ångra i aktivitetsloggen — skriver alltid live: canRestoreEntity
 *             med utkastläge av (history.restore + redigera + publicera)
 * - `request` Begär publicering — canRequestPublish
 * - `edit`    ändra något som bara gäller den egna sessionen (förhandsgranskning)
 * - `view`    öppna enheten (redigeringsvy, historik) — canEditEntity
 */
export type EntityAction = "save" | "publish" | "restore" | "discard" | "delete" | "undo" | "request" | "edit" | "view";

export type EntityActionContext = {
  draftMode: boolean;
  /** Bara för `delete`: är enheten publicerad (syns på sajten) just nu? */
  published?: boolean;
};

export function canEntityAction(
  access: Access | null | undefined,
  entity: ContentEntity,
  action: EntityAction,
  ctx: EntityActionContext,
): boolean {
  switch (action) {
    case "save":
      return canSaveEntity(access, entity, ctx.draftMode);
    case "publish":
      return canPublishEntity(access, entity);
    case "restore":
      return canRestoreEntity(access, entity, ctx.draftMode);
    case "undo":
      return canRestoreEntity(access, entity, false);
    case "delete":
      return ctx.published === false ? canEditEntity(access, entity) : canPublishEntity(access, entity);
    case "request":
      return canRequestPublish(access, entity, ctx.draftMode);
    case "discard":
    case "edit":
    case "view":
      return canEditEntity(access, entity);
  }
}

/**
 * Typ + id från content_drafts/content_revisions/publish_requests/översättningar
 * → enheten behörigheten gäller. `lookup` ger sidans slug (pages.id → slug) och
 * postens samlingsnyckel (entries.id → collections.key), båda redan begränsade
 * till sajten. null = okänd typ eller enheten finns inte på sajten.
 */
export function contentEntityFromRef(
  type: string,
  entityId: string,
  lookup: { pageSlug: (pageId: string) => string | null | undefined; entryCollection: (entryId: string) => string | null | undefined },
): ContentEntity | null {
  switch (type) {
    case "page": {
      const slug = lookup.pageSlug(entityId);
      return slug ? { type: "page", pageSlug: slug } : null;
    }
    case "post":
      return { type: "post" };
    case "services":
      return { type: "services" };
    case "seo":
      return { type: "seo" };
    case "entry": {
      const key = lookup.entryCollection(entityId);
      return key ? { type: "entry", collectionKey: key } : null;
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Krav i behörighetsmatrisen
// ---------------------------------------------------------------------------

export type EntityKind = ContentEntity["type"];

export type Requirement =
  /** Ingen inloggning (formulär med token, inloggning, registrering). */
  | { kind: "public" }
  /** Inloggad, gäller det egna kontot — ingen sajt. */
  | { kind: "user" }
  /** users.role = 'admin'. */
  | { kind: "admin" }
  /** Medlem på sajten med vilken roll som helst. */
  | { kind: "member" }
  /** Ägarsak (ägare/admin). */
  | { kind: "owner"; capability: OwnerCapability }
  /** En behörighet utan mål. */
  | { kind: "permission"; permission: PermissionKey }
  /** Minst en av behörigheterna. */
  | { kind: "any"; permissions: readonly PermissionKey[] }
  /** Åtgärd på en innehållsenhet (målet — sidans slug, samlingens nyckel — kommer från anropet). */
  | { kind: "entity"; entity: EntityKind; action: EntityAction }
  /** Åtgärd på flera enheter i ett anrop (block på flera sidor): alla måste tillåtas. */
  | { kind: "entities"; entity: EntityKind; action: EntityAction };

export type RequirementContext = {
  loggedIn: boolean;
  isAdmin: boolean;
  /** Åtkomst på sajten (null = inte medlem). */
  access: Access | null;
  draftMode: boolean;
  /** Konkreta enheter som anropet gäller (för entity/entities). */
  entities?: ContentEntity[];
  published?: boolean;
};

/** Släpper kravet igenom anropet? (Billing räknas inte här — se `billing` i matrisen.) */
export function requirementAllows(req: Requirement, ctx: RequirementContext): boolean {
  switch (req.kind) {
    case "public":
      return true;
    case "user":
      return ctx.loggedIn;
    case "admin":
      return ctx.loggedIn && ctx.isAdmin;
    case "member":
      return ctx.access !== null;
    case "owner":
      return can(ctx.access, req.capability);
    case "permission":
      return can(ctx.access, req.permission);
    case "any":
      return canAny(ctx.access, req.permissions);
    case "entity":
    case "entities": {
      if (!ctx.access) return false;
      const list = ctx.entities ?? [];
      if (list.length === 0) return false;
      return list.every((e) => canEntityAction(ctx.access, e, req.action, { draftMode: ctx.draftMode, published: ctx.published }));
    }
  }
}

/** Läsbar form av kravet (matristabellen i docs/RELEASE-1.0.md). */
export function describeRequirement(req: Requirement): string {
  switch (req.kind) {
    case "public":
      return "ingen inloggning";
    case "user":
      return "inloggad (eget konto)";
    case "admin":
      return "admin";
    case "member":
      return "medlem (alla roller)";
    case "owner":
      return `ägare (${req.capability})`; // ui-lang-ok: matrisens beskrivning (tester), visas inte i panelen
    case "permission":
      return req.permission;
    case "any":
      return req.permissions.join(" eller ");
    case "entity":
    case "entities":
      return `${ENTITY_PERMISSION_LABEL[req.entity]} · ${ENTITY_ACTION_LABEL[req.action]}`;
  }
}

const ENTITY_PERMISSION_LABEL: Record<EntityKind, string> = {
  page: "pages.edit[slug]",
  post: "posts.edit",
  services: "services.edit",
  seo: "seo.edit",
  entry: "collections.edit[nyckel]",
};

const ENTITY_ACTION_LABEL: Record<EntityAction, string> = {
  save: "spara (utkastläge: redigera; annars + content.publish)", // ui-lang-ok: matrisens beskrivning (tester), visas inte i panelen
  publish: "+ content.publish",
  restore: "+ history.restore (utan utkastläge + content.publish)", // ui-lang-ok: matrisens beskrivning (tester), visas inte i panelen
  discard: "redigera",
  delete: "publicerad: + content.publish, annars redigera",
  undo: "+ history.restore + content.publish",
  request: "redigera, utkastläge, saknar content.publish", // ui-lang-ok: matrisens beskrivning (tester), visas inte i panelen
  edit: "redigera",
  view: "redigera (läsa)", // ui-lang-ok: matrisens beskrivning (tester), visas inte i panelen
};

// ---------------------------------------------------------------------------
// Aktivitetsloggen
// ---------------------------------------------------------------------------

/**
 * Vad som krävs för att se en rad i sajtens aktivitetslogg. `detail` kan
 * nämna innehåll (namn ur förfrågningar, sidtitlar, e-postadresser till
 * inbjudna) — en egen roll ser bara rader för delar den själv får se.
 * Ägare och redaktörer (alla behörigheter) ser allt som förut.
 *
 * - "owner": ägarsaker (medlemmar, roller, integration, inställningar, struktur …)
 * - "content": någon innehållsbehörighet (rader som kan gälla flera sorters innehåll)
 * - en behörighet: rader för just den delen
 * Okänd action-nyckel → "owner" (fail closed).
 */
export type ActivityRequirement = PermissionKey | "content" | "owner";

const ACTIVITY_PREFIXES: [prefix: string, requirement: ActivityRequirement][] = [
  ["blocks.update", "pages.edit"],
  ["blocks.", "owner"], // blocks.create / blocks.delete = struktur
  ["pages.", "owner"], // pages.create / update / delete = struktur
  ["posts.", "posts.edit"],
  ["services.", "services.edit"],
  ["seo.score.", "seo.edit"],
  ["seo.", "seo.edit"],
  ["media.", "media.manage"],
  ["quotes.", "quotes.view"],
  ["quote.", "quotes.view"],
  ["entries.", "collections.edit"],
  ["collections.", "collections.edit"],
  ["content.", "content"],
  ["translations.", "content"],
  ["activity.undo", "content"],
];

export function activityRequirement(action: string): ActivityRequirement {
  for (const [prefix, requirement] of ACTIVITY_PREFIXES) {
    if (prefix.endsWith(".") ? action.startsWith(prefix) : action === prefix || action.startsWith(`${prefix}.`)) {
      return requirement;
    }
  }
  return "owner";
}

export function canSeeActivity(access: Access | null | undefined, action: string): boolean {
  if (!access) return false;
  if (access.isOwner) return true;
  const requirement = activityRequirement(action);
  if (requirement === "owner") return false;
  if (requirement === "content") return canEditAnyContent(access);
  return can(access, requirement);
}

/**
 * Den faktiska regeln för loggen: ägare ser allt; redaktör UTAN egen roll ser
 * allt som idag (även ägarsakernas rader); egen roll filtreras med canSeeActivity.
 */
export function canSeeActivityForRole(access: Access | null | undefined, hasCustomRole: boolean, action: string): boolean {
  if (!access) return false;
  if (access.isOwner || !hasCustomRole) return true;
  return canSeeActivity(access, action);
}

// ---------------------------------------------------------------------------
// Sparraden
// ---------------------------------------------------------------------------

/** Sparradens behörigheter (components/admin/DraftBar.tsx). Utelämnad = som förut (allt). */
export type DraftAccess = {
  /** Får publicera/schemalägga enheten. */
  canPublish: boolean;
  /** Får bara spara utkast → visa "Begär publicering". */
  canRequestPublish: boolean;
  /** Väntande begäran: vem och när (ISO). */
  request: { by: string; at: string } | null;
};

// ---------------------------------------------------------------------------
// Menyn
// ---------------------------------------------------------------------------

/** Egen roll i menyn: behörighetsnycklar som ger något + samlingsmålen. */
export type CustomRoleNavEntry = {
  keys: PermissionKey[];
  /** collections.edit: "all", en lista av nycklar, eller null (ingen behörighet). */
  collections: PermissionScope | null;
};

/** Samlingsraderna i menyn för en egen roll (null-scope → inga rader). */
export function filterCollectionNav<T extends { key: string }>(items: readonly T[], scope: PermissionScope | null | undefined): T[] {
  if (!scope) return [];
  if (scope === "all") return [...items];
  return items.filter((item) => scope.includes(item.key));
}
