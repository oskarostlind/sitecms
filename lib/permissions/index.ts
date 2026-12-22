/**
 * Behörigheter och egna roller (fas 4, docs/RELEASE-1.0.md "Fas 4").
 *
 * Ren modul: inga DB-, Next- eller nätverksimporter. Används av servern
 * (lib/permissions/guard.ts, actions), av klientkomponenter (menyn i
 * AdminShell) och av enhetstesterna (scripts/permissions-test.ts).
 *
 * Modell
 * - Fasta roller: `owner` (allt, inklusive ägarsaker) och `editor` (alla
 *   behörigheter i PERMISSION_KEYS — dvs. allt innehåll + publicera, precis
 *   som redaktörer kan idag). Admin (users.role = 'admin') är ägare överallt.
 * - Egen roll: ett redaktörsmedlemskap med `custom_role_id`. Då gäller
 *   rollens behörigheter i stället för redaktörens.
 * - Ägarsaker (OWNER_CAPABILITIES) går ALDRIG att dela ut via en egen roll:
 *   de finns inte i PERMISSION_KEYS, validatePermissions avvisar dem och
 *   parsePermissions slänger dem.
 *
 * Lagringsformat (site_roles.permissions, jsonb), normaliserat:
 *   { "pages.edit": "all" | ["home", "om-oss"], "posts.edit": true, … }
 * En behörighet som saknas är inte beviljad. Listor är sorterade och unika.
 */

// Modulen har inga beroenden (testas), därför en egen motsvarighet till tx()/UiText i lib/ui-lang.ts.
type UiText = readonly [sv: string, en: string];
const tx = (sv: string, en: string): UiText => [sv, en];
/** Väljer språk ur ett par. `t` från lib/ui-lang.ts passar; standard är svenska. */
type Pick2 = (text: UiText) => string;
const swedish: Pick2 = (text) => text[0];

// ---------------------------------------------------------------------------
// Behörighetslistan
// ---------------------------------------------------------------------------

export const PERMISSION_KEYS = [
  "pages.edit",
  "posts.edit",
  "services.edit",
  "seo.edit",
  "media.manage",
  "collections.edit",
  "content.publish",
  "quotes.view",
  "quotes.manage",
  "traffic.view",
  "history.restore",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

/** Behörigheter som gäller "alla" eller en lista av mål (sidor resp. samlingar). */
export const SCOPED_PERMISSION_KEYS = ["pages.edit", "collections.edit"] as const;
export type ScopedPermissionKey = (typeof SCOPED_PERMISSION_KEYS)[number];
export type FlagPermissionKey = Exclude<PermissionKey, ScopedPermissionKey>;

/** "all" eller en (icke-tom) lista av page-slugs / samlingsnycklar. */
export type PermissionScope = "all" | string[];

export type PermissionSet = {
  [K in ScopedPermissionKey]?: PermissionScope;
} & {
  [K in FlagPermissionKey]?: true;
};

/** Innehållsbehörigheter som ger rätt att redigera något (och därmed spara utkast). */
export const CONTENT_EDIT_KEYS = [
  "pages.edit",
  "posts.edit",
  "services.edit",
  "seo.edit",
  "collections.edit",
] as const satisfies readonly PermissionKey[];
export type ContentEditKey = (typeof CONTENT_EDIT_KEYS)[number];

/** Ägarsaker — kräver ägare eller admin, kan aldrig ingå i en egen roll. */
export const OWNER_CAPABILITIES = [
  "settings",
  "members",
  "roles",
  "integration",
  "structure",
  "billing",
] as const;
export type OwnerCapability = (typeof OWNER_CAPABILITIES)[number];

export type Capability = PermissionKey | OwnerCapability;

// ---------------------------------------------------------------------------
// Gränser
// ---------------------------------------------------------------------------

export const PERMISSION_LIMITS = {
  /** Max antal mål i en lista (sidor/samlingar). */
  maxScopeItems: 200,
  /** Max längd på en page-slug / samlingsnyckel. */
  maxTargetLength: 100,
  /** Max storlek på det serialiserade objektet (byte, ungefär). */
  maxJsonBytes: 16_000,
  /** Rollnamn och beskrivning. */
  maxNameLength: 60,
  maxDescriptionLength: 300,
  /** Egna roller per sajt (samma som MAX_SITE_ROLES i schema.ts). */
  maxRolesPerSite: 20,
} as const;

/** Samma mönster som page-slugs i schema-sync (lib/schema-validate.ts) och fas 2:s samlingsnycklar. */
export const TARGET_PATTERN = /^[a-z0-9][a-z0-9._-]*$/;

// ---------------------------------------------------------------------------
// Etiketter (svenska och engelska, lib/ui-lang.ts)
// ---------------------------------------------------------------------------

export type PermissionGroup = "content" | "publishing" | "inbox" | "insight";

export const PERMISSION_GROUP_LABELS: Record<PermissionGroup, UiText> = {
  content: tx("Innehåll", "Content"),
  publishing: tx("Publicering och historik", "Publishing and history"),
  inbox: tx("Förfrågningar", "Quote requests"),
  insight: tx("Statistik", "Statistics"),
};

export const PERMISSION_INFO: Record<PermissionKey, { label: UiText; description: UiText; group: PermissionGroup }> = {
  "pages.edit": {
    label: tx("Redigera sidor", "Edit pages"),
    description: tx(
      "Ändra texter och bilder på sajtens sidor — alla sidor eller bara de du väljer. Att skapa och ta bort sidor eller fält är alltid ägarens sak.",
      "Change text and images on the site's pages — all pages or only the ones you choose. Creating and deleting pages or fields is always up to the owner.",
    ),
    group: "content",
  },
  "posts.edit": {
    label: tx("Redigera inlägg", "Edit posts"),
    description: tx(
      "Skriva nya inlägg och ändra eller ta bort befintliga.",
      "Write new posts and change or delete existing ones.",
    ),
    group: "content",
  },
  "services.edit": {
    label: tx("Redigera tjänster & priser", "Edit services & prices"),
    description: tx(
      "Lägga till, ändra, sortera och ta bort tjänster och priser.",
      "Add, change, reorder and delete services and prices.",
    ),
    group: "content",
  },
  "seo.edit": {
    label: tx("Redigera SEO", "Edit SEO"),
    description: tx(
      "Ändra hur sidorna visas i Google: titel, beskrivning och delningsbild.",
      "Change how the pages appear in Google: title, description and sharing image.",
    ),
    group: "content",
  },
  "media.manage": {
    label: tx("Hantera mediabiblioteket", "Manage the media library"),
    description: tx(
      "Se hela mediabiblioteket och ta bort filer. Bilder kan alltid laddas upp i de fält man får redigera.",
      "See the whole media library and delete files. Images can always be uploaded in the fields you are allowed to edit.",
    ),
    group: "content",
  },
  "collections.edit": {
    label: tx("Redigera samlingar", "Edit collections"),
    description: tx(
      "Skapa, ändra och ta bort poster i sajtens samlingar (t.ex. medarbetare eller referenser) — alla eller bara de du väljer.",
      "Create, change and delete entries in the site's collections (e.g. staff or references) — all of them or only the ones you choose.",
    ),
    group: "content",
  },
  "content.publish": {
    label: tx("Publicera", "Publish"),
    description: tx(
      "Göra ändringar synliga på sajten. Utan den här kan rollen bara spara utkast och be om publicering — det kräver att sajten har utkastläge.",
      "Make changes visible on the site. Without it the role can only save drafts and request publishing — this requires the site to have draft mode.",
    ),
    group: "publishing",
  },
  "history.restore": {
    label: tx("Återställa versioner", "Restore versions"),
    description: tx(
      "Återställa en tidigare version från historiken för det rollen får redigera.",
      "Restore an earlier version from the history for whatever the role is allowed to edit.",
    ),
    group: "publishing",
  },
  "quotes.view": {
    label: tx("Läsa förfrågningar", "Read quote requests"),
    description: tx(
      "Se offertförfrågningar från sajtens formulär, med kontaktuppgifter och bilagor.",
      "See quote requests from the site's forms, including contact details and attachments.",
    ),
    group: "inbox",
  },
  "quotes.manage": {
    label: tx("Hantera förfrågningar", "Manage quote requests"),
    description: tx(
      "Markera förfrågningar som besvarade eller arkiverade och radera dem. Kräver att rollen även får läsa dem.",
      "Mark quote requests as answered or archived and delete them. Requires that the role can also read them.",
    ),
    group: "inbox",
  },
  "traffic.view": {
    label: tx("Se trafik", "View traffic"),
    description: tx(
      "Se besökarstatistiken under SEO & Trafik och på översikten.",
      "See visitor statistics under SEO & Traffic and on the overview.",
    ),
    group: "insight",
  },
};

export const OWNER_CAPABILITY_LABELS: Record<OwnerCapability, UiText> = {
  settings: tx("Inställningar", "Settings"),
  members: tx("Medlemmar och inbjudningar", "Members and invitations"),
  roles: tx("Roller", "Roles"),
  integration: tx("Integration och API-nycklar", "Integration and API keys"),
  structure: tx("Sidor och fält (struktur)", "Pages and fields (structure)"),
  billing: tx("Abonnemang", "Subscription"),
};

export const FIXED_ROLE_LABELS = { owner: tx("Ägare", "Owner"), editor: tx("Redaktör", "Editor") } as const;

// ---------------------------------------------------------------------------
// Typvakter
// ---------------------------------------------------------------------------

const PERMISSION_KEY_SET: ReadonlySet<string> = new Set(PERMISSION_KEYS);
const SCOPED_KEY_SET: ReadonlySet<string> = new Set(SCOPED_PERMISSION_KEYS);
const OWNER_CAPABILITY_SET: ReadonlySet<string> = new Set(OWNER_CAPABILITIES);

export function isPermissionKey(value: unknown): value is PermissionKey {
  return typeof value === "string" && PERMISSION_KEY_SET.has(value);
}

export function isScopedPermission(key: string): key is ScopedPermissionKey {
  return SCOPED_KEY_SET.has(key);
}

export function isOwnerCapability(value: unknown): value is OwnerCapability {
  return typeof value === "string" && OWNER_CAPABILITY_SET.has(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

// ---------------------------------------------------------------------------
// Validering och normalisering
// ---------------------------------------------------------------------------

export class PermissionValidationError extends Error {
  constructor(
    message: string,
    readonly code:
      | "not-object"
      | "too-large"
      | "unknown-key"
      | "owner-capability"
      | "invalid-value"
      | "invalid-target"
      | "empty-list"
      | "too-many-targets",
    readonly key?: string,
  ) {
    super(message);
    this.name = "PermissionValidationError";
  }
}

function normalizeScope(key: ScopedPermissionKey, value: unknown): PermissionScope {
  if (value === "all") return "all";
  if (!Array.isArray(value)) {
    throw new PermissionValidationError(`${key}: värdet måste vara "all" eller en lista`, "invalid-value", key);
  }
  if (value.length > PERMISSION_LIMITS.maxScopeItems) {
    throw new PermissionValidationError(`${key}: högst ${PERMISSION_LIMITS.maxScopeItems} val`, "too-many-targets", key);
  }
  const out = new Set<string>();
  for (const item of value) {
    if (
      typeof item !== "string" ||
      item.length === 0 ||
      item.length > PERMISSION_LIMITS.maxTargetLength ||
      !TARGET_PATTERN.test(item)
    ) {
      throw new PermissionValidationError(`${key}: ogiltigt mål`, "invalid-target", key);
    }
    out.add(item);
  }
  if (out.size === 0) {
    throw new PermissionValidationError(`${key}: välj minst ett mål eller "alla"`, "empty-list", key);
  }
  return [...out].sort();
}

/**
 * Strikt validering av ett behörighetsobjekt (från formulär eller API) —
 * används på varje skrivning. Kastar PermissionValidationError för okända
 * nycklar (även ägarsaker), fel värdetyper, ogiltiga mål och för stora objekt.
 * `false` på en flagga betyder "inte beviljad" och tas bort.
 */
export function validatePermissions(input: unknown): PermissionSet {
  if (!isPlainObject(input)) {
    throw new PermissionValidationError("Behörigheterna måste vara ett objekt", "not-object");
  }
  let size = 0;
  try {
    size = JSON.stringify(input).length;
  } catch {
    throw new PermissionValidationError("Behörigheterna går inte att läsa", "not-object");
  }
  if (size > PERMISSION_LIMITS.maxJsonBytes) {
    throw new PermissionValidationError("Behörighetsobjektet är för stort", "too-large");
  }

  const out: Record<string, PermissionScope | true> = {};
  for (const [key, value] of Object.entries(input)) {
    if (isOwnerCapability(key)) {
      throw new PermissionValidationError(`${key} kan bara ägare göra`, "owner-capability", key);
    }
    if (!isPermissionKey(key)) {
      throw new PermissionValidationError(`Okänd behörighet: ${key.slice(0, 60)}`, "unknown-key", key.slice(0, 60));
    }
    if (isScopedPermission(key)) {
      if (value === false || value === null || value === undefined) continue;
      out[key] = normalizeScope(key, value);
    } else {
      if (value === false || value === null || value === undefined) continue;
      if (value !== true) {
        throw new PermissionValidationError(`${key}: värdet måste vara true eller false`, "invalid-value", key);
      }
      out[key] = true;
    }
  }
  return sortPermissionSet(out as PermissionSet);
}

/**
 * Tolerant läsning (från databasen): okända nycklar, ägarsaker och ogiltiga
 * värden slängs i stället för att kasta — en trasig rad ger färre
 * behörigheter, aldrig fler och aldrig en krasch.
 */
export function parsePermissions(input: unknown): PermissionSet {
  if (!isPlainObject(input)) return {};
  const out: Record<string, PermissionScope | true> = {};
  for (const key of PERMISSION_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(input, key)) continue;
    const value = input[key];
    if (isScopedPermission(key)) {
      try {
        if (value === false || value === null || value === undefined) continue;
        out[key] = normalizeScope(key, value);
      } catch {
        // ogiltigt → inte beviljad
      }
    } else if (value === true) {
      out[key] = true;
    }
  }
  return sortPermissionSet(out as PermissionSet);
}

/** Stabil nyckelordning (samma som PERMISSION_KEYS) — gör jämförelser och tester enkla. */
function sortPermissionSet(set: PermissionSet): PermissionSet {
  const out: Record<string, PermissionScope | true> = {};
  for (const key of PERMISSION_KEYS) {
    const value = set[key];
    if (value !== undefined) out[key] = value;
  }
  return out as PermissionSet;
}

/** Normaliserar rollnamn: trim, inre blanksteg till ett. null om tomt eller för långt. */
export function normalizeRoleName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/\s+/g, " ").trim();
  if (!name || name.length > PERMISSION_LIMITS.maxNameLength) return null;
  // Fasta rollnamn får inte återanvändas — det skulle bli förvirrande i listor.
  const lower = name.toLocaleLowerCase("sv-SE");
  if (lower === "ägare" || lower === "redaktör" || lower === "admin" || lower === "administratör") return null; // ui-lang-ok: reserverade namn
  return name;
}

export function normalizeRoleDescription(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text) return null;
  return text.slice(0, PERMISSION_LIMITS.maxDescriptionLength);
}

// ---------------------------------------------------------------------------
// Fasta roller
// ---------------------------------------------------------------------------

function fullSet(): PermissionSet {
  return {
    "pages.edit": "all",
    "posts.edit": true,
    "services.edit": true,
    "seo.edit": true,
    "media.manage": true,
    "collections.edit": "all",
    "content.publish": true,
    "quotes.view": true,
    "quotes.manage": true,
    "traffic.view": true,
    "history.restore": true,
  };
}

/** Ägare (och admin): varje behörighet — ägarsakerna följer av isOwner. */
export const OWNER_PERMISSIONS: Readonly<PermissionSet> = Object.freeze(fullSet());

/**
 * Redaktör utan egen roll: alla innehållsbehörigheter + publicera, och allt
 * redaktörer kan idag (förfrågningar, trafik, ångra/återställ) — befintliga
 * redaktörer får inte märka något. Inga ägarsaker.
 */
export const EDITOR_PERMISSIONS: Readonly<PermissionSet> = Object.freeze(fullSet());

// ---------------------------------------------------------------------------
// Åtkomst
// ---------------------------------------------------------------------------

export type FixedRole = "owner" | "editor";

/** Det `can` behöver veta. Byggs av resolveAccess (eller getSiteAccess på servern). */
export type Access = {
  /** Admin eller ägarmedlemskap — ägarsaker tillåtna. */
  isOwner: boolean;
  /** Effektiva behörigheter (normaliserade). */
  permissions: PermissionSet;
};

export type AccessInput = {
  /** users.role === 'admin'. */
  isAdmin: boolean;
  /** memberships.role, eller null om användaren inte är medlem. */
  membershipRole: FixedRole | null;
  /** Den egna rollens permissions (rått jsonb), eller null. Ignoreras för admin och ägare. */
  customRolePermissions?: unknown | null;
};

/**
 * Effektiv åtkomst för en användare på en sajt, eller null om ingen åtkomst.
 * Admin → ägare överallt. Ägare → allt. Redaktör utan egen roll → EDITOR_PERMISSIONS.
 * Redaktör med egen roll → rollens behörigheter (tolerant tolkade).
 */
export function resolveAccess(input: AccessInput): Access | null {
  if (input.isAdmin) return { isOwner: true, permissions: { ...OWNER_PERMISSIONS } };
  if (input.membershipRole === "owner") return { isOwner: true, permissions: { ...OWNER_PERMISSIONS } };
  if (input.membershipRole === "editor") {
    if (input.customRolePermissions === null || input.customRolePermissions === undefined) {
      return { isOwner: false, permissions: { ...EDITOR_PERMISSIONS } };
    }
    return { isOwner: false, permissions: parsePermissions(input.customRolePermissions) };
  }
  return null;
}

/**
 * Får `access` göra `capability`?
 *
 * - Ägarsaker: bara ägare/admin.
 * - Avgränsade behörigheter (`pages.edit`, `collections.edit`): med `target`
 *   krävs "all" eller att target finns i listan. UTAN target räcker det att
 *   rollen har behörigheten för minst ett mål — använd det bara för menyer och
 *   listvyer; actions som rör en specifik sida/samling ska alltid skicka target.
 * - Övriga: beviljad eller inte (target ignoreras).
 * - `quotes.manage` kräver även `quotes.view` (man kan inte hantera det man inte får se).
 */
export function can(access: Access | null | undefined, capability: Capability, target?: string): boolean {
  if (!access) return false;
  if (isOwnerCapability(capability)) return access.isOwner === true;
  if (!isPermissionKey(capability)) return false;
  if (access.isOwner) return true;

  const value = access.permissions[capability];
  if (value === undefined) return false;

  if (isScopedPermission(capability)) {
    if (value === "all") return true;
    if (!Array.isArray(value) || value.length === 0) return false;
    if (target === undefined) return true;
    return value.includes(target);
  }

  if (capability === "quotes.manage") return access.permissions["quotes.view"] === true;
  return value === true;
}

/** Minst en av behörigheterna. */
export function canAny(access: Access | null | undefined, capabilities: readonly Capability[]): boolean {
  return capabilities.some((c) => can(access, c));
}

/** Får redigera minst någon sorts innehåll. */
export function canEditAnyContent(access: Access | null | undefined): boolean {
  return canAny(access, CONTENT_EDIT_KEYS);
}

/**
 * Får ladda upp bilder (POST /api/upload). Mediabiblioteket kräver
 * media.manage, men bildfälten i sidor/inlägg/SEO/samlingar laddar upp via
 * samma route — därför räcker det med att få redigera något innehåll.
 */
export function canUploadMedia(access: Access | null | undefined): boolean {
  return can(access, "media.manage") || canEditAnyContent(access);
}

/** Effektiva behörighetsnycklar (för menyn): de som ger något alls. */
export function grantedKeys(access: Access | null | undefined): PermissionKey[] {
  return PERMISSION_KEYS.filter((key) => can(access, key));
}

// ---------------------------------------------------------------------------
// Innehållsenheter (fas 1/2) → behörighet
// ---------------------------------------------------------------------------

/** Samma entity_type som content_drafts/content_revisions i fas 1–2. */
export type ContentEntity =
  | { type: "page"; pageSlug: string }
  | { type: "post" }
  | { type: "services" }
  | { type: "seo" }
  | { type: "entry"; collectionKey: string };

export function entityPermission(entity: ContentEntity): { permission: ContentEditKey; target?: string } {
  switch (entity.type) {
    case "page":
      return { permission: "pages.edit", target: entity.pageSlug };
    case "post":
      return { permission: "posts.edit" };
    case "services":
      return { permission: "services.edit" };
    case "seo":
      return { permission: "seo.edit" };
    case "entry":
      return { permission: "collections.edit", target: entity.collectionKey };
  }
}

export function canEditEntity(access: Access | null | undefined, entity: ContentEntity): boolean {
  const { permission, target } = entityPermission(entity);
  return can(access, permission, target);
}

/**
 * Får spara ändringar i enheten?
 * - Utkastläge (draft_mode): räcker att få redigera — spara skriver ett utkast.
 * - Utan utkastläge skriver Spara direkt till sajten, alltså krävs även
 *   content.publish. En roll utan publiceringsrätt kan då inte spara alls
 *   (rollformuläret varnar för det).
 */
export function canSaveEntity(access: Access | null | undefined, entity: ContentEntity, draftMode: boolean): boolean {
  if (!canEditEntity(access, entity)) return false;
  return draftMode || can(access, "content.publish");
}

/** Får publicera (eller schemalägga) enheten: redigera + content.publish. */
export function canPublishEntity(access: Access | null | undefined, entity: ContentEntity): boolean {
  return canEditEntity(access, entity) && can(access, "content.publish");
}

/**
 * Får återställa en version: history.restore + redigera. Utan utkastläge
 * publiceras återställningen direkt — då krävs även content.publish.
 */
export function canRestoreEntity(access: Access | null | undefined, entity: ContentEntity, draftMode: boolean): boolean {
  if (!can(access, "history.restore") || !canEditEntity(access, entity)) return false;
  return draftMode || can(access, "content.publish");
}

/**
 * Får "Begär publicering": sajten har utkastläge, användaren får redigera
 * enheten men saknar publiceringsrätt. (Den som kan publicera publicerar själv.)
 */
export function canRequestPublish(access: Access | null | undefined, entity: ContentEntity, draftMode: boolean): boolean {
  return draftMode && canEditEntity(access, entity) && !can(access, "content.publish");
}

// ---------------------------------------------------------------------------
// Rollformuläret
// ---------------------------------------------------------------------------

/**
 * Varning i rollformuläret: rollen får redigera men inte publicera, och
 * sajten saknar utkastläge → rollen kan inte spara något alls.
 */
export function publishWarning(permissions: PermissionSet, draftMode: boolean): boolean {
  if (draftMode) return false;
  if (permissions["content.publish"] === true) return false;
  const access: Access = { isOwner: false, permissions };
  return canEditAnyContent(access);
}

/**
 * Tolkar formulärvärdet för roll i inbjudan/rollbyte: "owner", "editor" eller
 * "custom:<uuid>". Allt annat → null. Att rollen tillhör sajten kontrolleras
 * i databasfrågan (och av den sammansatta främmande nyckeln), inte här.
 */
export type RoleChoice = { role: "owner"; customRoleId: null } | { role: "editor"; customRoleId: string | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function parseRoleChoice(value: unknown): RoleChoice | null {
  if (value === "owner") return { role: "owner", customRoleId: null };
  if (value === "editor") return { role: "editor", customRoleId: null };
  if (typeof value === "string" && value.startsWith("custom:")) {
    const id = value.slice("custom:".length).toLowerCase();
    if (UUID_RE.test(id)) return { role: "editor", customRoleId: id };
  }
  return null;
}

export function roleChoiceValue(choice: { role: FixedRole; customRoleId: string | null }): string {
  if (choice.role === "owner") return "owner";
  return choice.customRoleId ? `custom:${choice.customRoleId}` : "editor";
}

// ---------------------------------------------------------------------------
// Begär publicering
// ---------------------------------------------------------------------------

/** Högst ett mejl per enhet och timme. */
export const PUBLISH_REQUEST_MAIL_INTERVAL_MS = 60 * 60 * 1000;

/** Högst så många mejl per användare och sajt och timme (begäran sparas ändå). */
export const PUBLISH_REQUEST_USER_MAIL_LIMIT = 10;

export function publishRequestMailDue(lastNotifiedAt: Date | null | undefined, now: Date): boolean {
  if (!lastNotifiedAt) return true;
  return now.getTime() - lastNotifiedAt.getTime() >= PUBLISH_REQUEST_MAIL_INTERVAL_MS;
}

export type PublishCandidate = {
  userId: string;
  email: string;
  name: string;
  membershipRole: FixedRole;
  customRolePermissions: unknown | null;
};

/**
 * Vilka medlemmar ska få mejlet om en begäran: de som själva kan publicera
 * enheten (ägare, redaktörer utan egen roll, egna roller med content.publish
 * och redigeringsrätt på enheten) — aldrig den som bad om det.
 */
export function publishRequestRecipients(
  members: readonly PublishCandidate[],
  entity: ContentEntity,
  requesterId: string,
): PublishCandidate[] {
  const seen = new Set<string>();
  return members.filter((m) => {
    if (m.userId === requesterId || seen.has(m.userId)) return false;
    const access = resolveAccess({
      isAdmin: false,
      membershipRole: m.membershipRole,
      customRolePermissions: m.membershipRole === "editor" ? m.customRolePermissions : null,
    });
    if (!canPublishEntity(access, entity)) return false;
    seen.add(m.userId);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Visning
// ---------------------------------------------------------------------------

/** Kort sammanfattning av en roll, t.ex. "Redigera sidor (2), Redigera inlägg". */
export function describePermissions(permissions: PermissionSet, t: Pick2 = swedish): string {
  const parts: string[] = [];
  for (const key of PERMISSION_KEYS) {
    const value = permissions[key];
    if (value === undefined) continue;
    const label = t(PERMISSION_INFO[key].label);
    parts.push(Array.isArray(value) ? `${label} (${value.length})` : label);
  }
  return parts.length ? parts.join(", ") : t(tx("Inga behörigheter", "No permissions"));
}

/** Visningsnamn för en medlems roll: egen roll, annars Ägare/Redaktör. */
export function roleDisplayName(
  role: FixedRole,
  customRoleName: string | null | undefined,
  t: Pick2 = swedish,
): string {
  if (role === "owner") return t(FIXED_ROLE_LABELS.owner);
  return customRoleName?.trim() || t(FIXED_ROLE_LABELS.editor);
}
