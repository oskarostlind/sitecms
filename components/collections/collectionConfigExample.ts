/** Kodexemplet i panelens tomläge för samlingar (och i docs). */
export const COLLECTION_CONFIG_EXAMPLE = `import { defineConfig } from "sitecms-next";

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
});`;
