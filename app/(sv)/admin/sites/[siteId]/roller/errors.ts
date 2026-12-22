import { PERMISSION_INFO, isPermissionKey } from "@/lib/permissions";
import type { T } from "@/lib/ui-lang";

/** Felkoder från lib/actions/roles.ts → text på panelens språk. */
export function roleErrorMessage(t: T, error: string | undefined, key?: string): string | null {
  if (!error) return null;
  const label = key && isPermissionKey(key) ? t(PERMISSION_INFO[key].label) : null;
  switch (error) {
    case "invalid-name":
      // Spärrade namn är de svenska i båda språken (normalizeRoleName).
      return t(
        "Ge rollen ett namn (högst 60 tecken). Ägare, Redaktör och Admin är upptagna.",
        "Give the role a name (up to 60 characters). The names Ägare, Redaktör and Admin are taken.",
      );
    case "name-taken":
      return t("Det finns redan en roll med det namnet på sajten.", "The site already has a role with that name.");
    case "empty-list":
      return label
        ? t(`Välj minst en under "${label}", eller välj "alla".`, `Choose at least one under "${label}", or choose "all".`)
        : t("Välj minst en sida eller samling, eller välj \"alla\".", "Choose at least one page or collection, or choose \"all\".");
    case "invalid-permissions":
      return t("Behörigheterna kunde inte sparas. Ladda om sidan och försök igen.", "The permissions couldn't be saved. Reload the page and try again.");
    case "limit":
      return t(
        "Sajten har redan 20 roller, som är max. Ta bort en roll som inte används först.",
        "The site already has 20 roles, which is the maximum. Delete an unused role first.",
      );
    case "not-found":
      return t("Rollen finns inte längre.", "The role no longer exists.");
    case "in-use":
      return t("Rollen används av medlemmar. Ge dem en annan roll under Medlemmar först.", "Members are using this role. Give them another role under Members first.");
    case "in-use-invites":
      return t(
        "En väntande inbjudan har den här rollen. Återkalla inbjudan under Medlemmar först.",
        "A pending invitation has this role. Revoke the invitation under Members first.",
      );
    default:
      return t("Något gick fel. Försök igen.", "Something went wrong. Try again.");
  }
}
