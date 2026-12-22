<script lang="ts">
  import { block, editable, image, seo, text } from "sitecms-sveltekit";

  let { data } = $props();
  const content = $derived(data.content);
  const meta = $derived(seo(content, "home"));
  const title = $derived(text(content, "home", "hero.title", "Min sajt"));
  const hero = $derived(image(content, "home", "hero.image"));
</script>

<svelte:head>
  <title>{meta?.title || title}</title>
  {#if meta?.description}<meta name="description" content={meta.description} />{/if}
</svelte:head>

<main>
  <h1 {...editable("home", "hero.title")}>{title}</h1>
  {#if hero}
    <img src={hero.src} alt={hero.alt} {...editable("home", "hero.image")} />
  {/if}
  <div {...editable("home", "intro.body")}>{@html block(content, "home", "intro.body").html}</div>

  {#if data.posts.length > 0}
    <section>
      <h2>Inlägg</h2>
      <ul class="lista">
        {#each data.posts as post (post.slug)}
          <li>
            <a href="/inlagg/{post.slug}">{post.title}</a>
            {#if post.excerpt}<p>{post.excerpt}</p>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/if}
</main>
<footer {...editable("home", "footer.text")}>{text(content, "home", "footer.text")}</footer>
