/**
 * Rollformulärets fält → behörighetsobjekt. Ren modul (ingen DB), testad i
 * scripts/permissions-test.ts.
 *
 * Fältnamn (components/admin/RoleForm.tsx):
 *   perm.<nyckel>     = "on"            — behörigheten är ikryssad
 *   scope.<nyckel>    = "all" | "list"  — bara pages.edit / collections.edit
 *   target.<nyckel>   = slug/nyckel     — flera värden, bara när scope = list
 *
 * Bara kända fältnamn läses; allt annat i formuläret ignoreras, så inga
 * extra fält kan ge fler behörigheter. Resultatet går alltid genom
 * validatePermissions (strikt) innan det sparas.
 */
import {
  PERMISSION_KEYS,
  PermissionValidationError,
  isScopedPermission,
  validatePermissions,
  type PermissionSet,
  type ScopedPermissionKey,
} from "./index";

export type RoleFormTargets = {
  /** Sajtens page-slugs just nu — mål utanför listan slängs. */
  pages: readonly string[];
  /** Sajtens samlingsnycklar (fas 2), eller tom lista. */
  collections: readonly string[];
};

export type FormReader = {
  get(name: string): unknown;
  getAll(name: string): unknown[];
};

function available(key: ScopedPermissionKey, targets: RoleFormTargets): ReadonlySet<string> {
  return new Set(key === "pages.edit" ? targets.pages : targets.collections);
}

/**
 * Läser behörigheterna ur formuläret. Kastar PermissionValidationError
 * (t.ex. "empty-list" när "bara valda" är markerat utan något val).
 */
export function permissionsFromForm(form: FormReader, targets: RoleFormTargets): PermissionSet {
  const raw: Record<string, unknown> = {};
  for (const key of PERMISSION_KEYS) {
    if (form.get(`perm.${key}`) !== "on") continue;
    if (isScopedPermission(key)) {
      const scope = form.get(`scope.${key}`);
      if (scope === "list") {
        const allowed = available(key, targets);
        const picked = form
          .getAll(`target.${key}`)
          .filter((v): v is string => typeof v === "string" && allowed.has(v));
        if (picked.length === 0) {
          throw new PermissionValidationError(`${key}: välj minst ett mål`, "empty-list", key);
        }
        raw[key] = picked;
      } else {
        raw[key] = "all";
      }
    } else {
      raw[key] = true;
    }
  }
  // Hantera förfrågningar förutsätter att man får läsa dem.
  if (raw["quotes.manage"] === true) raw["quotes.view"] = true;
  return validatePermissions(raw);
}
