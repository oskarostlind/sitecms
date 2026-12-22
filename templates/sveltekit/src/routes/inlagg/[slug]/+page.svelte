<script lang="ts">
  let { data } = $props();
</script>

<svelte:head>
  <title>{data.post.title}</title>
  {#if data.post.excerpt}<meta name="description" content={data.post.excerpt} />{/if}
</svelte:head>

<main>
  <h1>{data.post.title}</h1>
  <div>{@html data.post.bodyHtml}</div>
  <a href="/">Till startsidan</a>
</main>
