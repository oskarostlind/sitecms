import { tx } from "@/lib/ui-lang";

/** Kodexemplet i panelens tomläge för samlingar. */
export const COLLECTION_CONFIG_EXAMPLE = tx(
  `import { defineConfig } from "sitecms-next";

export default defineConfig({
  version: 2,
  pages: [
    // dina sidor som förut …
  ],
  collections: [
    {
      key: "medarbetare",
      label: "Medarbetare",
      singular: "Medarbetare",
      titleField: "namn",
      sortable: true,
      fields: [
        { key: "namn", type: "text", label: "Namn", required: true },
        { key: "roll", type: "text", label: "Roll" },
        { key: "bild", type: "image", label: "Porträtt" },
        { key: "bio", type: "richtext", label: "Om mig" },
        { key: "aktiv", type: "boolean", label: "Visa på sajten" },
      ],
    },
  ],
});`,
  `import { defineConfig } from "sitecms-next";

export default defineConfig({
  version: 2,
  pages: [
    // your pages as before …
  ],
  collections: [
    {
      key: "team",
      label: "Team members",
      singular: "Team member",
      titleField: "name",
      sortable: true,
      fields: [
        { key: "name", type: "text", label: "Name", required: true },
        { key: "role", type: "text", label: "Role" },
        { key: "photo", type: "image", label: "Portrait" },
        { key: "bio", type: "richtext", label: "About me" },
        { key: "active", type: "boolean", label: "Show on the site" },
      ],
    },
  ],
});`,
);
