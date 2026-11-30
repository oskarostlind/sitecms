<script setup lang="ts">
const { data: posts } = await useSitecmsPosts();
</script>

<template>
  <main>
    <h1>Nyheter</h1>
    <article v-for="post in posts" :key="post.slug">
      <h2><NuxtLink :to="`/posts/${post.slug}`">{{ post.title }}</NuxtLink></h2>
      <p>{{ post.excerpt }}</p>
    </article>
  </main>
</template>
