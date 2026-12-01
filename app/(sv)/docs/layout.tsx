import { hreflangAlternates } from "@/lib/seo";
import type { Metadata } from "next";
import { GuideShell } from "@/components/guides/GuideShell";

export const metadata: Metadata = {
  title: "Dokumentation: koppla en sajt till sitecms",
  description:
    "Koppla Next.js, Astro, Nuxt, SvelteKit eller ren JavaScript till sitecms med ett kommando: klient, schema-sync, samlingar, ?locale=, utkast, webhook och API.",
  alternates: { canonical: "/docs", languages: hreflangAlternates("/docs", "/en/docs") },
};

/** Samma mörka ram (header + footer) som guiderna — docs/BRAND.md. */
export default function DocsLayout({ children }: { children: React.ReactNode }) {
  return <GuideShell active="docs">{children}</GuideShell>;
}
