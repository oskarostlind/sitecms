import type { Metadata } from "next";
import Link from "next/link";
import { block, editable, getContent, getPosts, image, seo, text } from "sitecms-next";

export async function generateMetadata(): Promise<Metadata> {
  const content = await getContent();
  const meta = seo(content, "home");
  return {
    title: meta?.title || text(content, "home", "hero.title", "Min sajt"),
    description: meta?.description || undefined,
  };
}

export default async function Home() {
  const [content, posts] = await Promise.all([getContent(), getPosts()]);
  const hero = image(content, "home", "hero.image");

  return (
    <>
      <main>
        <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Min sajt")}</h1>
        {hero ? <img src={hero.src} alt={hero.alt} {...editable("home", "hero.image")} /> : null}
        <div
          {...editable("home", "intro.body")}
          dangerouslySetInnerHTML={{ __html: block(content, "home", "intro.body").html }}
        />

        {posts.length > 0 ? (
          <section>
            <h2>Inlägg</h2>
            <ul className="lista">
              {posts.map((post) => (
                <li key={post.slug}>
                  <Link href={`/inlagg/${post.slug}`}>{post.title}</Link>
                  {post.excerpt ? <p>{post.excerpt}</p> : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>
      <footer {...editable("home", "footer.text")}>{text(content, "home", "footer.text")}</footer>
    </>
  );
}
