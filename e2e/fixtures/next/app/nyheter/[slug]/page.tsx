import { notFound } from "next/navigation";
import { getPost } from "sitecms-next";

export default async function Post({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();
  return (
    <main>
      <h1 data-testid="post-heading">{post.title}</h1>
      <div data-testid="post-body" dangerouslySetInnerHTML={{ __html: post.bodyHtml }} />
    </main>
  );
}
