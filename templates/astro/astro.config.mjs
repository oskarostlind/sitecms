import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import sitecms from "sitecms-astro/integration";

// sitecms() lägger till rutterna för webhook, förhandsgranskning och besöksstatistik.
// Byt adapter efter ditt webbhotell, t.ex. `npx astro add vercel`.
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [sitecms()],
});
