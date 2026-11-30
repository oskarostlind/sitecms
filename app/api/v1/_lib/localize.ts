import { markdownToHtml } from "@/lib/markdown";
import { mergeBlock, mergePost, mergeSeo, mergeService } from "@/lib/i18n/merge";
import { servicesEntityId } from "@/lib/i18n/shapes";
import { getTranslations } from "@/lib/i18n/store";

/**
 * Slår ihop API-svaren med översättningar för ett icke-standardspråk
 * (docs/RELEASE-1.0.md Fas 3). Används bara när `?locale=` anger ett annat
 * språk än standardspråket — utan parameter rörs svaret aldrig.
 *
 * Fältvis fallback (lib/i18n/merge.ts): saknas en översättning används
 * standardspråkets värde och enheten märks:
 *   block              `fallback: boolean` (blockets enda översättbara fält)
 *   tjänst, SEO, inlägg `fallback: boolean` + `fallbackFields: string[]`
 * Richtext-blockens `html` och inläggets `bodyHtml` räknas om från det
 * sammanslagna markdown-värdet.
 */

type ApiBlock = {
  key: string;
  type: string;
  value: string | null;
  alt: string | null;
  html: string | null;
  label: string | null;
  help: string | null;
};

type ApiPage = { slug: string; title: string; description: string | null; blocks: ApiBlock[] };
type ApiService = { title: string; description: string | null; price: string | null };
type ApiSeo = { pageSlug: string; title: string | null; description: string | null; ogImage: string | null };

export type ContentBody = {
  site: unknown;
  pages: ApiPage[];
  services: ApiService[];
  seo: ApiSeo[];
  preview?: boolean;
};

/**
 * `pageIds[i]` och `serviceIds[i]` hör till `body.pages[i]` respektive
 * `body.services[i]` (samma ordning som content.ts bygger svaret i).
 */
export async function localizeContentBody(
  siteId: string,
  locale: string,
  body: ContentBody,
  ids: { pageIds: string[]; serviceIds: string[] },
): Promise<ContentBody> {
  const servicesId = servicesEntityId(siteId);
  const [pageTr, servicesTr, seoTr] = await Promise.all([
    getTranslations(siteId, "page", ids.pageIds, locale),
    getTranslations(siteId, "services", [servicesId], locale),
    getTranslations(siteId, "seo", body.seo.map((entry) => entry.pageSlug), locale),
  ]);
  const servicesTranslation = servicesTr.get(servicesId);

  return {
    ...body,
    pages: body.pages.map((page, index) => {
      const translation = pageTr.get(ids.pageIds[index]);
      return {
        ...page,
        blocks: page.blocks.map((block) => {
          const merged = mergeBlock(block, translation);
          return block.type === "richtext" ? { ...merged, html: markdownToHtml(merged.value) } : merged;
        }),
      };
    }),
    services: body.services.map((service, index) => {
      const merged = mergeService({ id: ids.serviceIds[index], ...service }, servicesTranslation);
      // id användes bara för matchningen — svaret har aldrig haft det.
      const { id: _id, ...values } = merged.values;
      void _id;
      return { ...values, fallback: merged.fallbackFields.length > 0, fallbackFields: merged.fallbackFields };
    }),
    seo: body.seo.map((entry) => {
      const merged = mergeSeo(entry, seoTr.get(entry.pageSlug));
      return { ...merged.values, fallback: merged.fallbackFields.length > 0, fallbackFields: merged.fallbackFields };
    }),
  };
}

type ApiPostBase = { title: string; excerpt: string | null; coverImageAlt: string | null; body?: string | null };

/** Inlägg (lista eller ett) på valt språk. `ids[i]` hör till `items[i]`. */
export async function localizePosts<P extends ApiPostBase>(
  siteId: string,
  locale: string,
  items: P[],
  ids: string[],
): Promise<Array<P & { fallback: boolean; fallbackFields: string[] }>> {
  const translations = await getTranslations(siteId, "post", ids, locale);
  return items.map((item, index) => {
    const merged = mergePost(item, translations.get(ids[index]));
    const values: P = "bodyHtml" in merged.values ? { ...merged.values, bodyHtml: markdownToHtml(merged.values.body ?? null) } : merged.values;
    return { ...values, fallback: merged.fallbackFields.length > 0, fallbackFields: merged.fallbackFields };
  });
}
