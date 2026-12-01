import type { Metadata } from "next";
import { RootDocument, rootMetadata } from "../_root/document";

/**
 * Rotlayout för de engelska sidorna under /en (route group, påverkar inte
 * URL:erna): `<html lang="en">`. Samma metadata som den svenska rotlayouten;
 * app/(en)/en/layout.tsx lägger till den engelska Open Graph-locale:n som förut.
 */
export const metadata: Metadata = rootMetadata;

export default function EnglishRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootDocument lang="en">{children}</RootDocument>;
}
