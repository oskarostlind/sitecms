import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui";

/**
 * 404 inne i panelen: okända adresser under /admin (via app/(sv)/admin/[...saknas])
 * och `notFound()` från panelens sidor (t.ex. ett inlägg som inte finns) visas i
 * panelens ram (AdminShell från admin-layouten) med svensk text, i stället för
 * app/global-not-found.tsx. Status 404 och noindex som övriga panelen.
 *
 * Titeln sätts med ett `<title>`-element (React lyfter det till head): Next tar inte
 * `metadata` från not-found-filer i ett segment, så annars stod "Panel | sitecms" kvar.
 */
export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <title>Sidan finns inte | sitecms</title>
      <div className="flex flex-col items-center rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-10 text-center">
        <div aria-hidden className="mb-3 flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-500">
          <SearchX className="size-5" />
        </div>
        <h1 className="text-base font-semibold text-neutral-900">Sidan finns inte</h1>
        <p className="mt-1 max-w-sm text-sm text-neutral-500">
          Adressen finns inte i panelen, eller så har innehållet tagits bort. Kontrollera länken eller gå tillbaka till
          översikten.
        </p>
        <div className="mt-4">
          <ButtonLink href="/admin" size="sm">
            Till översikten
          </ButtonLink>
        </div>
      </div>
    </div>
  );
}
