// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import adapter from "@sveltejs/adapter-node";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [sveltekit({ adapter: adapter() })],
  // Paketet länkas in från arbetskatalogen (file:) och har sitt eget node_modules:
  // en enda Svelte-instans i bundeln.
  resolve: { dedupe: ["svelte", "@sveltejs/kit"] },
});
