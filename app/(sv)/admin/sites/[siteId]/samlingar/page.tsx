import Link from "next/link";
import { BookOpen, ChevronRight, Library } from "lucide-react";
import { hasPermission, requirePermission } from "@/lib/permissions/guard";
import { listCollections } from "@/lib/collections/queries";
import { visibleFields } from "@/lib/collections/validate";
import { CodeBlock } from "@/components/admin/CodeBlock";
import { COLLECTION_CONFIG_EXAMPLE } from "@/components/collections/collectionConfigExample";
import { COLLECTION_FIELD_TYPES } from "@/lib/collections/types";
import { getT } from "@/lib/ui-lang-server";
import { ButtonLink, Card, CardContent, CardDescription, CardHeader, CardTitle, EmptyState, PageHeader } from "@/components/ui";

/**
 * Översikt över sajtens samlingar (egna innehållstyper). Har sajten inga
 * förklaras hur de deklareras i sitecms.config, med kodexempel.
 */
export default async function CollectionsPage({ params }: { params: Promise<{ siteId: string }> }) {
  const { siteId } = await params;
  const t = await getT();
  // Fas 4: collections.edit (minst en samling); listan visar bara rollens samlingar.
  const permission = await requirePermission(siteId, "collections.edit");
  const { isOwner } = permission;
  const rows = (await listCollections(siteId)).filter((row) => hasPermission(permission, "collections.edit", row.key));
  const basePath = `/admin/sites/${siteId}/samlingar`;

  return (
    <div>
      <PageHeader
        title={t("Samlingar", "Collections")}
        description={t(
          "Egna innehållstyper för sajten – till exempel medarbetare, projekt eller recensioner.",
          "Custom content types for the site – for example team members, projects or reviews.",
        )}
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
                      {row.description ??
                        t(`${visibleFields(row.fields).length} fält`, `${visibleFields(row.fields).length} ${visibleFields(row.fields).length === 1 ? "field" : "fields"}`)}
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
          title={t("Inga samlingar ännu", "No collections yet")}
          description={
            isOwner
              ? t(
                  "Samlingar skapas inte här i panelen. Den som utvecklar sajten deklarerar dem i kundsajtens sitecms.config, och de dyker upp här nästa gång sajten byggs (sitecms-next sync). Exemplet nedan ger en lista med medarbetare.",
                  "Collections aren’t created here in the panel. The site’s developer declares them in the site’s sitecms.config, and they appear here the next time the site is built (sitecms-next sync). The example below gives a list of team members.",
                )
              : t(
                  "Samlingar skapas inte här i panelen. Den som utvecklar sajten lägger till dem, till exempel medarbetare eller projekt, och sedan fyller du i dem här.",
                  "Collections aren’t created here in the panel. The site’s developer adds them, for example team members or projects, and then you fill them in here.",
                )
          }
          action={
            <ButtonLink href="/docs#samlingar" variant="secondary" size="sm" icon={<BookOpen />}>
              {t("Läs om samlingar i dokumentationen", "Read about collections in the docs")}
            </ButtonLink>
          }
          data-testid="collections-empty"
        />
      )}

      {isOwner ? (
        <Card>
          <CardHeader>
            <CardTitle>{rows.length > 0 ? t("Lägg till eller ändra samlingar", "Add or change collections") : t("Så skapar du en samling", "How to create a collection")}</CardTitle>
            <CardDescription>
              {t("Lägg till", "Add")} <code className="font-mono">collections</code> {t("i", "to")} <code className="font-mono">sitecms.config.ts</code>{" "}{/* ui-lang-ok: kod */}
              {t("och kör", "and run")} <code className="font-mono">npx sitecms-next sync</code>{" "}{/* ui-lang-ok: kod */}
              {t(
                "(körs automatiskt vid varje bygge). Fält du tar bort ur configen döljs men datat sparas;",
                "(runs automatically on every build). Fields you remove from the config are hidden but their data is kept;",
              )}{" "}
              <code className="font-mono">--prune</code> {t("tar bort det på riktigt.", "deletes it for good.")}{/* ui-lang-ok: kod */}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <CodeBlock code={t(COLLECTION_CONFIG_EXAMPLE)} filename="sitecms.config.ts" language="ts" />
            <p className="text-xs text-neutral-500">
              {t("Fälttyper:", "Field types:")} {COLLECTION_FIELD_TYPES.join(", ")}.{" "}
              {t(
                "Högst 20 samlingar per sajt, 30 fält per samling och 2 000 poster per samling. Posterna hämtas med",
                "At most 20 collections per site, 30 fields per collection and 2,000 entries per collection. Fetch the entries with",
              )}{" "}
              <code className="font-mono">{t("GET /api/v1/site/collections/medarbetare", "GET /api/v1/site/collections/team")}</code>.
            </p>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
