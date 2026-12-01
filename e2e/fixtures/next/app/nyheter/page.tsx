import { getPosts } from "sitecms-next";

export default async function News() {
  const posts = await getPosts();
  return (
    <main>
      <h1>Nyheter</h1>
      <ul data-testid="posts">
        {posts.map((post) => (
          <li key={post.slug} data-testid="post">
            <a href={`/nyheter/${post.slug}`} data-testid="post-title">
              {post.title}
            </a>
            <span data-testid="post-excerpt"> {post.excerpt}</span>
          </li>
        ))}
      </ul>
    </main>
  );
}
