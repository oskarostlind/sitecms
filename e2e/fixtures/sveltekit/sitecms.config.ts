// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { defineConfig } from "sitecms-sveltekit";

export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik", default: "Välkommen" },
        { key: "hero.image", type: "image", label: "Bild" },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
    { slug: "statisk", title: "Statisk sida", blocks: [{ key: "text", label: "Text" }] },
  ],
});
