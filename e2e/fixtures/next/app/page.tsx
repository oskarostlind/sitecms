import type { Metadata } from "next";
import { block, editable, getContent, image, seo, text } from "sitecms-next";

export async function generateMetadata(): Promise<Metadata> {
  const meta = seo(await getContent(), "home");
  return { title: meta?.title || "E2E-kundsajt", description: meta?.description || undefined };
}

export default async function Home() {
  const content = await getContent();
  const hero = image(content, "home", "hero.image");
  return (
    <main>
      <h1 data-testid="hero-title" {...editable("home", "hero.title")}>
        {text(content, "home", "hero.title")}
      </h1>
      <p data-testid="hero-subtitle" {...editable("home", "hero.subtitle")}>
        {text(content, "home", "hero.subtitle")}
      </p>
      {hero ? <img data-testid="hero-image" src={hero.src} alt={hero.alt} width={160} height={90} {...editable("home", "hero.image")} /> : null}
      <div data-testid="intro" {...editable("home", "intro.body")} dangerouslySetInnerHTML={{ __html: block(content, "home", "intro.body").html }} />
    </main>
  );
}
