import { notFound } from "next/navigation";
import { requireCollectionView } from "@/lib/permissions/content-guard";
import { deleteEntryAction } from "@/lib/actions/collections";
import { getCollectionByKey, getEntry } from "@/lib/collections/queries";
import { editorValuesFromData } from "@/lib/collections/serialize";
import { entryTitle } from "@/lib/collections/validate";
import { EntryForm } from "@/components/collections/EntryForm";
import { DeleteEntryButton } from "@/components/collections/DeleteEntryButton";
import { entryFormCollection } from "@/components/collections/entryFormProps";
import { PageHeader } from "@/components/ui";

export default async function EditEntryPage({
  params,
}: {
  params: Promise<{ siteId: string; key: string; entryId: string }>;
}) {
  const { siteId, key: rawKey, entryId } = await params;
  await requireCollectionView(siteId, rawKey);

  const collection = await getCollectionByKey(siteId, decodeURIComponent(rawKey));
  if (!collection) notFound();
  const entry = await getEntry(siteId, collection.id, entryId);
  if (!entry) notFound();

  const listHref = `/admin/sites/${siteId}/samlingar/${encodeURIComponent(collection.key)}`;
  const title = entryTitle(collection.titleField, entry.data);

  return (
    <div>
      <PageHeader
        title={title || "(Utan titel)"}
        description={
          entry.published
            ? "Posten är publicerad – sparade ändringar syns på sajten inom kort."
            : "Posten är ett utkast och syns bara här i panelen."
        }
        breadcrumbs={[{ label: collection.label, href: listHref }, { label: title || "(Utan titel)" }]}
        actions={
          <form action={deleteEntryAction.bind(null, siteId, collection.key, entry.id)}>
            <DeleteEntryButton title={title} />
          </form>
        }
      />
      <EntryForm
        // Ny nyckel när posten sparats om på servern, så att formuläret startar från det sparade.
        key={entry.updatedAt.toISOString()}
        siteId={siteId}
        collection={entryFormCollection(collection)}
        entry={{
          id: entry.id,
          slug: entry.slug,
          published: entry.published,
          publishedAt: entry.publishedAt ? entry.publishedAt.toISOString() : null,
        }}
        initialValues={editorValuesFromData(collection.fields, entry.data)}
        listHref={listHref}
      />
    </div>
  );
}
