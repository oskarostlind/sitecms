import { requirePermission } from "@/lib/permissions/guard";
import { savePost } from "@/lib/actions/posts";
import { PostForm } from "@/components/content/PostForm";
import { PageHeader } from "@/components/ui";
import { getDraftMode } from "@/lib/content/store";

export default async function NewPostPage({
  params,
}: {
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  await requirePermission(siteId, "posts.edit");
  const draftMode = await getDraftMode(siteId);

  return (
    <div>
      <PageHeader
        title="Nytt inlägg"
        description={
          draftMode
            ? "Skriv inlägget och klicka på Spara. Det skapas opublicerat – du publicerar eller schemalägger det i nästa steg."
            : "Skriv inlägget och klicka på Spara. Det syns på sajten först när du bockar i Publicerad."
        }
        breadcrumbs={[{ label: "Inlägg", href: `/admin/sites/${siteId}/posts` }, { label: "Nytt inlägg" }]}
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
