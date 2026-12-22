import { defineConfig } from "sitecms-sveltekit";

// Fälten som går att redigera i panelen. Synkas före varje bygge och skriver aldrig över
// det som redan är ifyllt. Lägg till egna fält här och läs dem i sidan.
export default defineConfig({
  pages: [
    {
      slug: "home",
      title: "Startsida",
      blocks: [
        { key: "hero.title", label: "Rubrik", default: "Hej, det här är min sajt" },
        { key: "hero.image", type: "image", label: "Bild" },
        { key: "intro.body", type: "richtext", label: "Ingress", default: "Skriv något om dig eller ditt projekt." },
        { key: "footer.text", label: "Sidfot", default: "Byggd med sitecms" },
      ],
    },
  ],
});
