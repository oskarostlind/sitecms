<script lang="ts">
  let { data } = $props();
</script>

<svelte:head>
  <title>{data.post.title}</title>
</svelte:head>

<article>
  <h1>{data.post.title}</h1>
  <div id="inlagg">{@html data.post.bodyHtml}</div>
  <a href="/">Tillbaka</a>
</article>
