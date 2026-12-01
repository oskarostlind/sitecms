import { NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db, blocks, pages, seoMeta, services } from "@/lib/db";
import { CONTENT_CACHE_HEADERS, type ApiSite } from "@/app/api/v1/_lib/auth";
import { markdownToHtml } from "@/lib/markdown";
import { applyPreviewOverrides, findValidPreviewSession, readPreviewHeader } from "@/lib/preview";
import { previewInvalidResponse } from "@/app/api/v1/_lib/preview";
import { previewDrafts, previewTranslationDrafts, publishDueLazily } from "@/lib/content/store";
import { mergePageDraft, serializePage } from "@/lib/content/model";
import { localeFields, resolveApiLocale } from "@/app/api/v1/_lib/locale";
import { localizeContentBody } from "@/app/api/v1/_lib/localize";
import { previewDraftAccess } from "@/lib/permissions/content-guard";

/**
 * Shared body of GET /api/v1/sites/[slug]/content and GET /api/v1/site/content.
 *
 * Everything a customer site needs to build/render itself in one call: site
 * info, every page with its ordered blocks, visible services (ordered), and
 * all SEO metadata.
 *
 * Blocks carry two extra fields alongside the existing `value`, both additive
 * so existing consumers keep working unchanged:
 *   alt   image blocks: the customer's description of the picture
 *   html  richtext blocks: `value` rendered from markdown, ready to drop into
 *         the page (formatting written in the editor shows up as formatting
 *         instead of literal ** characters)
 *   label, help  editor label/help text (usually from schema sync), or null
 * Pages likewise carry `description` (or null).
 *
 * Live preview (docs/LIVE-PREVIEW.md §3.1): when the request carries
 * `x-sitecms-preview: <token>` for a valid session on this site, the
 * session's unsaved values replace `value` (and `alt` when the override has
 * one), `html` is recomputed from the merged markdown, and the body gets
 * `"preview": true`. Invalid/expired token → 401 `preview_invalid`. Without
 * the header the response is exactly as before.
 *
 * Utkast (docs/RELEASE-1.0.md fas 1): förfallna schemalagda utkast publiceras
 * först (lat publicering — en indexerad EXISTS-fråga när inget är schemalagt,
 * parallellt med preview-uppslaget). I preview-läge läggs sajtens utkast
 * (sidor, tjänster, SEO) över live och de osparade ändringarna över det.
 *
 * Flera språk (docs/RELEASE-1.0.md Fas 3): `?locale=xx` ger innehållet på
 * språket xx med fältvis fallback till standardspråket (`fallback` per block,
 * `fallback`/`fallbackFields` per tjänst och SEO-rad) plus `locale`,
 * `locales` och `defaultLocale` sist i svaret. Standardspråket = samma svar
 * som utan parameter + de tre fälten. Okänt språk → 400. Utan parameter (eller
 * tom) är svaret exakt som före Fas 3. I förhandsgranskning läggs
 * översättningen ovanpå (preview-värdena gäller standardspråket) — och
 * språkets utkast ovanpå översättningen (lib/content/store.ts
 * previewTranslationDrafts), så att panelens förhandsgranskning på valt
 * språk visar det som ännu inte är publicerat.
 */
export async function contentResponse(site: ApiSite, request?: Request): Promise<Response> {
  const previewToken = request ? readPreviewHeader(request) : null;
  const [previewSession] = await Promise.all([
    previewToken ? findValidPreviewSession(site.id, previewToken) : Promise.resolve(null),
    publishDueLazily(site.id),
  ]);
  if (previewToken && !previewSession) {
    return previewInvalidResponse();
  }
  // Bara utkast för enheter sessionens användare får redigera (granskningen, fynd 6).
  const allowDraft = previewSession ? await previewDraftAccess(site.id, previewSession.userId) : null;
  const drafts = previewSession ? await previewDrafts(site.id, allowDraft) : null;

  // Fas 3: ?locale= (null = ingen parameter → svaret byggs exakt som tidigare).
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  const apiLocale = localeResult.locale;

  const [sitePages, siteServices, siteSeo] = await Promise.all([
    db.select().from(pages).where(eq(pages.siteId, site.id)).orderBy(asc(pages.sortOrder)),
    db
      .select()
      .from(services)
      .where(and(eq(services.siteId, site.id), eq(services.visible, true)))
      .orderBy(asc(services.sortOrder)),
    db.select().from(seoMeta).where(eq(seoMeta.siteId, site.id)),
  ]);

  const pageIds = sitePages.map((page) => page.id);
  const savedBlocks = pageIds.length
    ? await db
        .select()
        .from(blocks)
        .where(inArray(blocks.pageId, pageIds))
        .orderBy(asc(blocks.sortOrder))
    : [];
  const withDrafts = drafts ? applyPageDrafts(savedBlocks, drafts.pages) : savedBlocks;
  const allBlocks = previewSession ? applyPreviewOverrides(withDrafts, previewSession.overrides) : withDrafts;
  // Id:n i samma ordning som `services` i svaret (Fas 3:s översättningar slås upp per tjänst-id).
  const shownServiceRows = drafts?.services ? drafts.services.items.filter((item) => item.visible) : siteServices;
  const shownServices = shownServiceRows.map((item) => ({
    title: item.title,
    description: item.description,
    price: item.price,
  }));
  const shownSeo = drafts
    ? siteSeo.map((entry) => ({ ...entry, ...(drafts.seo.get(entry.pageSlug) ?? {}) }))
    : siteSeo;

  const blocksByPageId = new Map<string, typeof allBlocks>();
  for (const block of allBlocks) {
    const existing = blocksByPageId.get(block.pageId);
    if (existing) {
      existing.push(block);
    } else {
      blocksByPageId.set(block.pageId, [block]);
    }
  }

  const body = {
    site: { name: site.name, domain: site.domain },
    pages: sitePages.map((page) => ({
      slug: page.slug,
      title: page.title,
      description: page.description,
      blocks: (blocksByPageId.get(page.id) ?? []).map((block) => ({
        key: block.key,
        type: block.type,
        value: block.value,
        alt: block.type === "image" ? block.alt : null,
        html: block.type === "richtext" ? markdownToHtml(block.value) : null,
        label: block.label,
        help: block.help,
      })),
    })),
    services: shownServices,
    seo: shownSeo.map((entry) => ({
      pageSlug: entry.pageSlug,
      title: entry.title,
      description: entry.description,
      ogImage: entry.ogImage,
    })),
    ...(previewSession ? { preview: true } : {}),
  };

  // Fas 3: ?locale= — översättningar ovanpå, de tre språkfälten sist.
  if (apiLocale) {
    const localized = apiLocale.isDefault
      ? body
      : await localizeContentBody(
          site.id,
          apiLocale.locale,
          body,
          {
            pageIds: sitePages.map((page) => page.id),
            serviceIds: shownServiceRows.map((service) => service.id),
          },
          // Förhandsgranskning på valt språk: språkets utkast ovanpå översättningarna.
          previewSession ? await previewTranslationDrafts(site.id, apiLocale.locale, allowDraft) : null,
        );
    return NextResponse.json({ ...localized, ...localeFields(apiLocale) }, { headers: CONTENT_CACHE_HEADERS });
  }

  return NextResponse.json(body, { headers: CONTENT_CACHE_HEADERS });
}

/** Lägger sidutkasten (pageId → data) över de sparade blocken, per blocknyckel. */
function applyPageDrafts<T extends { pageId: string; key: string; value: string | null; alt: string | null }>(
  rows: T[],
  pageDrafts: Map<string, import("@/lib/content/model").PageData>,
): T[] {
  if (pageDrafts.size === 0) return rows;
  const merged = new Map<string, ReturnType<typeof mergePageDraft>>();
  for (const [pageId, draft] of pageDrafts) {
    merged.set(pageId, mergePageDraft(serializePage(rows.filter((row) => row.pageId === pageId)), draft));
  }
  return rows.map((row) => {
    const block = merged.get(row.pageId)?.blocks[row.key];
    return block ? { ...row, value: block.value, alt: block.alt } : row;
  });
}
