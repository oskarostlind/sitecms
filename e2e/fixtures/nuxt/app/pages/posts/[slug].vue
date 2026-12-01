<script setup lang="ts">
const route = useRoute();
const { data: post } = await useSitecmsPost(() => String(route.params.slug));
if (!post.value) throw createError({ statusCode: 404, message: "Inlägget finns inte", fatal: true });
</script>

<template>
  <article v-if="post">
    <h1 data-testid="post-title">{{ post.title }}</h1>
    <div data-testid="post-body" v-html="post.bodyHtml" />
  </article>
</template>
