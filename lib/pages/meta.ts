import type { Metadata } from "next";
import { hreflangAlternates } from "../seo";
import type { ContentPage } from "./types";

export function pageMetadata(page: ContentPage): Metadata {
  const path = `/${page.slug}`;
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: path, ...(page.pair ? { languages: hreflangAlternates(page.pair.sv, page.pair.en) } : {}) },
    authors: [{ name: "Oskar Östlind", url: "/om" }],
    openGraph: {
      type: "article",
      locale: page.lang === "en" ? "en_US" : undefined,
      url: path,
      title: page.h1,
      description: page.description,
      publishedTime: page.published,
      modifiedTime: page.modified,
    },
  };
}
