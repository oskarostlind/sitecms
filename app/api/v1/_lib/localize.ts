import { markdownToHtml } from "@/lib/markdown";
import { mergeBlock, mergePost, mergeSeo, mergeService } from "@/lib/i18n/merge";
import { servicesEntityId, type TranslationData } from "@/lib/i18n/shapes";
import { getTranslations } from "@/lib/i18n/store";
import { isTranslated, hasSourceValue } from "@/lib/i18n/merge";
import { TRANSLATABLE_ENTRY_FIELD_TYPES } from "@/lib/i18n/fields";
import type { ApiEntry } from "@/lib/collections/serialize";
import type { CollectionField } from "@/lib/collections/types";
import { visibleFields } from "@/lib/collections/validate";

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
  /**
   * Förhandsgranskning (integrationen C): utkasten på språket ersätter
   * respektive enhets publicerade översättning — samma regel som för
   * standardspråket (utkast ovanpå live).
   */
  drafts?: {
    page: Map<string, TranslationData["page"]>;
    services: Map<string, TranslationData["services"]>;
    seo: Map<string, TranslationData["seo"]>;
  } | null,
): Promise<ContentBody> {
  const servicesId = servicesEntityId(siteId);
  const [pageTr, servicesTr, seoTr] = await Promise.all([
    getTranslations(siteId, "page", ids.pageIds, locale),
    getTranslations(siteId, "services", [servicesId], locale),
    getTranslations(siteId, "seo", body.seo.map((entry) => entry.pageSlug), locale),
  ]);
  if (drafts) {
    for (const [id, data] of drafts.page) pageTr.set(id, data);
    for (const [id, data] of drafts.services) servicesTr.set(id, data);
    for (const [id, data] of drafts.seo) seoTr.set(id, data);
  }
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

/**
 * Poster i en samling på valt språk (`?locale` på collections-routerna).
 * Översättbart: text- och richtext-fält (lib/i18n/fields.ts). Fältvis
 * fallback: saknas översättningen används standardspråkets värde och fältet
 * listas i `fallbackFields`. Richtext får `html` omräknad, `title` följer
 * titelfältet. Select, bild, nummer, datum, ja/nej, länk och slug delas.
 */
export async function localizeEntries(
  siteId: string,
  locale: string,
  collection: { titleField: string; fields: CollectionField[] },
  items: ApiEntry[],
): Promise<Array<ApiEntry & { fallback: boolean; fallbackFields: string[] }>> {
  const translations = await getTranslations(siteId, "entry", items.map((item) => item.id), locale);
  const translatable = visibleFields(collection.fields).filter((field) =>
    (TRANSLATABLE_ENTRY_FIELD_TYPES as readonly string[]).includes(field.type),
  );
  return items.map((item) => {
    const translation = translations.get(item.id)?.data ?? {};
    const data = { ...item.data };
    const fallbackFields: string[] = [];
    let title = item.title;
    for (const field of translatable) {
      const translated = translation[field.key];
      const current = data[field.key];
      const sourceValue = field.type === "richtext" ? (current as { value?: string } | null)?.value ?? null : current;
      if (isTranslated(translated)) {
        data[field.key] = field.type === "richtext" ? { value: translated, html: markdownToHtml(translated) } : translated;
        if (field.key === collection.titleField) title = translated;
      } else if (hasSourceValue(sourceValue)) {
        fallbackFields.push(field.key);
      }
    }
    return { ...item, title, data, fallback: fallbackFields.length > 0, fallbackFields };
  });
}
