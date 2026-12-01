import { defineConfig } from "astro/config";
import node from "@astrojs/node";
import sitecms from "sitecms-astro/integration";

// SSR med node-adaptern: sidorna hämtar innehållet vid varje anrop (eller ur minnescachen när
// SITECMS_CACHE_SECONDS är satt) och sitecms() lägger till /api/sitecms/{revalidate,events,preview}.
export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  integrations: [sitecms()],
});
