/**
 * npm run test:permissions — egna roller och behörigheter (fas 4), rena regler
 * i lib/permissions utan databas.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  CONTENT_EDIT_KEYS,
  EDITOR_PERMISSIONS,
  OWNER_CAPABILITIES,
  OWNER_CAPABILITY_LABELS,
  OWNER_PERMISSIONS,
  PERMISSION_INFO,
  PERMISSION_KEYS,
  PERMISSION_LIMITS,
  PUBLISH_REQUEST_MAIL_INTERVAL_MS,
  PermissionValidationError,
  can,
  canAny,
  canEditAnyContent,
  canEditEntity,
  canPublishEntity,
  canRequestPublish,
  canRestoreEntity,
  canSaveEntity,
  canUploadMedia,
  describePermissions,
  entityPermission,
  grantedKeys,
  isOwnerCapability,
  isPermissionKey,
  normalizeRoleDescription,
  normalizeRoleName,
  parsePermissions,
  parseRoleChoice,
  publishRequestMailDue,
  publishRequestRecipients,
  publishWarning,
  resolveAccess,
  roleChoiceValue,
  roleDisplayName,
  validatePermissions,
  type Access,
  type Capability,
  type ContentEntity,
  type PermissionSet,
} from "../lib/permissions";
import { permissionsFromForm } from "../lib/permissions/form";
import { inviteEmail, publishRequestEmail } from "../lib/emails";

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

function custom(permissions: unknown): Access {
  const access = resolveAccess({ isAdmin: false, membershipRole: "editor", customRolePermissions: permissions });
  assert.ok(access);
  return access;
}

function throwsCode(fn: () => unknown, code: PermissionValidationError["code"]) {
  assert.throws(fn, (err: unknown) => err instanceof PermissionValidationError && err.code === code);
}

const ALL_CAPABILITIES: Capability[] = [...PERMISSION_KEYS, ...OWNER_CAPABILITIES];
const UUID = "3f2b8c1e-8a4d-4c7e-9b1a-2d3e4f5a6b7c";

// ---------------------------------------------------------------------------
// Listan enligt kontraktet
// ---------------------------------------------------------------------------

test("behörighetslistan är exakt kontraktets", () => {
  assert.deepEqual(
    [...PERMISSION_KEYS].sort(),
    [
      "collections.edit",
      "content.publish",
      "history.restore",
      "media.manage",
      "pages.edit",
      "posts.edit",
      "quotes.manage",
      "quotes.view",
      "seo.edit",
      "services.edit",
      "traffic.view",
    ],
  );
});

test("ägarsakerna är kontraktets och överlappar inte behörighetslistan", () => {
  assert.deepEqual([...OWNER_CAPABILITIES].sort(), ["billing", "integration", "members", "roles", "settings", "structure"]);
  for (const cap of OWNER_CAPABILITIES) assert.equal(isPermissionKey(cap), false, cap);
  for (const key of PERMISSION_KEYS) assert.equal(isOwnerCapability(key), false, key);
});

test("varje behörighet och ägarsak har svensk etikett och förklaring", () => {
  for (const key of PERMISSION_KEYS) {
    assert.ok(PERMISSION_INFO[key].label.length > 3, key);
    assert.ok(PERMISSION_INFO[key].description.length > 20, key);
  }
  for (const cap of OWNER_CAPABILITIES) assert.ok(OWNER_CAPABILITY_LABELS[cap].length > 3, cap);
});

// ---------------------------------------------------------------------------
// validatePermissions (strikt)
// ---------------------------------------------------------------------------

test("validate: tomt objekt är giltigt", () => {
  assert.deepEqual(validatePermissions({}), {});
});

test("validate: flaggor true behålls, false tas bort", () => {
  assert.deepEqual(validatePermissions({ "posts.edit": true, "seo.edit": false }), { "posts.edit": true });
});

test("validate: avgränsade normaliseras (sorterade, unika)", () => {
  assert.deepEqual(validatePermissions({ "pages.edit": ["om-oss", "home", "home"] }), { "pages.edit": ["home", "om-oss"] });
  assert.deepEqual(validatePermissions({ "collections.edit": "all" }), { "collections.edit": "all" });
});

test("validate: nyckelordning blir stabil", () => {
  const out = validatePermissions({ "traffic.view": true, "pages.edit": "all", "posts.edit": true });
  assert.deepEqual(Object.keys(out), ["pages.edit", "posts.edit", "traffic.view"]);
});

test("validate: okända nycklar kastas", () => {
  throwsCode(() => validatePermissions({ "pages.delete": true }), "unknown-key");
  throwsCode(() => validatePermissions({ admin: true }), "unknown-key");
  throwsCode(() => validatePermissions({ __proto__x: true }), "unknown-key");
  throwsCode(() => validatePermissions({ "owner": true }), "unknown-key");
});

test("validate: ägarsaker kan aldrig delas ut", () => {
  for (const cap of OWNER_CAPABILITIES) {
    throwsCode(() => validatePermissions({ [cap]: true }), "owner-capability");
    throwsCode(() => validatePermissions({ "posts.edit": true, [cap]: "all" }), "owner-capability");
  }
});

test("validate: fel värdetyper", () => {
  throwsCode(() => validatePermissions({ "posts.edit": "yes" }), "invalid-value");
  throwsCode(() => validatePermissions({ "posts.edit": 1 }), "invalid-value");
  throwsCode(() => validatePermissions({ "posts.edit": ["a"] }), "invalid-value");
  throwsCode(() => validatePermissions({ "pages.edit": true }), "invalid-value");
  throwsCode(() => validatePermissions({ "pages.edit": "some" }), "invalid-value");
  throwsCode(() => validatePermissions({ "pages.edit": { home: true } }), "invalid-value");
});

test("validate: ogiltiga mål", () => {
  throwsCode(() => validatePermissions({ "pages.edit": ["Home"] }), "invalid-target");
  throwsCode(() => validatePermissions({ "pages.edit": ["../x"] }), "invalid-target");
  throwsCode(() => validatePermissions({ "pages.edit": [""] }), "invalid-target");
  throwsCode(() => validatePermissions({ "pages.edit": [1] }), "invalid-target");
  throwsCode(() => validatePermissions({ "pages.edit": ["a".repeat(101)] }), "invalid-target");
  throwsCode(() => validatePermissions({ "collections.edit": ["med arbetare"] }), "invalid-target");
});

test("validate: tom lista avvisas", () => {
  throwsCode(() => validatePermissions({ "pages.edit": [] }), "empty-list");
});

test("validate: max antal mål och max storlek", () => {
  const many = Array.from({ length: PERMISSION_LIMITS.maxScopeItems + 1 }, (_, i) => `p${i}`);
  throwsCode(() => validatePermissions({ "pages.edit": many }), "too-many-targets");
  const ok = Array.from({ length: PERMISSION_LIMITS.maxScopeItems }, (_, i) => `p${i}`);
  assert.equal((validatePermissions({ "pages.edit": ok })["pages.edit"] as string[]).length, ok.length);
  const huge = { "pages.edit": Array.from({ length: 300 }, () => "x".repeat(90)) };
  throwsCode(() => validatePermissions(huge), "too-large");
});

test("validate: icke-objekt avvisas", () => {
  for (const bad of [null, undefined, "x", 1, true, [], ["posts.edit"], new Date()]) {
    throwsCode(() => validatePermissions(bad), "not-object");
  }
});

// ---------------------------------------------------------------------------
// parsePermissions (tolerant, från DB)
// ---------------------------------------------------------------------------

test("parse: slänger okända nycklar, ägarsaker och ogiltiga värden", () => {
  assert.deepEqual(
    parsePermissions({
      settings: true,
      members: true,
      roles: true,
      integration: true,
      structure: true,
      billing: true,
      "posts.edit": true,
      "seo.edit": "true",
      "pages.edit": ["Bad Slug"],
      "collections.edit": [],
      hacker: true,
    }),
    { "posts.edit": true },
  );
});

test("parse: icke-objekt ger inga behörigheter", () => {
  for (const bad of [null, undefined, "all", 42, [], ["posts.edit"]]) assert.deepEqual(parsePermissions(bad), {});
});

test("parse: ärvda egenskaper räknas inte", () => {
  const proto = { "posts.edit": true };
  const obj = Object.create(proto);
  assert.deepEqual(parsePermissions(obj), {});
});

test("parse ∘ validate är idempotent", () => {
  const input = { "pages.edit": ["b", "a"], "quotes.view": true, "content.publish": true };
  const once = validatePermissions(input);
  assert.deepEqual(parsePermissions(once), once);
  assert.deepEqual(validatePermissions(once), once);
});

// ---------------------------------------------------------------------------
// resolveAccess och fasta roller
// ---------------------------------------------------------------------------

test("admin får alltid allt — även utan medlemskap och oavsett egen roll", () => {
  for (const membershipRole of [null, "owner", "editor"] as const) {
    const access = resolveAccess({ isAdmin: true, membershipRole, customRolePermissions: {} });
    assert.ok(access);
    assert.equal(access.isOwner, true);
    for (const cap of ALL_CAPABILITIES) assert.equal(can(access, cap), true, cap);
    assert.equal(can(access, "pages.edit", "vilken-sida-som-helst"), true);
    assert.equal(can(access, "collections.edit", "vilken-samling"), true);
  }
});

test("ägare får allt inklusive ägarsaker; egen roll ignoreras för ägare", () => {
  const access = resolveAccess({ isAdmin: false, membershipRole: "owner", customRolePermissions: { "posts.edit": true } });
  assert.ok(access);
  for (const cap of ALL_CAPABILITIES) assert.equal(can(access, cap), true, cap);
  assert.deepEqual(access.permissions, OWNER_PERMISSIONS);
});

test("redaktör utan egen roll: alla innehållsbehörigheter + publicera, inga ägarsaker", () => {
  const access = resolveAccess({ isAdmin: false, membershipRole: "editor", customRolePermissions: null });
  assert.ok(access);
  assert.equal(access.isOwner, false);
  for (const key of PERMISSION_KEYS) assert.equal(can(access, key), true, key);
  for (const key of CONTENT_EDIT_KEYS) assert.equal(can(access, key), true, key);
  assert.equal(can(access, "content.publish"), true);
  assert.equal(can(access, "pages.edit", "home"), true);
  for (const cap of OWNER_CAPABILITIES) assert.equal(can(access, cap), false, cap);
  assert.deepEqual(access.permissions, EDITOR_PERMISSIONS);
});

test("ingen medlem → ingen åtkomst", () => {
  assert.equal(resolveAccess({ isAdmin: false, membershipRole: null }), null);
  for (const cap of ALL_CAPABILITIES) assert.equal(can(null, cap), false);
  assert.equal(can(undefined, "posts.edit"), false);
});

test("resolveAccess returnerar kopior — konstanterna går inte att ändra", () => {
  const a = resolveAccess({ isAdmin: false, membershipRole: "editor" })!;
  (a.permissions as Record<string, unknown>)["posts.edit"] = undefined;
  assert.equal(EDITOR_PERMISSIONS["posts.edit"], true);
  assert.throws(() => {
    (OWNER_PERMISSIONS as Record<string, unknown>)["posts.edit"] = false;
  });
});

// ---------------------------------------------------------------------------
// Egen roll
// ---------------------------------------------------------------------------

test("egen roll kan ALDRIG ge ägarsaker, vad som än står i jsonb", () => {
  const nasty: unknown[] = [
    { settings: true, members: true, roles: true, integration: true, structure: true, billing: true },
    Object.fromEntries(OWNER_CAPABILITIES.map((c) => [c, "all"])),
    { isOwner: true },
    { permissions: { settings: true } },
    { ...OWNER_PERMISSIONS, settings: true, members: true },
  ];
  for (const raw of nasty) {
    const access = custom(raw);
    assert.equal(access.isOwner, false);
    for (const cap of OWNER_CAPABILITIES) assert.equal(can(access, cap), false, `${cap} via ${JSON.stringify(raw)}`);
  }
});

test("egen roll med allt innehåll är fortfarande inte ägare", () => {
  const access = custom(OWNER_PERMISSIONS);
  for (const key of PERMISSION_KEYS) assert.equal(can(access, key), true, key);
  for (const cap of OWNER_CAPABILITIES) assert.equal(can(access, cap), false, cap);
});

test("egen roll: tom roll ger ingenting", () => {
  const access = custom({});
  for (const cap of ALL_CAPABILITIES) assert.equal(can(access, cap), false, cap);
  assert.deepEqual(grantedKeys(access), []);
  assert.equal(canEditAnyContent(access), false);
  assert.equal(canUploadMedia(access), false);
});

test("egen roll: flaggor", () => {
  const access = custom({ "posts.edit": true, "traffic.view": true });
  assert.equal(can(access, "posts.edit"), true);
  assert.equal(can(access, "traffic.view"), true);
  assert.equal(can(access, "services.edit"), false);
  assert.equal(can(access, "seo.edit"), false);
  assert.equal(can(access, "content.publish"), false);
  assert.deepEqual(grantedKeys(access), ["posts.edit", "traffic.view"]);
});

test("egen roll: pages.edit för vissa sidor", () => {
  const access = custom({ "pages.edit": ["home", "om-oss"] });
  assert.equal(can(access, "pages.edit", "home"), true);
  assert.equal(can(access, "pages.edit", "om-oss"), true);
  assert.equal(can(access, "pages.edit", "kontakt"), false);
  assert.equal(can(access, "pages.edit", "HOME"), false);
  assert.equal(can(access, "pages.edit", ""), false);
  // Utan target: "någon sida" (meny/lista).
  assert.equal(can(access, "pages.edit"), true);
});

test("egen roll: pages.edit alla", () => {
  const access = custom({ "pages.edit": "all" });
  assert.equal(can(access, "pages.edit", "vad-som-helst"), true);
  assert.equal(can(access, "pages.edit"), true);
});

test("egen roll: collections.edit för vissa samlingar", () => {
  const access = custom({ "collections.edit": ["medarbetare"] });
  assert.equal(can(access, "collections.edit", "medarbetare"), true);
  assert.equal(can(access, "collections.edit", "referenser"), false);
  assert.equal(can(access, "pages.edit", "medarbetare"), false);
});

test("egen roll: target ignoreras för flaggor", () => {
  const access = custom({ "posts.edit": true });
  assert.equal(can(access, "posts.edit", "vilket-inlagg"), true);
});

test("quotes.manage kräver quotes.view", () => {
  assert.equal(can(custom({ "quotes.manage": true }), "quotes.manage"), false);
  assert.equal(can(custom({ "quotes.manage": true, "quotes.view": true }), "quotes.manage"), true);
  assert.equal(can(custom({ "quotes.view": true }), "quotes.manage"), false);
});

test("okänd capability nekas alltid (även ägare för påhittade nycklar)", () => {
  const owner = resolveAccess({ isAdmin: false, membershipRole: "owner" })!;
  assert.equal(can(owner, "pages.delete" as Capability), false);
  assert.equal(can(custom(OWNER_PERMISSIONS), "superuser" as Capability), false);
});

test("canAny", () => {
  const access = custom({ "traffic.view": true });
  assert.equal(canAny(access, ["seo.edit", "traffic.view"]), true);
  assert.equal(canAny(access, ["seo.edit", "posts.edit"]), false);
  assert.equal(canAny(access, []), false);
});

test("uppladdning: media.manage eller någon innehållsbehörighet", () => {
  assert.equal(canUploadMedia(custom({ "media.manage": true })), true);
  assert.equal(canUploadMedia(custom({ "pages.edit": ["home"] })), true);
  assert.equal(canUploadMedia(custom({ "posts.edit": true })), true);
  assert.equal(canUploadMedia(custom({ "quotes.view": true, "traffic.view": true })), false);
  assert.equal(canUploadMedia(custom({ "content.publish": true, "history.restore": true })), false);
});

// ---------------------------------------------------------------------------
// Enheter, spara, publicera, återställa, begär publicering
// ---------------------------------------------------------------------------

const homePage: ContentEntity = { type: "page", pageSlug: "home" };
const otherPage: ContentEntity = { type: "page", pageSlug: "kontakt" };
const post: ContentEntity = { type: "post" };

test("entityPermission", () => {
  assert.deepEqual(entityPermission(homePage), { permission: "pages.edit", target: "home" });
  assert.deepEqual(entityPermission(post), { permission: "posts.edit" });
  assert.deepEqual(entityPermission({ type: "services" }), { permission: "services.edit" });
  assert.deepEqual(entityPermission({ type: "seo" }), { permission: "seo.edit" });
  assert.deepEqual(entityPermission({ type: "entry", collectionKey: "medarbetare" }), {
    permission: "collections.edit",
    target: "medarbetare",
  });
});

test("spara: utkastläge räcker med redigera; utan utkastläge krävs publicera", () => {
  const writer = custom({ "pages.edit": ["home"] });
  assert.equal(canSaveEntity(writer, homePage, true), true);
  assert.equal(canSaveEntity(writer, homePage, false), false);
  assert.equal(canSaveEntity(writer, otherPage, true), false);
  const publisher = custom({ "pages.edit": ["home"], "content.publish": true });
  assert.equal(canSaveEntity(publisher, homePage, false), true);
  assert.equal(canSaveEntity(publisher, otherPage, false), false);
});

test("publicera kräver både redigera och content.publish", () => {
  assert.equal(canPublishEntity(custom({ "content.publish": true }), post), false);
  assert.equal(canPublishEntity(custom({ "posts.edit": true }), post), false);
  assert.equal(canPublishEntity(custom({ "posts.edit": true, "content.publish": true }), post), true);
  const editor = resolveAccess({ isAdmin: false, membershipRole: "editor" })!;
  assert.equal(canPublishEntity(editor, homePage), true);
});

test("återställ kräver history.restore + redigera (+ publicera utan utkastläge)", () => {
  assert.equal(canRestoreEntity(custom({ "posts.edit": true }), post, true), false);
  assert.equal(canRestoreEntity(custom({ "posts.edit": true, "history.restore": true }), post, true), true);
  assert.equal(canRestoreEntity(custom({ "posts.edit": true, "history.restore": true }), post, false), false);
  assert.equal(
    canRestoreEntity(custom({ "posts.edit": true, "history.restore": true, "content.publish": true }), post, false),
    true,
  );
  assert.equal(canRestoreEntity(custom({ "history.restore": true }), post, true), false);
});

test("begär publicering: bara i utkastläge, bara utan publiceringsrätt, bara på det man får redigera", () => {
  const writer = custom({ "pages.edit": ["home"] });
  assert.equal(canRequestPublish(writer, homePage, true), true);
  assert.equal(canRequestPublish(writer, homePage, false), false);
  assert.equal(canRequestPublish(writer, otherPage, true), false);
  assert.equal(canRequestPublish(custom({ "pages.edit": "all", "content.publish": true }), homePage, true), false);
  const owner = resolveAccess({ isAdmin: false, membershipRole: "owner" })!;
  assert.equal(canRequestPublish(owner, homePage, true), false);
});

test("varning i rollformuläret: redigera utan publicera på sajt utan utkastläge", () => {
  assert.equal(publishWarning({ "posts.edit": true }, false), true);
  assert.equal(publishWarning({ "posts.edit": true }, true), false);
  assert.equal(publishWarning({ "posts.edit": true, "content.publish": true }, false), false);
  assert.equal(publishWarning({ "quotes.view": true }, false), false);
  assert.equal(publishWarning({}, false), false);
});

test("mejl om begäran: högst ett per enhet och timme", () => {
  const now = new Date("2026-12-01T12:00:00Z");
  assert.equal(publishRequestMailDue(null, now), true);
  assert.equal(publishRequestMailDue(undefined, now), true);
  assert.equal(publishRequestMailDue(new Date(now.getTime() - 59 * 60 * 1000), now), false);
  assert.equal(publishRequestMailDue(new Date(now.getTime() - PUBLISH_REQUEST_MAIL_INTERVAL_MS), now), true);
  assert.equal(publishRequestMailDue(new Date(now.getTime() + 1000), now), false);
});

test("mottagare: de som själva kan publicera enheten, aldrig den som bad", () => {
  const members = [
    { userId: "owner", email: "o@x.se", name: "O", membershipRole: "owner" as const, customRolePermissions: null },
    { userId: "editor", email: "e@x.se", name: "E", membershipRole: "editor" as const, customRolePermissions: null },
    {
      userId: "pub-home",
      email: "p@x.se",
      name: "P",
      membershipRole: "editor" as const,
      customRolePermissions: { "pages.edit": ["home"], "content.publish": true },
    },
    {
      userId: "pub-other",
      email: "q@x.se",
      name: "Q",
      membershipRole: "editor" as const,
      customRolePermissions: { "pages.edit": ["kontakt"], "content.publish": true },
    },
    { userId: "writer", email: "w@x.se", name: "W", membershipRole: "editor" as const, customRolePermissions: { "pages.edit": "all" } },
    // Ägare med kvarglömd roll är fortfarande ägare.
    { userId: "owner2", email: "o2@x.se", name: "O2", membershipRole: "owner" as const, customRolePermissions: {} },
  ];
  const ids = publishRequestRecipients(members, homePage, "writer").map((m) => m.userId);
  assert.deepEqual(ids, ["owner", "editor", "pub-home", "owner2"]);
  const ids2 = publishRequestRecipients(members, homePage, "owner").map((m) => m.userId);
  assert.equal(ids2.includes("owner"), false);
  const dup = publishRequestRecipients([members[0], members[0]], post, "x");
  assert.equal(dup.length, 1);
});

// ---------------------------------------------------------------------------
// Rollval i inbjudan/rollbyte (ingen behörighetshöjning via formulärfält)
// ---------------------------------------------------------------------------

test("parseRoleChoice", () => {
  assert.deepEqual(parseRoleChoice("owner"), { role: "owner", customRoleId: null });
  assert.deepEqual(parseRoleChoice("editor"), { role: "editor", customRoleId: null });
  assert.deepEqual(parseRoleChoice(`custom:${UUID}`), { role: "editor", customRoleId: UUID });
  assert.deepEqual(parseRoleChoice(`custom:${UUID.toUpperCase()}`), { role: "editor", customRoleId: UUID });
  for (const bad of ["admin", "Owner", "", null, undefined, 1, "custom:", "custom:abc", `custom:${UUID}x`, `owner:${UUID}`, ` owner`]) {
    assert.equal(parseRoleChoice(bad), null, String(bad));
  }
});

test("en egen roll blir aldrig ägare via rollvalet", () => {
  const choice = parseRoleChoice(`custom:${UUID}`);
  assert.equal(choice?.role, "editor");
});

test("roleChoiceValue tur och retur", () => {
  for (const value of ["owner", "editor", `custom:${UUID}`]) {
    const choice = parseRoleChoice(value)!;
    assert.equal(roleChoiceValue(choice), value);
  }
});

test("rollnamn och beskrivning", () => {
  assert.equal(normalizeRoleName("  Skribent   för  bloggen "), "Skribent för bloggen");
  assert.equal(normalizeRoleName(""), null);
  assert.equal(normalizeRoleName("   "), null);
  assert.equal(normalizeRoleName(42), null);
  assert.equal(normalizeRoleName("x".repeat(61)), null);
  assert.equal(normalizeRoleName("x".repeat(60)), "x".repeat(60));
  for (const reserved of ["Ägare", "ägare", "REDAKTÖR", "Admin", "administratör"]) assert.equal(normalizeRoleName(reserved), null);
  assert.equal(normalizeRoleDescription("  hej "), "hej");
  assert.equal(normalizeRoleDescription(""), null);
  assert.equal(normalizeRoleDescription("x".repeat(400))?.length, 300);
});

test("visningsnamn", () => {
  assert.equal(roleDisplayName("owner", "Skribent"), "Ägare");
  assert.equal(roleDisplayName("editor", "Skribent"), "Skribent");
  assert.equal(roleDisplayName("editor", null), "Redaktör");
  assert.equal(roleDisplayName("editor", "  "), "Redaktör");
});

test("describePermissions", () => {
  assert.equal(describePermissions({}), "Inga behörigheter");
  assert.equal(describePermissions({ "pages.edit": ["a", "b"], "posts.edit": true }), "Redigera sidor (2), Redigera inlägg");
});

// ---------------------------------------------------------------------------
// Statiska kontroller: modulen är ren, guarden använder billing
// ---------------------------------------------------------------------------

test("lib/permissions/index.ts importerar ingenting (ren modul)", () => {
  const src = readFileSync(join(process.cwd(), "lib/permissions/index.ts"), "utf8");
  assert.equal(/^\s*import\s/m.test(src), false);
});

test("requireWritePermission kör billing-guarden", () => {
  const src = readFileSync(join(process.cwd(), "lib/permissions/guard.ts"), "utf8");
  const fn = src.slice(src.indexOf("export async function requireWritePermission"));
  const body = fn.slice(0, fn.indexOf("\n}\n"));
  assert.match(body, /isSiteLocked\(siteId\)/);
  assert.match(body, /requirePermission\(/);
});

test("rollfrågan i guarden villkorar site_roles.site_id mot medlemskapets sajt", () => {
  const src = readFileSync(join(process.cwd(), "lib/permissions/guard.ts"), "utf8");
  const matches = src.match(/eq\(siteRoles\.siteId, memberships\.siteId\)/g) ?? [];
  assert.ok(matches.length >= 2, "både getSiteAccess och getCustomRoleNav");
});

test("migrationen har sammansatta främmande nycklar och blockerar radering", () => {
  const sql = readFileSync(join(process.cwd(), "drizzle-manual/0016_site_roles.sql"), "utf8");
  assert.match(sql, /FOREIGN KEY \("custom_role_id", "site_id"\) REFERENCES "public"\."site_roles"\("id", "site_id"\) ON DELETE no action/);
  assert.equal((sql.match(/FOREIGN KEY \("custom_role_id", "site_id"\)/g) ?? []).length, 2);
  assert.doesNotMatch(sql, /\bDROP\b|\bRENAME\b/i);
  assert.match(sql, /"custom_role_id" IS NULL OR "role" = 'editor'/);
});

test("PermissionSet-typen täcker alla nycklar", () => {
  const all: Required<PermissionSet> = {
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
  assert.deepEqual(validatePermissions(all), OWNER_PERMISSIONS);
});


// ---------------------------------------------------------------------------
// Rollformuläret (ingen behörighetshöjning via formulärfält)
// ---------------------------------------------------------------------------

function form(entries: [string, string][]) {
  const fd = new FormData();
  for (const [k, v] of entries) fd.append(k, v);
  return fd;
}
const targets = { pages: ["home", "om-oss", "kontakt"], collections: ["medarbetare"] };

test("formulär: tomt ger inga behörigheter", () => {
  assert.deepEqual(permissionsFromForm(form([]), targets), {});
});

test("formulär: flaggor och alla sidor", () => {
  const out = permissionsFromForm(
    form([
      ["perm.posts.edit", "on"],
      ["perm.pages.edit", "on"],
      ["scope.pages.edit", "all"],
    ]),
    targets,
  );
  assert.deepEqual(out, { "pages.edit": "all", "posts.edit": true });
});

test("formulär: utvalda sidor — okända mål slängs", () => {
  const out = permissionsFromForm(
    form([
      ["perm.pages.edit", "on"],
      ["scope.pages.edit", "list"],
      ["target.pages.edit", "om-oss"],
      ["target.pages.edit", "home"],
      ["target.pages.edit", "finns-inte"],
      ["target.pages.edit", "../../etc"],
    ]),
    targets,
  );
  assert.deepEqual(out, { "pages.edit": ["home", "om-oss"] });
});

test("formulär: utvalda utan val avvisas", () => {
  throwsCode(
    () =>
      permissionsFromForm(
        form([
          ["perm.pages.edit", "on"],
          ["scope.pages.edit", "list"],
          ["target.pages.edit", "finns-inte"],
        ]),
        targets,
      ),
    "empty-list",
  );
});

test("formulär: mål utan ikryssad behörighet ger ingenting", () => {
  assert.deepEqual(permissionsFromForm(form([["scope.pages.edit", "list"], ["target.pages.edit", "home"]]), targets), {});
});

test("formulär: påhittade fält och ägarsaker ignoreras", () => {
  const out = permissionsFromForm(
    form([
      ["perm.settings", "on"],
      ["perm.members", "on"],
      ["perm.roles", "on"],
      ["perm.integration", "on"],
      ["perm.structure", "on"],
      ["perm.billing", "on"],
      ["perm.admin", "on"],
      ["isOwner", "true"],
      ["role", "owner"],
      ["permissions", JSON.stringify({ settings: true })],
      ["perm.seo.edit", "yes"],
    ]),
    targets,
  );
  assert.deepEqual(out, {});
  const access = custom(out);
  for (const cap of OWNER_CAPABILITIES) assert.equal(can(access, cap), false);
});

test("formulär: hantera förfrågningar ger även läsa", () => {
  assert.deepEqual(permissionsFromForm(form([["perm.quotes.manage", "on"]]), targets), {
    "quotes.view": true,
    "quotes.manage": true,
  });
});

test("formulär: samlingar utan fas 2-tabell kan bara vara alla", () => {
  throwsCode(
    () =>
      permissionsFromForm(
        form([
          ["perm.collections.edit", "on"],
          ["scope.collections.edit", "list"],
          ["target.collections.edit", "medarbetare"],
        ]),
        { pages: [], collections: [] },
      ),
    "empty-list",
  );
  assert.deepEqual(permissionsFromForm(form([["perm.collections.edit", "on"]]), { pages: [], collections: [] }), {
    "collections.edit": "all",
  });
});

// ---------------------------------------------------------------------------
// Mejl
// ---------------------------------------------------------------------------

test("mejl: begäran om publicering escapar och har länk", () => {
  const mail = publishRequestEmail({
    name: "Olle",
    requesterName: "Anna <script>",
    siteName: "Bygg & Co",
    entityLabel: "sidan Startsida",
    url: "https://sitecms.se/admin/sites/x/pages/y",
  });
  assert.match(mail.subject, /Anna <script> vill publicera sidan Startsida på Bygg & Co/);
  assert.doesNotMatch(mail.html, /<script>/);
  assert.match(mail.html, /Anna &lt;script&gt;/);
  assert.match(mail.text, /https:\/\/sitecms\.se\/admin\/sites\/x\/pages\/y/);
});

test("mejl: inbjudan med egen roll visar rollens namn, inte redaktör", () => {
  const mail = inviteEmail({
    siteName: "Bygg",
    inviterName: "Olle",
    role: "editor",
    customRole: { name: "Skribent", description: "Skriver inlägg." },
    url: "https://sitecms.se/invite?token=x",
  });
  assert.match(mail.text, /Du får rollen Skribent — Skriver inlägg\./);
  assert.doesNotMatch(mail.text, /redaktör/);
  const plain = inviteEmail({ siteName: "Bygg", inviterName: "Olle", role: "editor", url: "https://x.se" });
  assert.match(plain.text, /redaktör/);
  // En egen roll på en ägarinbjudan ignoreras.
  const owner = inviteEmail({ siteName: "Bygg", inviterName: "Olle", role: "owner", customRole: { name: "Skribent", description: null }, url: "https://x.se" });
  assert.doesNotMatch(owner.text, /Skribent/);
});

console.log(`permissions: ${passed} tester gröna`);
