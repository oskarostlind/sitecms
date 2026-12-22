import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { History, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { pages, blocks, sites } from "@/lib/db/schema";
import { requirePageViewById } from "@/lib/permissions/guard";
import { draftAccessFor } from "@/lib/permissions/content-guard";
import { createBlock } from "@/lib/actions/structure";
import PageBlockEditor from "@/components/admin/PageBlockEditor";
import { PreviewToggleButton } from "@/components/admin/PreviewToggleButton";
import { FlashToast } from "@/components/admin/FlashToast";
import { groupSortIndex, groupTitle } from "@/components/admin/labels";
import {
  Alert,
  ButtonLink,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Field,
  Input,
  PageHeader,
  Select,
  SubmitButton,
  fieldIds,
} from "@/components/ui";
import { siteUrl } from "@/lib/site-url";
import type { BlockDTO, BlockGroupDTO } from "@/components/admin/types";
import { getEditorState, publishDueLazily } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { resolveEditorLocale } from "@/lib/i18n/editor";
import { getT } from "@/lib/ui-lang-server";
import { tx, type T, type UiText } from "@/lib/ui-lang";
import { LocaleSwitcher, withLocaleParam } from "@/components/admin/LocaleSwitcher";
import { TranslationPanel } from "@/components/admin/TranslationPanel";

const ERROR_MESSAGES: Record<string, UiText> = {
  "missing-key": tx("Fyll i en nyckel för fältet, t.ex. hero.title.", "Enter a key for the field, e.g. hero.title."),
  "invalid-key": tx("Nyckeln kan bara innehålla bokstäver a–z, siffror, punkt, bindestreck och understreck – t.ex. hero.title.", "The key can only contain letters a–z, digits, full stops, hyphens and underscores – e.g. hero.title."),
  "invalid-type": tx("Välj en giltig fälttyp.", "Choose a valid field type."),
  "key-taken": tx("Det finns redan ett fält med den nyckeln på sidan.", "There is already a field with that key on the page."),
  "field-not-found": tx("Fältet finns inte längre.", "The field no longer exists."),
};

const FLASH_MESSAGES = {
  created: { title: tx("Klart", "Done"), description: tx("Ändringen i sidans struktur är sparad.", "The change to the page structure is saved.") },
  deleted: { title: tx("Fältet togs bort", "Field deleted") },
};

export default async function PageEditorPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; pageId: string }>;
  searchParams: Promise<{ error?: string; locale?: string }>;
}) {
  const { siteId, pageId } = await params;
  // Fas 4: pages.edit för just den här sidans slug (slugen slås upp med site_id) — samma på alla språk.
  const permission = await requirePageViewById(siteId, pageId);
  const { isOwner } = permission;
  const { error, locale: requestedLocale } = await searchParams;
  const t = await getT();

  const [page] = await db
    .select()
    .from(pages)
    .where(and(eq(pages.id, pageId), eq(pages.siteId, siteId)))
    .limit(1);

  if (!page) notFound();

  // Förfallna schemalagda utkast publiceras innan sidan visas (fas 1).
  await publishDueLazily(siteId);

  // Språkväljaren (integrationen D): på ett översättningsspråk visas översättningsredigeringen.
  const editorLocale = await resolveEditorLocale(siteId, requestedLocale);
  const basePath = `/admin/sites/${siteId}/pages/${page.id}`;
  const switcher = editorLocale.multiple ? (
    <LocaleSwitcher settings={editorLocale.settings} current={editorLocale.code} hrefFor={(code) => withLocaleParam(basePath, code)} />
  ) : null;
  if (editorLocale.translation) {
    return (
      <div>
        <PageHeader
          breadcrumbs={[{ label: t("Sidor", "Pages"), href: `/admin/sites/${siteId}/pages` }, { label: page.title }]}
          title={page.title}
          description={`/${page.slug}`}
          actions={<PreviewToggleButton />}
        />
        {switcher}
        <TranslationPanel
          siteId={siteId}
          entityType="page"
          entityId={page.id}
          locale={editorLocale}
          returnTo={withLocaleParam(basePath, editorLocale.code)}
          error={error}
          preview={{ pageSlug: page.slug, isOwner }}
          permission={permission}
        />
      </div>
    );
  }

  const { state: draftState, draftData } = await getEditorState({ siteId, type: "page", entityId: page.id });
  const locked = draftState.draftMode || draftState.draft ? await isSiteLocked(siteId) : false;
  const draftAccess = await draftAccessFor(siteId, permission, { type: "page", entityId: page.id }, draftState.draftMode);

  const [site] = await db
    .select({ domain: sites.domain })
    .from(sites)
    .where(eq(sites.id, siteId))
    .limit(1);
  const siteDomain = site?.domain ?? null;

  // För förhandsgranskningen: klickar man på ett fält i sajten som hör till en
  // annan sida kan editorn länka dit.
  const sitePages = await db
    .select({ id: pages.id, slug: pages.slug, title: pages.title })
    .from(pages)
    .where(eq(pages.siteId, siteId))
    .orderBy(asc(pages.sortOrder));

  const pageBlocks = await db
    .select()
    .from(blocks)
    .where(and(eq(blocks.pageId, pageId), eq(blocks.siteId, siteId)))
    .orderBy(asc(blocks.sortOrder), asc(blocks.createdAt));

  // Gruppordning: kända grupper (labels.ts) först, därefter i den ordning
  // grupperna dyker upp i sidans fältordning (= schema-deklarationens ordning).
  const firstSeen = new Map<string, number>();
  const groupsMap = new Map<string, BlockDTO[]>();
  for (const block of pageBlocks) {
    const dotIndex = block.key.indexOf(".");
    const prefix = dotIndex >= 0 ? block.key.slice(0, dotIndex) : block.key;
    // Utkastet (om det finns) är utgångsläget i fälten; live ligger kvar på sajten.
    const fromDraft = draftData?.blocks[block.key];
    const dto: BlockDTO = {
      id: block.id,
      key: block.key,
      type: block.type,
      value: (fromDraft ? fromDraft.value : block.value) ?? "",
      alt: (fromDraft ? fromDraft.alt : block.alt) ?? "",
      label: block.label,
      help: block.help,
      sortOrder: block.sortOrder,
    };
    if (!groupsMap.has(prefix)) {
      groupsMap.set(prefix, []);
      firstSeen.set(prefix, firstSeen.size);
    }
    groupsMap.get(prefix)!.push(dto);
  }

  const groups: BlockGroupDTO[] = Array.from(groupsMap.entries())
    .map(([prefix, groupBlocks]) => ({
      key: prefix,
      title: groupTitle(t, prefix),
      blocks: groupBlocks.sort((a, b) => a.sortOrder - b.sortOrder),
    }))
    .sort(
      (a, b) =>
        groupSortIndex(a.key) - groupSortIndex(b.key) || (firstSeen.get(a.key) ?? 0) - (firstSeen.get(b.key) ?? 0),
    );

  const baseUrl = siteUrl(siteDomain);
  const pageUrl = baseUrl ? `${baseUrl}/${page.slug === "home" ? "" : page.slug}` : null;
  const fieldCount = pageBlocks.length;
  const errorMessage = error ? t(ERROR_MESSAGES[error] ?? tx("Något gick fel. Försök igen.", "Something went wrong. Try again.")) : null;

  return (
    <div>
      <Suspense fallback={null}>
        <FlashToast
          messages={{
            created: { title: t(FLASH_MESSAGES.created.title), description: t(FLASH_MESSAGES.created.description) },
            deleted: { title: t(FLASH_MESSAGES.deleted.title) },
          }}
        />
      </Suspense>

      {/* data-editor-header: döljs när den delade förhandsgranskningsvyn är öppen (globals.css). */}
      <div data-editor-header="">
      <PageHeader
        breadcrumbs={[{ label: t("Sidor", "Pages"), href: `/admin/sites/${siteId}/pages` }, { label: page.title }]}
        title={page.title}
        description={
          page.description ? (
            <>
              <span className="block text-neutral-600">{page.description}</span>
              <span className="mt-0.5 block text-xs">
                /{page.slug} · {t(`${fieldCount} fält`, fieldCount === 1 ? "1 field" : `${fieldCount} fields`)}
              </span>
            </>
          ) : (
            t(`/${page.slug} · ${fieldCount} fält`, `/${page.slug} · ${fieldCount === 1 ? "1 field" : `${fieldCount} fields`}`)
          )
        }
        actions={
          <>
            {pageUrl ? (
              <ButtonLink href={pageUrl} target="_blank" rel="noopener noreferrer" variant="ghost">
                {t("Visa sidan", "View page")} <span aria-hidden>↗</span>
                <span className="sr-only">{t("(öppnas i ny flik)", "(opens in a new tab)")}</span>
              </ButtonLink>
            ) : null}
            <ButtonLink
              href={historyHref(siteId, "page", page.id)}
              variant="ghost"
              icon={<History />}
              data-testid="history-link"
            >
              {t("Historik", "History")}
            </ButtonLink>
            <PreviewToggleButton />
          </>
        }
      />
      {switcher}
      </div>

      <PageBlockEditor
        topSlot={errorMessage ? <Alert tone="danger">{errorMessage}</Alert> : undefined}
        preview={{
          pageTitle: page.title,
          pageMeta: t(`/${page.slug} · ${fieldCount} fält`, `/${page.slug} · ${fieldCount === 1 ? "1 field" : `${fieldCount} fields`}`),
          isOwner,
          sitePages,
        }}
        siteId={siteId}
        groups={groups}
        siteDomain={siteDomain}
        pageSlug={page.slug}
        pageId={page.id}
        canManageStructure={isOwner}
        drafts={{
          draftMode: draftState.draftMode,
          baseRevisionId: draftState.baseRevisionId,
          draft: draftState.draft,
          locked,
          historyHref: historyHref(siteId, "page", page.id),
          access: draftAccess,
        }}
        structureSlot={isOwner ? <AddFieldCard siteId={siteId} pageId={page.id} t={t} /> : undefined}
      />
    </div>
  );
}

/** "Lägg till fält" — bara owners/admin. Server action-formulär, fungerar utan JS. */
function AddFieldCard({ siteId, pageId, t }: { siteId: string; pageId: string; t: T }) {
  return (
    <Card id="lagg-till-falt" className="scroll-mt-20 border-dashed">
      <CardHeader>
        <CardTitle>{t("Lägg till fält", "Add field")}</CardTitle>
        <CardDescription>
          {t("Nya fält hamnar sist i sin grupp. Gruppen är delen före punkten i nyckeln –", "New fields go last in their group. The group is the part before the full stop in the key –")}{" "}
          {/* ui-lang-ok: exempelnyckel */}
          <code className="font-mono text-xs">hero.title</code>{" "}
          {t('hamnar i gruppen "hero". Kundsajten hämtar fältet med samma nyckel.', 'goes in the group "hero". The customer site fetches the field using the same key.')}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={createBlock.bind(null, siteId, pageId)} aria-label={t("Lägg till fält", "Add field")} className="grid gap-3 sm:grid-cols-2">
          <Field htmlFor="new-field-key" label={t("Nyckel", "Key")} required hint={t("T.ex. hero.title eller kontakt.telefon.", "E.g. hero.title or contact.phone.")}>
            <Input
              id="new-field-key"
              name="key"
              type="text"
              required
              placeholder={t("grupp.namn", "group.name")}
              pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]*"
              maxLength={100}
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              aria-describedby={fieldIds("new-field-key").hintId}
            />
          </Field>
          <Field htmlFor="new-field-type" label={t("Typ", "Type")}>
            <Select id="new-field-type" name="type" defaultValue="text">
              <option value="text">{t("Text", "Text")}</option>
              <option value="richtext">{t("Formaterad text", "Rich text")}</option>
              <option value="image">{t("Bild", "Image")}</option>
            </Select>
          </Field>
          <Field htmlFor="new-field-label" label={t("Etikett", "Label")} hint={t("Det redaktören ser ovanför fältet, t.ex. Rubrik.", "What the editor sees above the field, e.g. Heading.")}>
            <Input
              id="new-field-label"
              name="label"
              type="text"
              maxLength={200}
              aria-describedby={fieldIds("new-field-label").hintId}
            />
          </Field>
          <Field htmlFor="new-field-help" label={t("Hjälptext", "Help text")} hint={t("Valfri, t.ex. Max 60 tecken.", "Optional, e.g. Max 60 characters.")}>
            <Input
              id="new-field-help"
              name="help"
              type="text"
              maxLength={1000}
              aria-describedby={fieldIds("new-field-help").hintId}
            />
          </Field>
          <div className="sm:col-span-2">
            <SubmitButton variant="secondary" icon={<Plus />} pendingText={t("Lägger till…", "Adding…")}>
              {t("Lägg till fält", "Add field")}
            </SubmitButton>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
