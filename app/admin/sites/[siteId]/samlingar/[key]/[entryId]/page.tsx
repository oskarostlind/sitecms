import { notFound } from "next/navigation";
import { requireSiteAccess } from "@/lib/guard";
import { deleteEntryAction } from "@/lib/actions/collections";
import { getCollectionByKey, getEntry } from "@/lib/collections/queries";
import { editorValuesFromData } from "@/lib/collections/serialize";
import { entryTitle } from "@/lib/collections/validate";
import { EntryForm } from "@/components/collections/EntryForm";
import { DeleteEntryButton } from "@/components/collections/DeleteEntryButton";
import { entryFormCollection } from "@/components/collections/entryFormProps";
import { ButtonLink, PageHeader } from "@/components/ui";
import { History } from "lucide-react";
import { getEditorState, publishDueLazily } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";

export default async function EditEntryPage({
  params,
}: {
  params: Promise<{ siteId: string; key: string; entryId: string }>;
}) {
  const { siteId, key: rawKey, entryId } = await params;
  await requireSiteAccess(siteId);

  const collection = await getCollectionByKey(siteId, decodeURIComponent(rawKey));
  if (!collection) notFound();
  // Förfallna schemalagda utkast publiceras innan sidan visas (fas 1).
  await publishDueLazily(siteId);
  const entry = await getEntry(siteId, collection.id, entryId);
  if (!entry) notFound();

  const listHref = `/admin/sites/${siteId}/samlingar/${encodeURIComponent(collection.key)}`;
  const { state, draftData } = await getEditorState({ siteId, type: "entry", entityId: entry.id });
  const locked = state.draftMode || state.draft ? await isSiteLocked(siteId) : false;
  // Formuläret utgår från utkastet när det finns; det publicerade ligger kvar på sajten.
  const formData = draftData ? draftData.data : entry.data;
  const formSlug = draftData ? draftData.slug : entry.slug;
  const title = entryTitle(collection.titleField, formData);
  const history = historyHref(siteId, "entry", entry.id);

  return (
    <div>
      <PageHeader
        title={title || "(Utan titel)"}
        description={
          state.draftMode
            ? "Spara skriver ett utkast. Publicera eller schemalägg när du är klar – först då syns ändringen på sajten."
            : entry.published
              ? "Posten är publicerad – sparade ändringar syns på sajten inom kort."
              : "Posten är ett utkast och syns bara här i panelen."
        }
        breadcrumbs={[{ label: collection.label, href: listHref }, { label: title || "(Utan titel)" }]}
        actions={
          <>
            <ButtonLink href={history} variant="ghost" icon={<History />} data-testid="history-link">
              Historik
            </ButtonLink>
            <form action={deleteEntryAction.bind(null, siteId, collection.key, entry.id)}>
              <DeleteEntryButton title={title} />
            </form>
          </>
        }
      />
      <EntryForm
        // Ny nyckel när posten eller utkastet sparats om på servern, så att formuläret startar från det sparade.
        key={`${entry.updatedAt.toISOString()}|${state.draft?.updatedAt ?? "live"}`}
        siteId={siteId}
        collection={entryFormCollection(collection)}
        entry={{
          id: entry.id,
          slug: formSlug,
          published: entry.published,
          publishedAt: entry.publishedAt ? entry.publishedAt.toISOString() : null,
        }}
        initialValues={editorValuesFromData(collection.fields, formData)}
        listHref={listHref}
        drafts={{
          draftMode: state.draftMode,
          baseRevisionId: state.baseRevisionId,
          draft: state.draft,
          locked,
          historyHref: history,
          livePublished: entry.published,
        }}
      />
    </div>
  );
}
