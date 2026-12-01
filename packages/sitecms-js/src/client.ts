/**
 * Ramverksoberoende klient för sitecms innehålls-API. Bara `fetch`, inga
 * beroenden — fungerar i Node 18+, Deno, Bun, Cloudflare Workers, Vercel Edge
 * och liknande.
 */
import { env, warnOnce } from "./env.js";
import { block, image, seo, text } from "./helpers.js";
import { PREVIEW_HEADER, cleanPreviewLocale } from "./constants.js";
import { cacheGet, cacheSet, cacheSettings, clearCache as clearCacheStore } from "./cache.js";
import type { CacheOptions } from "./cache.js";
import type {
  CollectionSummary,
  Content,
  Entry,
  EntryList,
  EntryResponse,
  EntryValue,
  Health,
  Post,
  PostSummary,
  QuoteAttachment,
  QuoteAttachmentOptions,
  QuoteRequestInput,
  QuoteRequestOptions,
  QuoteRequestResult,
} from "./types.js";

/** Publika adressen till sitecms, används när CMS_API_URL inte är satt. */
export const DEFAULT_API_URL = "https://sitecms.se";

export class SitecmsError extends Error {
  /**
   * Fältfel från sitecms vid HTTP 400 på en offertförfrågan: fältnamn →
   * svenskt felmeddelande (t.ex. `{ phone: "Ange ett svenskt telefonnummer…" }`).
   * Tomt objekt för andra fel.
   */
  readonly fields: Record<string, string>;

  constructor(
    message: string,
    readonly status: number,
    fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "SitecmsError";
    this.fields = fields ?? {};
  }
}

/**
 * Bas-URL för API-anropen: slug-routerna om `site` är satt (som
 * sitecms-next 0.2.x), annars de nyckelbaserade `/api/v1/site`-routerna.
 */
export function apiBase(apiUrl: string | undefined, site?: string | null): string {
  const root = (apiUrl?.trim() || DEFAULT_API_URL).replace(/\/+$/, "");
  const slug = site?.trim();
  return slug ? `${root}/api/v1/sites/${encodeURIComponent(slug)}` : `${root}/api/v1/site`;
}

/** Vilken sorts anrop en `requestInit`-funktion får frågan om. */
export type RequestKind = "read" | "preview" | "write";

/** Var preview-token kommer ifrån (se `SitecmsOptions.previewToken`). */
export type PreviewTokenSource = () => Promise<string | null | undefined> | string | null | undefined;

export type SitecmsOptions = {
  /** Bas-URL till sitecms. Default CMS_API_URL, annars "https://sitecms.se". */
  apiUrl?: string;
  /**
   * Sajtens slug i sitecms (valfri). Satt → slug-routerna
   * `/api/v1/sites/<slug>/…`; annars identifierar nyckeln sajten
   * via `/api/v1/site/…`.
   */
  site?: string;
  /** API-nyckel (skickas som x-api-key). Håll den på serversidan. */
  apiKey: string;
  /**
   * Språk (BCP-47, t.ex. "en") för innehåll, inlägg och samlingar. Skickas som
   * `?locale=` bara när det är satt; utan det levereras standardspråket
   * exakt som tidigare. Kan också anges per anrop.
   */
  locale?: string;
  /** Egen fetch, t.ex. för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
  /**
   * Var preview-token för `getContent()` kommer ifrån (live-förhandsgranskning).
   * En funktion som returnerar token (t.ex. från cookien `sitecms_preview`,
   * se `getPreviewToken(request)` i `sitecms-js/server`). Utelämnad eller
   * `false` → ingen förhandsgranskning.
   */
  previewToken?: PreviewTokenSource | false;
  /**
   * Språket som panelen förhandsgranskar (sitecms 1.0), t.ex. från cookien
   * `sitecms_preview_locale` (`getPreviewLocale(request)` i `sitecms-js/server`).
   * Används bara när en preview-token finns och anropet inte själv anger
   * `locale`: då hämtar `getContent()` innehållet på det språket (utkast på
   * språket syns). Utelämnad → standardspråket som tidigare.
   */
  previewLocale?: PreviewTokenSource | false;
  /**
   * Extra fält i `fetch`-anropens init per sorts anrop, t.ex. ramverkets
   * cache-inställningar. Default: inget för `read`, `{ cache: "no-store" }`
   * för `preview` och `write`. Returnerar funktionen `undefined` används defaulten.
   */
  requestInit?: (kind: RequestKind) => Record<string, unknown> | undefined;
  /** Namn i felmeddelanden (för adaptrar, t.ex. "sitecms-next"). Default "sitecms-js". */
  clientName?: string;
  /**
   * Valfri läscache i minnet: lyckade läsanrop sparas `ttlSeconds` sekunder.
   * Av som standard. Förhandsgranskning, offertanrop och `health()` cachas
   * aldrig. Töm den med `cms.clearCache()` (eller `clearCache()` från
   * `sitecms-js` för alla klienter), t.ex. i revalidate-webhooken.
   */
  cache?: CacheOptions | false;
};

/** Valfritt per anrop: språk. */
export type LocaleOptions = {
  /** Språk för just det här anropet (ersätter klientens `locale`). */
  locale?: string;
};

/** Valfritt per anrop till `getContent`: språk och förhandsgranskningens token. */
export type ContentOptions = LocaleOptions & {
  /**
   * Preview-token för just det här anropet (t.ex. ur requestens cookie), så att
   * en adapter kan dela en klient mellan samtidiga requests. En sträng ersätter
   * klientens `previewToken`; `null`/`false`/tom sträng → publicerat innehåll.
   * Utelämnad → klientens `previewToken`.
   */
  previewToken?: string | null | false;
};

export type EntriesOptions = LocaleOptions & {
  /** Max antal poster (1–200; sitecms använder 100 om det utelämnas och sänker allt över 200 till 200). */
  limit?: number;
  /** Hoppa över så många poster (sidindelning). */
  offset?: number;
};

const DEFAULT_INIT: Record<RequestKind, Record<string, unknown>> = {
  read: {},
  preview: { cache: "no-store" },
  write: { cache: "no-store" },
};

/** Lägger till querysträngen (utan tomma värden). */
function withQuery(path: string, params: Record<string, string | number | undefined | null>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") continue;
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`);
  }
  return parts.length ? `${path}${path.includes("?") ? "&" : "?"}${parts.join("&")}` : path;
}

function cleanLocale(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function cleanInt(value: unknown, min = 0): number | undefined {
  return typeof value === "number" && Number.isFinite(value) && value >= min ? Math.floor(value) : undefined;
}

/**
 * Skapar en klient. Utelämnade värden läses från miljövariablerna
 * CMS_API_KEY (krävs), CMS_API_URL (default https://sitecms.se) och
 * CMS_SITE (valfri) när `process.env` finns.
 *
 * Undantag: anges `apiKey` men inte `site` läses CMS_SITE **inte** från
 * miljön — nyckeln identifierar då sajten (`/api/v1/site/…`).
 */
export function createSitecms(input: Partial<SitecmsOptions> = {}) {
  const explicitKey = input.apiKey !== undefined;
  const options: SitecmsOptions = {
    ...input,
    apiUrl: input.apiUrl ?? env("CMS_API_URL"),
    site: input.site ?? (explicitKey ? "" : env("CMS_SITE")),
    apiKey: input.apiKey ?? env("CMS_API_KEY"),
  };
  const name = options.clientName || "sitecms-js";
  const doFetch = options.fetch ?? globalThis.fetch;
  const defaultLocale = cleanLocale(options.locale);

  if (!options.apiKey) throw new Error(`${name}: apiKey saknas (CMS_API_KEY).`);

  const base = apiBase(options.apiUrl, options.site);
  const cache = cacheSettings(options.cache);
  const cachePrefix = `${options.apiKey}\n${base}`;
  const initFor = (kind: RequestKind) => options.requestInit?.(kind) ?? DEFAULT_INIT[kind];
  const localeFor = (opts?: LocaleOptions) => cleanLocale(opts?.locale) ?? defaultLocale;

  async function request<T>(path: string, { allow404 = false, cacheable = true } = {}): Promise<T | null> {
    const cacheKey = cache && cacheable ? `${cachePrefix}${path}` : null;
    const cached = cacheKey ? cacheGet(cacheKey) : null;
    if (cached !== null) return JSON.parse(cached) as T;

    const init = { headers: { "x-api-key": options.apiKey }, ...initFor("read") } as RequestInit;
    const res = await doFetch(`${base}${path}`, init);

    if (allow404 && res.status === 404) return null;

    if (!res.ok) {
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      throw new SitecmsError(`sitecms: ${body?.error ?? res.statusText} (HTTP ${res.status}, ${path})`, res.status);
    }

    if (!cacheKey) return (await res.json()) as T;
    const text = await res.text();
    const data = JSON.parse(text) as T;
    cacheSet(cacheKey, text, cache!);
    return data;
  }

  const readToken = options.previewToken || null;
  const readPreviewLocale = options.previewLocale || null;

  /** Förhandsgranskningens språk, eller undefined (fel och skräp ignoreras). */
  async function previewLocaleValue(): Promise<string | undefined> {
    if (!readPreviewLocale) return undefined;
    try {
      return cleanPreviewLocale(await readPreviewLocale()) ?? undefined;
    } catch {
      return undefined;
    }
  }

  /**
   * Innehåll med osparade ändringar från förhandsgranskningen, eller null
   * (ingen token, utgången token eller fel) — då används vanligt innehåll.
   * `pathFor` får förhandsgranskningens språk (undefined = inget valt).
   */
  async function previewContent(
    pathFor: (previewLocale: string | undefined) => string,
    explicit?: string | null | false,
  ): Promise<Content | null> {
    let token: string | null | undefined | false;
    if (explicit !== undefined) {
      // Token för just det här anropet (adaptrar som delar klienten mellan requests).
      token = explicit;
    } else {
      if (!readToken) return null;
      try {
        token = await readToken();
      } catch {
        return null;
      }
    }
    token = typeof token === "string" ? token.trim() : "";
    if (!token) return null;
    const path = pathFor(await previewLocaleValue());
    try {
      const res = await doFetch(`${base}${path}`, {
        headers: { "x-api-key": options.apiKey, [PREVIEW_HEADER]: token },
        ...initFor("preview"),
      } as RequestInit);
      if (res.ok) return (await res.json()) as Content;
      if (res.status === 401) warnOnce("sitecms: förhandsgranskningen har gått ut — visar sparat innehåll. Öppna den igen i sitecms.");
      else warnOnce(`sitecms: förhandsgranskningen svarade HTTP ${res.status} — visar sparat innehåll.`);
    } catch (err) {
      warnOnce(`sitecms: förhandsgranskningen kunde inte hämtas (${err instanceof Error ? err.message : String(err)}) — visar sparat innehåll.`);
    }
    return null;
  }

  /**
   * Offertanropen bär API-nyckeln och får därför bara göras på serversidan.
   * I en webbläsare kastar vi ett tydligt fel i stället för att låta nyckeln läcka.
   */
  function assertServer(fn: string): void {
    if (typeof window !== "undefined" && typeof document !== "undefined") {
      throw new Error(
        `${name}: ${fn}() får bara anropas på serversidan (server action, route handler eller API-endpoint) — API-nyckeln får aldrig skickas från webbläsaren.`,
      );
    }
  }

  /** Kastar SitecmsError med serverns meddelande (400 även med fältfel). */
  async function throwQuoteError(res: Response, path: string): Promise<never> {
    const body = (await res.json().catch(() => null)) as { error?: string; fields?: Record<string, string> } | null;
    const serverMessage = body?.error?.trim();
    if (res.status === 400) {
      throw new SitecmsError(serverMessage || "Valideringsfel.", 400, body?.fields ?? {});
    }
    // 413/429 m.fl.: serverns svenska meddelande går att visa för kunden som det är.
    if (serverMessage && (res.status === 413 || res.status === 429 || res.status === 503)) {
      throw new SitecmsError(serverMessage, res.status);
    }
    throw new SitecmsError(`sitecms: ${serverMessage || res.statusText} (HTTP ${res.status}, ${path})`, res.status);
  }

  async function postQuote(path: string, init: RequestInit, signal: AbortSignal | undefined): Promise<Response> {
    try {
      return await doFetch(`${base}${path}`, { ...init, ...initFor("write"), signal } as RequestInit);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") throw err;
      throw new SitecmsError(`sitecms: kunde inte nå sitecms (${err instanceof Error ? err.message : String(err)}).`, 0);
    }
  }

  async function entriesPage<T extends Record<string, unknown> = Record<string, EntryValue>>(
    collection: string,
    opts: EntriesOptions = {},
  ): Promise<EntryList<T>> {
    const path = withQuery(`/collections/${encodeURIComponent(collection)}`, {
      // sitecms svarar 400 på limit 0 — ogiltiga värden skickas inte alls.
      limit: cleanInt(opts.limit, 1),
      offset: cleanInt(opts.offset),
      locale: localeFor(opts),
    });
    const data = (await request<EntryList<T>>(path))!;
    return { ...data, entries: data.entries ?? [] };
  }

  return {
    /** Bas-URL:en som alla anrop går till (`…/api/v1/site` eller `…/api/v1/sites/<slug>`). */
    base,

    /**
     * Skickar en offertförfrågan till sitecms (POST …/quote-requests). Bara på
     * serversidan — aldrig i webbläsaren (API-nyckeln). Sajten gör
     * spamkontrollerna som kräver webbläsaren (honeypot, tidsfälla) innan den anropar.
     *
     * Kastar `SitecmsError`: `status: 400` med `fields` (fältnamn → svenskt
     * fel) vid valideringsfel, `status: 429` med serverns meddelande vid för
     * många förfrågningar, `status: 0` när sitecms inte kunde nås.
     */
    async submitQuoteRequest(input: QuoteRequestInput, opts: QuoteRequestOptions = {}): Promise<QuoteRequestResult> {
      assertServer("submitQuoteRequest");
      const res = await postQuote(
        "/quote-requests",
        {
          method: "POST",
          headers: { "x-api-key": options.apiKey, "content-type": "application/json" },
          body: JSON.stringify(input),
        },
        opts.signal,
      );
      if (!res.ok) await throwQuoteError(res, "/quote-requests");
      return (await res.json()) as QuoteRequestResult;
    },

    /**
     * Laddar upp en bilaga (jpg/png/webp/heic/pdf, max 10 MB) och returnerar
     * objektet som skickas i `attachments` på förfrågan. Bara på serversidan.
     */
    async uploadQuoteAttachment(file: File | Blob, fileNameInput: string, opts: QuoteAttachmentOptions = {}): Promise<QuoteAttachment> {
      assertServer("uploadQuoteAttachment");
      const fileName =
        String(fileNameInput ?? "").trim() || (typeof File !== "undefined" && file instanceof File ? file.name : "") || "bilaga";
      const blob = opts.contentType && file.type !== opts.contentType ? new Blob([file], { type: opts.contentType }) : file;
      const form = new FormData();
      form.append("file", blob, fileName);
      if (opts.ipHash) form.append("ipHash", opts.ipHash);
      const res = await postQuote(
        "/quote-requests/attachments",
        { method: "POST", headers: { "x-api-key": options.apiKey }, body: form },
        opts.signal,
      );
      if (!res.ok) await throwQuoteError(res, "/quote-requests/attachments");
      return (await res.json()) as QuoteAttachment;
    },

    /**
     * Hela sajtens innehåll: sidor med block, tjänster och SEO. Med en
     * preview-token (klientens `previewToken`, eller `opts.previewToken` för
     * just det här anropet) med osparade ändringar och utan cache.
     */
    async getContent(opts: ContentOptions = {}): Promise<Content> {
      const explicit = cleanLocale(opts.locale);
      // I förhandsgranskning: anropets språk > panelens valda språk > klientens språk.
      // Sökvägen byggs först när token är läst (previewContent), så språkkällan läses bara i preview.
      const preview = await previewContent(
        (previewLocale) => withQuery("/content", { locale: explicit ?? previewLocale ?? defaultLocale }),
        opts.previewToken,
      );
      if (preview) return preview;
      return (await request<Content>(withQuery("/content", { locale: localeFor(opts) })))!;
    },

    /** Publicerade inlägg, nyast först (utan brödtext). */
    async getPosts(opts: LocaleOptions = {}): Promise<PostSummary[]> {
      const data = await request<{ posts: PostSummary[] }>(withQuery("/posts", { locale: localeFor(opts) }));
      return data?.posts ?? [];
    },

    /** Ett publicerat inlägg, eller null om det inte finns. */
    async getPost(slug: string, opts: LocaleOptions = {}): Promise<Post | null> {
      const path = withQuery(`/posts/${encodeURIComponent(slug)}`, { locale: localeFor(opts) });
      const data = await request<{ post: Post }>(path, { allow404: true });
      return data?.post ?? null;
    },

    /**
     * Sajtens samlingar (egna innehållstyper) med synliga fält och antal
     * publicerade poster (`GET …/collections` → `{ collections }`). Kräver en
     * sitecms-server med samlingar. `locale` skickas med som på övriga anrop.
     */
    async getCollections(opts: LocaleOptions = {}): Promise<CollectionSummary[]> {
      const data = await request<{ collections: CollectionSummary[] }>(withQuery("/collections", { locale: localeFor(opts) }));
      return data?.collections ?? [];
    },

    /**
     * Publicerade poster i en samling, i samlingens ordning. Kastar
     * `SitecmsError` (404) om samlingen inte finns.
     */
    async getEntries<T extends Record<string, unknown> = Record<string, EntryValue>>(
      collection: string,
      opts: EntriesOptions = {},
    ): Promise<Entry<T>[]> {
      return (await entriesPage<T>(collection, opts)).entries;
    },

    /**
     * Hela svaret från `GET …/collections/<key>`: `{ collection, entries, total,
     * limit, offset }` (plus `locale`, `locales`, `defaultLocale` när servern
     * levererar ett språk) — för sidindelning.
     */
    getEntriesPage: entriesPage,

    /** En publicerad post (slug eller id), eller null om den inte finns. */
    async getEntry<T extends Record<string, unknown> = Record<string, EntryValue>>(
      collection: string,
      slugOrId: string,
      opts: LocaleOptions = {},
    ): Promise<Entry<T> | null> {
      const path = withQuery(`/collections/${encodeURIComponent(collection)}/${encodeURIComponent(slugOrId)}`, {
        locale: localeFor(opts),
      });
      const data = await request<EntryResponse<T>>(path, { allow404: true });
      return data?.entry ?? null;
    },

    /** Verifierar nyckeln (och slug om den används). Kastar SitecmsError (401/404) om något är fel. */
    async health(): Promise<Health> {
      return (await request<Health>("/health", { cacheable: false }))!;
    },

    /**
     * Tömmer läscachen för den här klientens nyckel och adress (se `cache`).
     * Returnerar antalet borttagna svar (0 när cachen är av).
     */
    clearCache(): number {
      return clearCacheStore(cachePrefix);
    },

    block,
    text,
    image,
    seo,
  };
}

export type Sitecms = ReturnType<typeof createSitecms>;
