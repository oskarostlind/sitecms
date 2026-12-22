import { Suspense } from "react";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { EyeOff, History, Trash2 } from "lucide-react";
import { db, posts } from "@/lib/db";
import { requirePermission } from "@/lib/permissions/guard";
import { draftAccessFor } from "@/lib/permissions/content-guard";
import { savePost, deletePost, unpublishPost } from "@/lib/actions/posts";
import { PostForm } from "@/components/content/PostForm";
import { ConfirmButton } from "@/components/content/ConfirmButton";
import { FlashToast } from "@/components/admin/FlashToast";
import { Alert, ButtonLink, PageHeader, buttonClassName } from "@/components/ui";
import { getEditorState, publishDueLazily } from "@/lib/content/store";
import { historyHref } from "@/lib/content/links";
import { isSiteLocked } from "@/lib/billing/guard";
import { resolveEditorLocale } from "@/lib/i18n/editor";
import { LocaleSwitcher, withLocaleParam } from "@/components/admin/LocaleSwitcher";
import { TranslationPanel } from "@/components/admin/TranslationPanel";
import { getT } from "@/lib/ui-lang-server";

export default async function EditPostPage({
  params,
  searchParams,
}: {
  params: Promise<{ siteId: string; postId: string }>;
  searchParams: Promise<{ error?: string; locale?: string }>;
}) {
  const { siteId, postId } = await params;
  // Fas 4: posts.edit — samma på alla språk.
  const permission = await requirePermission(siteId, "posts.edit");
  const { error, locale: requestedLocale } = await searchParams;
  const t = await getT();
  const flashMessages = {
    draftsaved: {
      title: t("Utkast sparat", "Draft saved"),
      description: t("Ändringen syns inte på sajten förrän du klickar på Publicera.", "The change won't show on the site until you click Publish."),
    },
    draftcreated: {
      title: t("Inlägget är skapat", "Post created"),
      description: t("Det är inte publicerat ännu. Publicera eller schemalägg det här.", "It isn't published yet. Publish or schedule it here."),
    },
    unpublished: {
      title: t("Inlägget är avpublicerat", "Post unpublished"),
      description: t("Det syns inte längre på sajten.", "It no longer shows on the site."),
    },
  };

  // Förfallna schemalagda utkast publiceras innan sidan visas (fas 1).
  await publishDueLazily(siteId);

  const [post] = await db
    .select()
    .from(posts)
    .where(and(eq(posts.id, postId), eq(posts.siteId, siteId)))
    .limit(1);

  if (!post) {
    notFound();
  }

  const editorLocale = await resolveEditorLocale(siteId, requestedLocale);
  const basePath = `/admin/sites/${siteId}/posts/${post.id}`;
  const switcher = editorLocale.multiple ? (
    <LocaleSwitcher settings={editorLocale.settings} current={editorLocale.code} hrefFor={(code) => withLocaleParam(basePath, code)} />
  ) : null;
  if (editorLocale.translation) {
    return (
      <div>
        <PageHeader
          title={post.title || t("(Utan titel)", "(Untitled)")}
          breadcrumbs={[{ label: t("Inlägg", "Posts"), href: `/admin/sites/${siteId}/posts` }, { label: post.title || t("(Utan titel)", "(Untitled)") }]}
        />
        {switcher}
        <TranslationPanel
          siteId={siteId}
          entityType="post"
          entityId={post.id}
          locale={editorLocale}
          returnTo={withLocaleParam(basePath, editorLocale.code)}
          error={error}
          permission={permission}
        />
      </div>
    );
  }

  const { state, draftData } = await getEditorState({ siteId, type: "post", entityId: post.id });
  const locked = state.draftMode || state.draft ? await isSiteLocked(siteId) : false;
  // Formuläret utgår från utkastet när det finns; det publicerade ligger kvar på sajten.
  const formPost = draftData
    ? { ...post, ...draftData, published: post.published, publishedAt: post.publishedAt }
    : post;
  const history = historyHref(siteId, "post", post.id);
  const draftAccess = await draftAccessFor(siteId, permission, { type: "post", entityId: post.id }, state.draftMode);

  return (
    <div>
      <Suspense fallback={null}>
        <FlashToast messages={flashMessages} />
      </Suspense>
      <PageHeader
        title={formPost.title || t("(Utan titel)", "(Untitled)")}
        description={
          state.draftMode
            ? t("Spara skriver ett utkast. Publicera eller schemalägg när du är klar – först då syns ändringen på sajten.", "Save writes a draft. Publish or schedule when you're done – only then does the change show on the site.")
            : t("Ändringar syns på sajten så snart du sparar. Tar du bort inlägget kan du lägga tillbaka det från aktivitetsloggen.", "Changes show on the site as soon as you save. If you delete the post, you can restore it from the activity log.")
        }
        breadcrumbs={[
          { label: t("Inlägg", "Posts"), href: `/admin/sites/${siteId}/posts` },
          { label: formPost.title || t("(Utan titel)", "(Untitled)") },
        ]}
        actions={
          <>
            <ButtonLink href={history} variant="ghost" icon={<History />} data-testid="history-link">
              {t("Historik", "History")}
            </ButtonLink>
            {state.draftMode && post.published && draftAccess.canPublish ? (
              // Avpublicera i utkastläge (kryssrutan Publicerad finns inte där).
              <form action={unpublishPost.bind(null, siteId, post.id)}>
                <ConfirmButton
                  variant="secondary"
                  data-testid="post-unpublish"
                  confirmText={t("Avpublicera inlägget? Det försvinner från sajten direkt. Du kan publicera det igen.", "Unpublish the post? It is removed from the site immediately. You can publish it again.")}
                >
                  <EyeOff aria-hidden className="size-4" />
                  {t("Avpublicera", "Unpublish")}
                </ConfirmButton>
              </form>
            ) : null}
            {/* Eget formulär, utanför inläggsformuläret (det ska bara ha en submit-knapp). */}
            <form action={deletePost.bind(null, siteId, post.id)}>
              <ConfirmButton
                confirmText={t("Ta bort inlägget? Du kan lägga tillbaka det från aktivitetsloggen efteråt.", "Delete the post? You can restore it from the activity log afterwards.")}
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
      {error === "save" ? (
        <div className="mb-6">
          <Alert tone="danger">{t("Kunde inte spara utkastet. Ladda om sidan och försök igen.", "Couldn't save the draft. Reload the page and try again.")}</Alert>
        </div>
      ) : null}
      <PostForm
        key={state.draft?.updatedAt ?? "live"}
        siteId={siteId}
        action={savePost}
        post={formPost}
        drafts={{
          draftMode: state.draftMode,
          baseRevisionId: state.baseRevisionId,
          draft: state.draft,
          locked,
          historyHref: history,
          livePublished: post.published,
          access: draftAccess,
        }}
      />
    </div>
  );
}
