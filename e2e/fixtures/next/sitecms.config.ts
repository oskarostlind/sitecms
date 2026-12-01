import { defineConfig } from "sitecms-next";

// Måste stämma med det e2e/seed.ts lägger in — sync uppdaterar bara etiketter och ordning.
export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik", default: "Välkommen" },
        { key: "hero.subtitle", label: "Underrubrik" },
        { key: "hero.image", type: "image", label: "Hero-bild" },
        { key: "intro.body", type: "richtext", label: "Ingress" },
      ],
    },
    {
      slug: "om-oss",
      title: "Om oss",
      blocks: [
        { key: "om.title", label: "Rubrik" },
        { key: "om.body", type: "richtext", label: "Text" },
      ],
    },
  ],
});
