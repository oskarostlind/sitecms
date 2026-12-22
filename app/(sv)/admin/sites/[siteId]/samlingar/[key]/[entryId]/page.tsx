import { notFound } from "next/navigation";
import { draftAccessFor, requireCollectionView } from "@/lib/permissions/content-guard";
import { deleteEntryAction } from "@/lib/actions/collections";
import { getCollectionByKey, getEntry } from "@/lib/collections/queries";
import { editorValuesFromData } from "@/lib/collections/serialize";
import { entryTitle } from "@/lib/collections/validate";
import { EntryForm } from "@/components/collections/EntryForm";
import { DeleteEntryButton } from "@/components/collections/DeleteEntryButton";
import { entryFormCollection } from "@/components/collections/entryFormProps";
import { ButtonLink, PageHeader } from "@/components/ui";
import { getT } from "@/lib/ui-lang-server";
import { History } from "lucide-react";
import { getEditorState, publishDueLazily } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { resolveEditorLocale } from "@/lib/i18n/editor";
import { LocaleSwitcher, withLocaleParam } from "@/components/admin/LocaleSwitcher";
import { TranslationPanel } from "@/components/admin/TranslationPanel";

export default async function EditEntryPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; key: string; entryId: string }>;
  searchParams: Promise<{ locale?: string; error?: string }>;
}) {
  const { siteId, key: rawKey, entryId } = await params;
  // Fas 4: collections.edit för samlingens nyckel — samma på alla språk.
  const permission = await requireCollectionView(siteId, rawKey);
  const { locale: requestedLocale, error } = await searchParams;
  const t = await getT();

  const collection = await getCollectionByKey(siteId, decodeURIComponent(rawKey));
  if (!collection) notFound();
  // Förfallna schemalagda utkast publiceras innan sidan visas (fas 1).
  await publishDueLazily(siteId);
  const entry = await getEntry(siteId, collection.id, entryId);
  if (!entry) notFound();

  const listHref = `/admin/sites/${siteId}/samlingar/${encodeURIComponent(collection.key)}`;
  // Språkväljaren (integrationen D).
  const editorLocale = await resolveEditorLocale(siteId, requestedLocale);
  const basePath = `${listHref}/${entry.id}`;
  const switcher = editorLocale.multiple ? (
    <LocaleSwitcher settings={editorLocale.settings} current={editorLocale.code} hrefFor={(code) => withLocaleParam(basePath, code)} />
  ) : null;
  if (editorLocale.translation) {
    const liveTitle = entryTitle(collection.titleField, entry.data) || t("(Utan titel)", "(Untitled)");
    return (
      <div>
        <PageHeader title={liveTitle} breadcrumbs={[{ label: collection.label, href: listHref }, { label: liveTitle }]} />
        {switcher}
        <TranslationPanel
          siteId={siteId}
          entityType="entry"
          entityId={entry.id}
          locale={editorLocale}
          returnTo={withLocaleParam(basePath, editorLocale.code)}
          error={error}
          permission={permission}
        />
      </div>
    );
  }

  const { state, draftData } = await getEditorState({ siteId, type: "entry", entityId: entry.id });
  const locked = state.draftMode || state.draft ? await isSiteLocked(siteId) : false;
  // Formuläret utgår från utkastet när det finns; det publicerade ligger kvar på sajten.
  const formData = draftData ? draftData.data : entry.data;
  const formSlug = draftData ? draftData.slug : entry.slug;
  const title = entryTitle(collection.titleField, formData);
  const history = historyHref(siteId, "entry", entry.id);
  const draftAccess = await draftAccessFor(siteId, permission, { type: "entry", entityId: entry.id }, state.draftMode);

  return (
    <div>
      <PageHeader
        title={title || t("(Utan titel)", "(Untitled)")}
        description={
          state.draftMode
            ? t(
                "Spara skriver ett utkast. Publicera eller schemalägg när du är klar – först då syns ändringen på sajten.",
                "Save writes a draft. Publish or schedule when you’re done – only then does the change appear on the site.",
              )
            : entry.published
              ? t("Posten är publicerad – sparade ändringar syns på sajten inom kort.", "The entry is published – saved changes appear on the site shortly.")
              : t("Posten är ett utkast och syns bara här i panelen.", "The entry is a draft and is only visible here in the panel.")
        }
        breadcrumbs={[{ label: collection.label, href: listHref }, { label: title || t("(Utan titel)", "(Untitled)") }]}
        actions={
          <>
            <ButtonLink href={history} variant="ghost" icon={<History />} data-testid="history-link">
              {t("Historik", "History")}
            </ButtonLink>
            <form action={deleteEntryAction.bind(null, siteId, collection.key, entry.id)}>
              <DeleteEntryButton title={title} />
            </form>
          </>
        }
      />
      {switcher}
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
          access: draftAccess,
        }}
      />
    </div>
  );
}
