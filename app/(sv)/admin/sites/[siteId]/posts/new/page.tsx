import { requirePermission } from "@/lib/permissions/guard";
import { savePost } from "@/lib/actions/posts";
import { PostForm } from "@/components/content/PostForm";
import { PageHeader } from "@/components/ui";
import { getDraftMode } from "@/lib/content/store";
import { getT } from "@/lib/ui-lang-server";

export default async function NewPostPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await requirePermission(siteId, "posts.edit");
  const draftMode = await getDraftMode(siteId);
  const t = await getT();

  return (
    <div>
      <PageHeader
        title={t("Nytt inlägg", "New post")}
        description={
          draftMode
            ? t("Skriv inlägget och klicka på Spara. Det skapas opublicerat – du publicerar eller schemalägger det i nästa steg.", "Write the post and click Save. It is created unpublished – you publish or schedule it in the next step.")
            : t("Skriv inlägget och klicka på Spara. Det syns på sajten först när du bockar i Publicerad.", "Write the post and click Save. It won't show on the site until you tick Published.")
        }
        breadcrumbs={[{ label: t("Inlägg", "Posts"), href: `/admin/sites/${siteId}/posts` }, { label: t("Nytt inlägg", "New post") }]}
      />
      <PostForm
        siteId={siteId}
        action={savePost}
        post={null}
        drafts={draftMode ? { draftMode, baseRevisionId: null, draft: null, locked: false, livePublished: false } : undefined}
      />
    </div>
  );
}
