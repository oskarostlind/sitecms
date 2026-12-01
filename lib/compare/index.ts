import type { CompareEntry } from "./types";
import wordpress from "./content/wordpress";
import sanity from "./content/sanity";
import strapi from "./content/strapi";
import payload from "./content/payload";
import contentful from "./content/contentful";
import storyblok from "./content/storyblok";
import byggaEget from "./content/bygga-eget";
import wix from "./content/wix";
import squarespace from "./content/squarespace";
import webflow from "./content/webflow";
import framer from "./content/framer";
import prismic from "./content/prismic";
import datocms from "./content/datocms";
import directus from "./content/directus";
import tinacms from "./content/tinacms";
import decap from "./content/decap-cms";

/** Ordningen styr /jamfor. */
export const COMPARISONS: CompareEntry[] = [
  wordpress,
  sanity,
  strapi,
  payload,
  contentful,
  storyblok,
  prismic,
  datocms,
  directus,
  tinacms,
  decap,
  wix,
  squarespace,
  webflow,
  framer,
  byggaEget,
];

const bySlug = new Map(COMPARISONS.map((c) => [c.slug, c]));

export function getComparison(slug: string): CompareEntry | undefined {
  return bySlug.get(slug);
}

export function latestComparisonDate(): string {
  return COMPARISONS.map((c) => c.modified).sort().at(-1) ?? "2026-11-30";
}
