<script lang="ts">
  import { block, editable, image, seo, text } from "sitecms-sveltekit";

  let { data } = $props();
  const content = $derived(data.content);
  const hero = $derived(image(content, "home", "hero.image"));
  const title = $derived(seo(content, "home")?.title ?? text(content, "home", "hero.title"));
</script>

<svelte:head>
  <title>{title}</title>
</svelte:head>

<main>
  <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title", "Välkommen")}</h1>
  {#if hero}
    <img {...editable("home", "hero.image")} src={hero.src} alt={hero.alt} />
  {/if}
  <div id="intro" {...editable("home", "intro.body")}>{@html block(content, "home", "intro.body").html}</div>

  <h2>Tjänster</h2>
  <ul id="tjanster">
    {#each content.services as service}
      <li>{service.title} <small>{service.price ?? ""}</small></li>
    {/each}
  </ul>

  <h2>Nyheter</h2>
  <ul id="nyheter">
    {#each data.posts as post}
      <li><a href="/nyheter/{post.slug}">{post.title}</a></li>
    {/each}
  </ul>
</main>
