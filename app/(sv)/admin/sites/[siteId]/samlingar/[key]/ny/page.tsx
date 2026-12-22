import { notFound } from "next/navigation";
import { requireCollectionView } from "@/lib/permissions/content-guard";
import { getCollectionByKey } from "@/lib/collections/queries";
import { editorValuesFromData } from "@/lib/collections/serialize";
import { EntryForm } from "@/components/collections/EntryForm";
import { entryFormCollection } from "@/components/collections/entryFormProps";
import { PageHeader } from "@/components/ui";
import { getDraftMode } from "@/lib/content/store";
import { getT } from "@/lib/ui-lang-server";

export default async function NewEntryPage({ params }: { params: Promise<{ siteId: string; key: string }> }) {
  const { siteId, key: rawKey } = await params;
  await requireCollectionView(siteId, rawKey);

  const collection = await getCollectionByKey(siteId, decodeURIComponent(rawKey));
  if (!collection) notFound();

  const listHref = `/admin/sites/${siteId}/samlingar/${encodeURIComponent(collection.key)}`;
  const singular = collection.singular.toLowerCase();
  const draftMode = await getDraftMode(siteId);
  const t = await getT();

  return (
    <div>
      <PageHeader
        title={t(`Ny ${singular}`, `New ${singular}`)}
        description={t(
          "Fyll i fälten och klicka på Spara. Posten syns på sajten först när du publicerar den.",
          "Fill in the fields and click Save. The entry doesn’t appear on the site until you publish it.",
        )}
        breadcrumbs={[{ label: collection.label, href: listHref }, { label: t(`Ny ${singular}`, `New ${singular}`) }]}
      />
      <EntryForm
        siteId={siteId}
        collection={entryFormCollection(collection)}
        entry={null}
        initialValues={editorValuesFromData(collection.fields, {})}
        listHref={listHref}
        drafts={{ draftMode, baseRevisionId: null, draft: null, locked: false, livePublished: false }}
      />
    </div>
  );
}
