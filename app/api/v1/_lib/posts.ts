import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, posts } from "@/lib/db";
import { CONTENT_CACHE_HEADERS, type ApiSite } from "@/app/api/v1/_lib/auth";
import { markdownToHtml } from "@/lib/markdown";
import { publishDueLazily } from "@/lib/content/store";
import { localeFields, resolveApiLocale, type ApiLocale } from "@/app/api/v1/_lib/locale";
import { localizePosts } from "@/app/api/v1/_lib/localize";

/**
 * Shared body of GET /api/v1/sites/[slug]/posts and GET /api/v1/site/posts.
 *
 * Published posts only, without the (potentially large) markdown body -
 * meant for listing pages. Fetch the single-post endpoint for the body.
 *
 * Fas 3: `?locale=xx` (se content.ts) — titel/utdrag/omslagsbildens alt på
 * språket xx med `fallback`/`fallbackFields` per inlägg, plus `locale`,
 * `locales`, `defaultLocale`. Utan parameter exakt som tidigare.
 */
export async function postsResponse(site: ApiSite, request?: Request): Promise<Response> {
  // Förfallna schemalagda utkast publiceras först (docs/RELEASE-1.0.md fas 1).
  await publishDueLazily(site.id);
  // Fas 3: ?locale= (null = ingen parameter → oförändrat svar nedan).
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  if (localeResult.locale) return localizedPostsResponse(site, localeResult.locale);

  const rows = await db
    .select({
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      coverImage: posts.coverImage,
      coverImageAlt: posts.coverImageAlt,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(and(eq(posts.siteId, site.id), eq(posts.published, true)))
    .orderBy(desc(posts.publishedAt));

  return NextResponse.json({ posts: rows }, { headers: CONTENT_CACHE_HEADERS });
}

/**
 * Shared body of GET /api/v1/sites/[slug]/posts/[postSlug] and
 * GET /api/v1/site/posts/[postSlug].
 *
 * The full post (including markdown body). Only returns posts that are
 * published - drafts are invisible to the public API.
 *
 * `bodyHtml` is `body` rendered from markdown, and `coverImageAlt` is the
 * customer's description of the cover image. Both are additive - `body` still
 * holds the markdown for consumers that render it themselves.
 */
export async function postResponse(site: ApiSite, postSlug: string, request?: Request): Promise<Response> {
  await publishDueLazily(site.id);
  // Fas 3: ?locale= (null = ingen parameter → oförändrat svar nedan).
  const localeResult = await resolveApiLocale(site, request);
  if (!localeResult.ok) return localeResult.response;
  const apiLocale = localeResult.locale;

  const [post] = await db
    .select()
    .from(posts)
    .where(
      and(
        eq(posts.siteId, site.id),
        eq(posts.slug, postSlug),
        eq(posts.published, true),
      ),
    )
    .limit(1);

  if (!post) {
    return NextResponse.json({ error: "Inlägget hittades inte." }, { status: 404 });
  }

  // Fas 3: ?locale= — översättningen ovanpå, de tre språkfälten sist.
  if (apiLocale) return localizedPostResponse(site, apiLocale, post);

  return NextResponse.json(
    {
      post: {
        slug: post.slug,
        title: post.title,
        excerpt: post.excerpt,
        body: post.body,
        bodyHtml: markdownToHtml(post.body),
        coverImage: post.coverImage,
        coverImageAlt: post.coverImageAlt,
        publishedAt: post.publishedAt,
      },
    },
    { headers: CONTENT_CACHE_HEADERS },
  );
}

/** Fas 3: ett inlägg med ?locale= (samma fält och ordning som postResponse). */
async function localizedPostResponse(site: ApiSite, apiLocale: ApiLocale, post: typeof posts.$inferSelect): Promise<Response> {
  const item = {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    body: post.body,
    bodyHtml: markdownToHtml(post.body),
    coverImage: post.coverImage,
    coverImageAlt: post.coverImageAlt,
    publishedAt: post.publishedAt,
  };
  const [localized] = apiLocale.isDefault ? [item] : await localizePosts(site.id, apiLocale.locale, [item], [post.id]);
  return NextResponse.json({ post: localized, ...localeFields(apiLocale) }, { headers: CONTENT_CACHE_HEADERS });
}

/** Fas 3: inläggslistan med ?locale= (samma urval och ordning som postsResponse). */
async function localizedPostsResponse(site: ApiSite, apiLocale: ApiLocale): Promise<Response> {
  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      coverImage: posts.coverImage,
      coverImageAlt: posts.coverImageAlt,
      publishedAt: posts.publishedAt,
    })
    .from(posts)
    .where(and(eq(posts.siteId, site.id), eq(posts.published, true)))
    .orderBy(desc(posts.publishedAt));

  const ids = rows.map((row) => row.id);
  const items = rows.map(({ id: _id, ...rest }) => (void _id, rest));
  const list = apiLocale.isDefault ? items : await localizePosts(site.id, apiLocale.locale, items, ids);
  return NextResponse.json({ posts: list, ...localeFields(apiLocale) }, { headers: CONTENT_CACHE_HEADERS });
}
