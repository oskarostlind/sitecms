import type { Metadata } from "next";
import Link from "next/link";
import { ContentPageView } from "@/components/public/ContentPageView";
import { FEATURE_PAGES, FEATURES_INDEX } from "@/lib/pages";
import { pageMetadata } from "@/lib/pages/meta";
import { absoluteUrl } from "@/lib/seo";

export const dynamic = "force-static";

export const metadata: Metadata = pageMetadata(FEATURES_INDEX);

/** /funktioner: indexsidan (text i lib/pages/content/funktioner-index.ts) + ett kort per funktionssida. */
export default function FunktionerIndex() {
  return (
    <ContentPageView
      page={FEATURES_INDEX}
      trail={[{ label: "sitecms", href: "/" }, { label: "Funktioner" }]}
      extraNodes={[
        {
          "@type": "ItemList",
          itemListElement: FEATURE_PAGES.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(`/${p.slug}`), name: p.h1 })),
        },
      ]}
      before={
        <ul className="grid gap-4 sm:grid-cols-2">
          {FEATURE_PAGES.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/${p.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_1px_2px_rgba(4,6,15,0.04)] transition-[border-color,box-shadow] duration-200 hover:border-brand-500/50 hover:shadow-[0_12px_32px_-16px_rgba(4,6,15,0.25)]"
              >
                <span className="font-semibold leading-snug text-neutral-900 group-hover:text-brand-700">{p.title}</span>
                <span className="mt-2 flex-1 text-sm leading-relaxed text-neutral-600">{p.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      }
    />
  );
}
