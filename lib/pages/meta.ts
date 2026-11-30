import type { Metadata } from "next";
import type { ContentPage } from "./types";

export function pageMetadata(page: ContentPage): Metadata {
  const path = `/${page.slug}`;
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: path },
    authors: [{ name: "Oskar Östlind", url: "/om" }],
    openGraph: {
      type: "article",
      url: path,
      title: page.h1,
      description: page.description,
      publishedTime: page.published,
      modifiedTime: page.modified,
    },
  };
}
