import { PERMISSION_INFO, isPermissionKey } from "@/lib/permissions";

/** Felkoder från lib/actions/roles.ts → svensk text. */
export function roleErrorMessage(error: string | undefined, key?: string): string | null {
  if (!error) return null;
  const label = key && isPermissionKey(key) ? PERMISSION_INFO[key].label : null;
  switch (error) {
    case "invalid-name":
      return "Ge rollen ett namn (högst 60 tecken). Ägare, Redaktör och Admin är upptagna.";
    case "name-taken":
      return "Det finns redan en roll med det namnet på sajten.";
    case "empty-list":
      return label
        ? `Välj minst en under "${label}", eller välj "alla".`
        : "Välj minst en sida eller samling, eller välj \"alla\".";
    case "invalid-permissions":
      return "Behörigheterna kunde inte sparas. Ladda om sidan och försök igen.";
    case "limit":
      return "Sajten har redan 20 roller, som är max. Ta bort en roll som inte används först.";
    case "not-found":
      return "Rollen finns inte längre.";
    case "in-use":
      return "Rollen används av medlemmar. Ge dem en annan roll under Medlemmar först.";
    case "in-use-invites":
      return "En väntande inbjudan har den här rollen. Återkalla inbjudan under Medlemmar först.";
    default:
      return "Något gick fel. Försök igen.";
  }
}
