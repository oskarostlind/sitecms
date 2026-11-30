import type { EntityType } from "@/lib/content/model";

/** Panelens historikvy för en enhet. Ren — används i server- och klientkod. */
export function historyHref(siteId: string, type: EntityType, entityId: string, revisionId?: string): string {
  const params = new URLSearchParams({ typ: type, id: entityId });
  if (revisionId) params.set("version", revisionId);
  return `/admin/sites/${siteId}/historik?${params.toString()}`;
}

/** Var enheten redigeras i panelen (null = finns ingen egen redigeringsvy). */
export function editorHref(siteId: string, type: EntityType, entityId: string, seoId?: string | null): string | null {
  switch (type) {
    case "page":
      return `/admin/sites/${siteId}/pages/${entityId}`;
    case "post":
      return `/admin/sites/${siteId}/posts/${entityId}`;
    case "services":
      return `/admin/sites/${siteId}/services`;
    case "seo":
      return seoId ? `/admin/sites/${siteId}/seo/${seoId}` : `/admin/sites/${siteId}/seo`;
    default:
      return null;
  }
}
