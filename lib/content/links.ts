import type { EntityType } from "@/lib/content/model";

/**
 * Länkar i panelen för en enhet. Ren — används i server- och klientkod.
 *
 * `locale` är den RIKTIGA språkkoden (t.ex. "en") för en översättning, eller
 * utelämnad/tom för standardspråket. Den lagrade nyckeln ('' = standardspråket)
 * översätts av anroparen med lib/i18n/locale-key.ts.
 */

export type EntityLinkOptions = {
  /** SEO: seo_meta.id (redigeringsvyn är per rad-id, enheten per page_slug). */
  seoId?: string | null;
  /** Poster: samlingens nyckel (redigeringsvyn ligger under samlingen). */
  collectionKey?: string | null;
  /** Översättningsspråk (riktig kod). Tomt = standardspråket. */
  locale?: string | null;
};

/** Panelens historikvy för en enhet. */
export function historyHref(siteId: string, type: EntityType, entityId: string, revisionId?: string, locale?: string | null): string {
  const params = new URLSearchParams({ typ: type, id: entityId });
  if (revisionId) params.set("version", revisionId);
  if (locale) params.set("locale", locale);
  return `/admin/sites/${siteId}/historik?${params.toString()}`;
}

function withLocale(href: string, locale: string | null | undefined): string {
  if (!locale) return href;
  return `${href}${href.includes("?") ? "&" : "?"}locale=${encodeURIComponent(locale)}`;
}

/** Var enheten redigeras i panelen (null = finns ingen egen redigeringsvy). */
export function editorHref(siteId: string, type: EntityType, entityId: string, options: EntityLinkOptions = {}): string | null {
  const base = `/admin/sites/${siteId}`;
  switch (type) {
    case "page":
      return withLocale(`${base}/pages/${entityId}`, options.locale);
    case "post":
      return withLocale(`${base}/posts/${entityId}`, options.locale);
    case "services":
      return withLocale(`${base}/services`, options.locale);
    case "seo":
      return options.seoId ? withLocale(`${base}/seo/${options.seoId}`, options.locale) : `${base}/seo`;
    case "entry":
      return options.collectionKey
        ? withLocale(`${base}/samlingar/${encodeURIComponent(options.collectionKey)}/${entityId}`, options.locale)
        : null;
    default:
      return null;
  }
}
