import Link from "next/link";
import { ChevronRight, Library } from "lucide-react";
import { hasPermission, requirePermission } from "@/lib/permissions/guard";
import { listCollections } from "@/lib/collections/queries";
import { visibleFields } from "@/lib/collections/validate";
import { CodeBlock } from "@/components/admin/CodeBlock";
import { COLLECTION_CONFIG_EXAMPLE } from "@/components/collections/collectionConfigExample";
import { COLLECTION_FIELD_TYPES } from "@/lib/collections/types";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, PageHeader } from "@/components/ui";

/**
 * Översikt över sajtens samlingar (egna innehållstyper). Har sajten inga
 * förklaras hur de deklareras i sitecms.config, med kodexempel.
 */
export default async function CollectionsPage({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  // Fas 4: collections.edit (minst en samling); listan visar bara rollens samlingar.
  const permission = await requirePermission(siteId, "collections.edit");
  const { isOwner } = permission;
  const rows = (await listCollections(siteId)).filter((row) => hasPermission(permission, "collections.edit", row.key));
  const basePath = `/admin/sites/${siteId}/samlingar`;

  return (
    <div>
      <PageHeader
        title="Samlingar"
        description="Egna innehållstyper för sajten – till exempel medarbetare, projekt eller recensioner."
      />

      {rows.length > 0 ? (
        <Card className="mb-6 overflow-hidden">
          <ul className="divide-y divide-neutral-200" data-testid="collections-list">
            {rows.map((row) => (
              <li key={row.id}>
                <Link
                  href={`${basePath}/${encodeURIComponent(row.key)}`}
                  className="flex items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-neutral-50 focus-visible:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500/50 sm:px-5"
                >
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-md bg-neutral-100 text-neutral-500">
                    <Library className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-neutral-900">{row.label}</p>
                    <p className="truncate text-xs text-neutral-500">
                      {row.description ?? `${visibleFields(row.fields).length} fält`}
                    </p>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-neutral-400" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <EmptyState
          className="mb-6"
          icon={<Library />}
          title="Inga samlingar ännu"
          description={
            isOwner
              ? "Samlingar deklareras i kundsajtens sitecms.config och skapas här när sajten byggs (sitecms-next sync). Exemplet nedan ger en lista med medarbetare."
              : "Den som byggt sajten kan lägga till samlingar, till exempel medarbetare eller projekt, som du sedan fyller i här."
          }
          data-testid="collections-empty"
        />
      )}

      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>{rows.length > 0 ? "Lägg till eller ändra samlingar" : "Så skapar du en samling"}</CardTitle>
            <CardDescription>
              Lägg till <code className="font-mono">collections</code> i <code className="font-mono">sitecms.config.ts</code>{" "}
              och kör <code className="font-mono">npx sitecms-next sync</code> (körs automatiskt vid varje bygge). Fält du tar
              bort ur configen döljs men datat sparas; <code className="font-mono">--prune</code> tar bort det på riktigt.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CodeBlock code={COLLECTION_CONFIG_EXAMPLE} filename="sitecms.config.ts" language="ts" />
            <p className="text-xs text-neutral-500">
              Fälttyper: {COLLECTION_FIELD_TYPES.join(", ")}. Högst 20 samlingar per sajt, 30 fält per samling och 2 000 poster
              per samling. Posterna hämtas med <code className="font-mono">GET /api/v1/site/collections/medarbetare</code>.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
