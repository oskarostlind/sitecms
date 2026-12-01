import type { Metadata } from "next";
import { SearchX } from "lucide-react";
import { ButtonLink, EmptyState } from "@/components/ui";

/**
 * 404 inne i panelen: okända adresser under /admin (via app/(sv)/admin/[...saknas])
 * och `notFound()` från panelens sidor (t.ex. ett inlägg som inte finns) visas i
 * panelens ram (AdminShell från admin-layouten) med svensk text, i stället för
 * app/global-not-found.tsx. Status 404 och noindex som övriga panelen.
 */
export const metadata: Metadata = {
  title: "Sidan finns inte",
};

export default function AdminNotFound() {
  return (
    <div className="mx-auto max-w-xl py-10">
      <EmptyState
        icon={<SearchX />}
        title="Sidan finns inte"
        description="Adressen finns inte i panelen, eller så har innehållet tagits bort. Kontrollera länken eller gå tillbaka till översikten."
        action={
          <ButtonLink href="/admin" size="sm">
            Till översikten
          </ButtonLink>
        }
      />
    </div>
  );
}
