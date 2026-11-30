<script setup lang="ts">
import { block, image, seo, text } from "sitecms-nuxt/helpers";

const { data: content } = await useSitecmsContent();
const { data: posts } = await useSitecmsPosts();

const hero = computed(() => (content.value ? image(content.value, "home", "hero.image") : null));
const intro = computed(() => (content.value ? block(content.value, "home", "intro.body") : null));
const meta = computed(() => (content.value ? seo(content.value, "home") : null));

useHead({ title: () => meta.value?.title ?? "Fixture" });
</script>

<template>
  <main v-if="content">
    <h1 v-bind="editable('home', 'hero.title')" data-testid="hero-title">{{ text(content, "home", "hero.title", "Välkommen") }}</h1>
    <img v-if="hero" v-bind="editable('home', 'hero.image')" :src="hero.src" :alt="hero.alt" data-testid="hero-image" />
    <div v-bind="editable('home', 'intro.body')" data-testid="intro" v-html="intro?.html" />

    <h2>Tjänster</h2>
    <ul data-testid="services">
      <li v-for="service in content.services" :key="service.title">{{ service.title }} — {{ service.price }}</li>
    </ul>

    <h2>Nyheter</h2>
    <ul data-testid="posts">
      <li v-for="post in posts" :key="post.slug">
        <NuxtLink :to="`/posts/${post.slug}`">{{ post.title }}</NuxtLink>
      </li>
    </ul>
  </main>
</template>
