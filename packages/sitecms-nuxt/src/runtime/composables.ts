/**
 * Composables för sidor och komponenter (auto-importeras). De hämtar innehållet
 * via modulens interna serverrouter (`/api/sitecms/data/…`), så API-nyckeln
 * stannar på servern, och använder `useAsyncData`: innehållet renderas på
 * servern, följer med i payloaden och hämtas om av `refreshNuxtData()` (det gör
 * förhandsgranskningen när kunden skriver).
 */
import { toValue } from "vue";
import type { MaybeRefOrGetter } from "vue";
import { useAsyncData, useRequestFetch } from "#imports";
import type { Content, Entry, EntryValue, Post, PostSummary } from "sitecms-js";

const BASE = "/api/sitecms/data";

/**
 * `useRequestFetch()` (på servern vidarebefordras anropets cookies, så att
 * preview-cookien når datarouterna) med en enkel typ: Nuxts typade `$fetch`
 * känner inte till modulens routes.
 */
type JsonFetch = <T>(url: string, options?: { query?: Record<string, string | number | undefined> }) => Promise<T>;
const jsonFetch = () => useRequestFetch() as unknown as JsonFetch;

/** Gemensamma val för composables. `lazy`, `server` och `immediate` är som i `useAsyncData`. */
export type UseSitecmsOptions = {
  /** Språk (t.ex. "en"). Utan det levereras standardspråket. */
  locale?: string;
  lazy?: boolean;
  server?: boolean;
  immediate?: boolean;
};

export type UseSitecmsEntriesOptions = UseSitecmsOptions & {
  /** Max antal poster. */
  limit?: number;
  /** Hoppa över så många poster. */
  offset?: number;
};

const split = <T extends UseSitecmsOptions>(options: T | undefined) => {
  const { locale, ...rest } = options ?? ({} as T);
  return { locale, rest };
};

/** Hela sajtens innehåll (sidor med block, tjänster, SEO). I förhandsgranskningen med osparade ändringar. */
export function useSitecmsContent(options?: UseSitecmsOptions) {
  const request = jsonFetch();
  const { locale, rest } = split(options);
  return useAsyncData(`sitecms:content:${locale ?? ""}`, () => request<Content>(`${BASE}/content`, { query: { locale } }), rest);
}

/** Publicerade inlägg, nyast först (utan brödtext). */
export function useSitecmsPosts(options?: UseSitecmsOptions) {
  const request = jsonFetch();
  const { locale, rest } = split(options);
  return useAsyncData(
    `sitecms:posts:${locale ?? ""}`,
    async () => (await request<{ posts: PostSummary[] }>(`${BASE}/posts`, { query: { locale } })).posts,
    rest,
  );
}

/** Ett publicerat inlägg, eller `null` om det inte finns (kasta `createError({ statusCode: 404 })` på sidan). */
export function useSitecmsPost(slug: MaybeRefOrGetter<string>, options?: UseSitecmsOptions) {
  const request = jsonFetch();
  const { locale, rest } = split(options);
  return useAsyncData(
    () => `sitecms:post:${toValue(slug)}:${locale ?? ""}`,
    async () => (await request<{ post: Post | null }>(`${BASE}/posts/${encodeURIComponent(toValue(slug))}`, { query: { locale } })).post ?? null,
    rest,
  );
}

/** Publicerade poster i en samling, i samlingens ordning. */
export function useSitecmsEntries<T extends Record<string, unknown> = Record<string, EntryValue>>(
  key: MaybeRefOrGetter<string>,
  options?: UseSitecmsEntriesOptions,
) {
  const request = jsonFetch();
  const { limit, offset, ...common } = options ?? {};
  const { locale, rest } = split(common);
  return useAsyncData(
    () => `sitecms:entries:${toValue(key)}:${locale ?? ""}:${limit ?? ""}:${offset ?? ""}`,
    async () =>
      (await request<{ entries: Entry<T>[] }>(`${BASE}/entries/${encodeURIComponent(toValue(key))}`, { query: { locale, limit, offset } }))
        .entries,
    rest,
  );
}

/** En publicerad post i en samling (slug eller id), eller `null`. */
export function useSitecmsEntry<T extends Record<string, unknown> = Record<string, EntryValue>>(
  key: MaybeRefOrGetter<string>,
  slug: MaybeRefOrGetter<string>,
  options?: UseSitecmsOptions,
) {
  const request = jsonFetch();
  const { locale, rest } = split(options);
  return useAsyncData(
    () => `sitecms:entry:${toValue(key)}:${toValue(slug)}:${locale ?? ""}`,
    async () =>
      (
        await request<{ entry: Entry<T> | null }>(`${BASE}/entries/${encodeURIComponent(toValue(key))}/${encodeURIComponent(toValue(slug))}`, {
          query: { locale },
        })
      ).entry ?? null,
    rest,
  );
}
