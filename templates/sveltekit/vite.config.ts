import adapter from "@sveltejs/adapter-auto";
import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";

// adapter-auto känner av Vercel, Netlify och Cloudflare. Egen server: @sveltejs/adapter-node.
export default defineConfig({
  plugins: [sveltekit({ adapter: adapter() })],
});
