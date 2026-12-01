import type { Metadata } from "next";
import { RootDocument, rootMetadata } from "../_root/document";

/** Rotlayout för allt på svenska (route group, påverkar inte URL:erna). */
export const metadata: Metadata = rootMetadata;

export default function SwedishRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <RootDocument lang="sv">{children}</RootDocument>;
}
