import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { History, Trash2 } from "lucide-react";
import { db, seoMeta, sites } from "@/lib/db";
import { requirePermission } from "@/lib/permissions/guard";
import { draftAccessFor } from "@/lib/permissions/content-guard";
import { updateSeoMeta, deleteSeoMeta } from "@/lib/actions/seo";
import { displayDomain } from "@/lib/site-url";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { SeoForm } from "@/components/content/SeoForm";
import { DraftBar } from "@/components/admin/DraftBar";
import { FlashToast } from "@/components/admin/FlashToast";
import { ButtonLink, Card, CardContent, PageHeader, buttonClassName } from "@/components/ui";
import { getEditorState, publishDueLazily } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { resolveEditorLocale } from "@/lib/i18n/editor";
import { LocaleSwitcher, withLocaleParam } from "@/components/admin/LocaleSwitcher";
import { TranslationPanel } from "@/components/admin/TranslationPanel";
import { getT } from "@/lib/ui-lang-server";

export default async function EditSeoPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; seoId: string }>;
  searchParams: Promise<{ locale?: string; error?: string }>;
}) {
  const { siteId, seoId } = await params;
  const permission = await requirePermission(siteId, "seo.edit");
  const t = await getT();
  const flashMessages = {
    draftsaved: {
      title: t("Utkast sparat", "Draft saved"),
      description: t("Ändringen syns inte på sajten förrän du klickar på Publicera.", "The change won't show on the site until you click Publish."),
    },
  };
  await publishDueLazily(siteId);
  const { locale: requestedLocale, error } = await searchParams;

  const [[entry], [site]] = await Promise.all([
    db
      .select()
      .from(seoMeta)
      .where(and(eq(seoMeta.id, seoId), eq(seoMeta.siteId, siteId)))
      .limit(1),
    db.select({ name: sites.name, domain: sites.domain }).from(sites).where(eq(sites.id, siteId)).limit(1),
  ]);

  if (!entry) {
    notFound();
  }

  // Språkväljaren (integrationen D).
  const editorLocale = await resolveEditorLocale(siteId, requestedLocale);
  const basePath = `/admin/sites/${siteId}/seo/${entry.id}`;
  const switcher = editorLocale.multiple ? (
    <LocaleSwitcher settings={editorLocale.settings} current={editorLocale.code} hrefFor={(code) => withLocaleParam(basePath, code)} />
  ) : null;
  if (editorLocale.translation) {
    return (
      <div className="max-w-5xl">
        <PageHeader
          title={`SEO: ${entry.pageSlug}`}
          breadcrumbs={[{ label: "SEO", href: `/admin/sites/${siteId}/seo` }, { label: entry.pageSlug }]}
        />
        {switcher}
        <TranslationPanel
          siteId={siteId}
          entityType="seo"
          entityId={entry.pageSlug}
          locale={editorLocale}
          returnTo={withLocaleParam(basePath, editorLocale.code)}
          error={error}
          permission={permission}
        />
      </div>
    );
  }

  const { state, draftData } = await getEditorState({ siteId, type: "seo", entityId: entry.pageSlug });
  const locked = state.draftMode || state.draft ? await isSiteLocked(siteId) : false;
  const values = draftData ?? { title: entry.title, description: entry.description, ogImage: entry.ogImage };
  const history = historyHref(siteId, "seo", entry.pageSlug);
  const draftAccess = await draftAccessFor(siteId, permission, { type: "seo", entityId: entry.pageSlug }, state.draftMode);

  return (
    <div className="max-w-3xl">
      <Suspense fallback={null}>
        <FlashToast messages={flashMessages} />
      </Suspense>
      <PageHeader
        title={`SEO: ${entry.pageSlug}`}
        description={
          state.draftMode
            ? t("Styr hur sidan visas i Google och när den delas. Spara skriver ett utkast som du publicerar när du är klar.", "Control how the page appears in Google and when it is shared. Save writes a draft that you publish when you're done.")
            : t("Styr hur sidan visas i Google och när den delas i sociala medier.", "Control how the page appears in Google and when it is shared on social media.")
        }
        breadcrumbs={[{ label: "SEO", href: `/admin/sites/${siteId}/seo` }, { label: entry.pageSlug }]}
        actions={
          <>
            <ButtonLink href={history} variant="ghost" icon={<History />} data-testid="history-link">
              {t("Historik", "History")}
            </ButtonLink>
            {/* Eget formulär, utanför SEO-formuläret (det ska bara ha en submit-knapp). */}
            <form action={deleteSeoMeta.bind(null, siteId, entry.id)}>
              <ConfirmButton
                confirmText={t("Ta bort SEO-posten för denna sida?", "Delete the SEO entry for this page?")}
                className={buttonClassName({ variant: "danger" })}
              >
                <Trash2 aria-hidden className="size-4" />
                {t("Ta bort", "Delete")}
              </ConfirmButton>
            </form>
          </>
        }
      />

      {switcher}
      {state.draftMode || state.draft ? (
        <Card className="mb-6">
          <CardContent className="pt-5 sm:pt-6">
            <DraftBar siteId={siteId} type="seo" entityId={entry.pageSlug} draft={state.draft} locked={locked} access={draftAccess} />
          </CardContent>
        </Card>
      ) : null}

      <SeoForm
        key={state.draft?.updatedAt ?? "live"}
        action={updateSeoMeta.bind(null, siteId, entry.id)}
        pageSlug={entry.pageSlug}
        domain={displayDomain(site?.domain)}
        siteName={site?.name ?? ""}
        initialTitle={values.title ?? ""}
        initialDescription={values.description ?? ""}
        initialOgImage={values.ogImage ?? ""}
        hiddenFields={state.baseRevisionId ? { baseRevisionId: state.baseRevisionId } : undefined}
      />
    </div>
  );
}
