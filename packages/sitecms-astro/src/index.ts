/**
 * sitecms-astro — typad sitecms-klient för Astro.
 *
 *   ---
 *   import { getContent, text, editable } from "sitecms-astro";
 *   const content = await getContent({ request: Astro });   // eller utan argument, se README
 *   ---
 *   <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title")}</h1>
 *
 * Det enda som krävs är CMS_API_KEY — nyckeln identifierar sajten.
 * CMS_API_URL är valfri (default https://sitecms.se). Bygger på sitecms-js
 * (den ramverksoberoende kärnan); det här paketet lägger till det
 * Astro-specifika: förhandsgranskningens token ur requesten (cookien som
 * `/api/sitecms/preview` sätter), kärnans valfria minnescache (som revalidate
 * tömmer) med `cacheSeconds`/`SITECMS_CACHE_SECONDS`, och integrationen
 * `sitecms-astro/integration`.
 *
 * Alla anrop gäller serversidan: API-nyckeln får aldrig nå webbläsaren.
 * Anropa dem i frontmatter (`---`) i en .astro-fil, i en endpoint eller i
 * middleware — aldrig i ett <script> eller i en klientkomponent.
 */
import { createSitecms as createCoreClient, getPreviewTokenFrom } from "./core.js";
import { clearCache } from "./cache.js";
import { currentRequest } from "./context.js";
import { readEnvNumber } from "./env.js";
import type {
  CollectionSummary,
  Content,
  EntriesOptions,
  Entry,
  EntryList,
  EntryValue,
  Health,
  LocaleOptions,
  Post,
  PostSummary,
  QuoteAttachment,
  QuoteAttachmentOptions,
  QuoteRequestInput,
  QuoteRequestOptions,
  QuoteRequestResult,
  SitecmsOptions as CoreOptions,
} from "sitecms-js";

export {
  ANALYTICS_ROUTE_PATH,
  DEFAULT_API_URL,
  PREVIEW_COOKIE,
  PREVIEW_HEADER,
  PREVIEW_ORIGIN_COOKIE,
  PREVIEW_ROUTE_PATH,
  REVALIDATE_ROUTE_PATH,
  SitecmsError,
  WEBHOOK_TOLERANCE_SECONDS,
  apiBase,
  block,
  defineConfig,
  editable,
  hashIp,
  image,
  seo,
  text,
  verifyRevalidateSecret,
  verifyWebhook,
  verifyWebhookDetailed,
} from "sitecms-js";

export type {
  Block,
  BlockType,
  CacheOptions,
  Collection,
  CollectionField,
  CollectionSummary,
  Content,
  EntriesOptions,
  Entry,
  EntryFieldType,
  EntryImage,
  EntryList,
  EntryResponse,
  EntryRichtext,
  EntryValue,
  EnvSource,
  Health,
  LocaleFallback,
  LocaleInfo,
  LocaleOptions,
  Page,
  Post,
  PostSummary,
  QuoteAttachment,
  QuoteAttachmentOptions,
  QuoteCustomerType,
  QuoteRequestInput,
  QuoteRequestOptions,
  QuoteRequestResult,
  ResolvedBlock,
  Seo,
  Service,
  SitecmsBlock,
  SitecmsCollection,
  SitecmsCollectionField,
  SitecmsConfig,
  SitecmsPage,
  VerifyWebhookOptions,
  WebhookFailureReason,
  WebhookHeaders,
  WebhookStatus,
  WebhookVerification,
} from "sitecms-js";

export { cacheSize, clearCache } from "./cache.js";
export { contextAvailable } from "./context.js";

/**
 * Det som pekar ut en förfrågan: `Astro` eller `context` (har `.request`),
 * en `Request`, `Headers` eller en rå cookie-header.
 */
export type RequestLike =
  | Request
  | Headers
  | string
  | { request: Request; isPrerendered?: boolean }
  | null
  | undefined;

export type SitecmsOptions = Omit<CoreOptions, "apiKey" | "clientName" | "requestInit" | "cache"> & {
  /** API-nyckel (skickas som x-api-key). Default CMS_API_KEY. Håll den på serversidan. */
  apiKey: string;
  /**
   * Sekunder som lyckade läsanrop sparas i minnet (default `SITECMS_CACHE_SECONDS`, annars 0 = ingen
   * cache). Revalidate-routen tömmer cachen. Förhandsgranskning cachas aldrig. Per process.
   */
  cacheSeconds?: number;
};

/** Valfritt per anrop till `getContent`: språk och förfrågan (för förhandsgranskningens token). */
export type ContentOptions = LocaleOptions & {
  /**
   * Förfrågan som sidan svarar på — `Astro` räcker (`getContent({ request: Astro })`). Används för
   * förhandsgranskningens token (cookien `sitecms_preview`). Utelämnad: middlewarens kontext används
   * (se README), och finns ingen visas sparat innehåll.
   */
  request?: RequestLike;
};

/** Förhandsgranskningens token ur en förfrågan, eller null. På förrenderade sidor alltid null. */
export function previewTokenFrom(source: RequestLike): string | null {
  if (!source) return null;
  if (typeof source === "string" || source instanceof Headers || source instanceof Request) return getPreviewTokenFrom(source);
  // `Astro` / APIContext. Förrenderade sidor har ingen riktig request (och Astro varnar för att läsa headers).
  if (source.isPrerendered) return null;
  try {
    return source.request ? getPreviewTokenFrom(source.request) : null;
  } catch {
    return null;
  }
}

/** Token ur middlewarens kontext (när `sitecms()`-integrationen kör middlewaren). */
function contextToken(): string | null {
  return currentRequest()?.token ?? null;
}

/**
 * true när sidan visas i sitecms förhandsgranskning: preview-cookien finns i
 * förfrågan (explicit `request`, annars middlewarens kontext).
 */
export function isPreview(request?: RequestLike): boolean {
  return Boolean(request === undefined ? contextToken() : previewTokenFrom(request));
}

/**
 * Skapar en klient. Utelämnade värden läses från miljövariablerna
 * CMS_API_KEY (krävs), CMS_API_URL (default https://sitecms.se) och
 * CMS_SITE (valfri).
 *
 * Undantag: anges `apiKey` men inte `site` läses CMS_SITE **inte** från
 * miljön — nyckeln identifierar då sajten (`/api/v1/site/…`).
 *
 * `previewToken` utelämnad → token ur förfrågan (se `ContentOptions.request`
 * och middlewaren); en funktion ersätter det; `false` stänger av förhandsgranskning.
 */
export function createSitecms(input: Partial<SitecmsOptions> = {}) {
  const { cacheSeconds, previewToken, ...rest } = input;
  const ttl = cacheSeconds ?? readEnvNumber("SITECMS_CACHE_SECONDS");
  const core = createCoreClient({
    ...rest,
    clientName: "sitecms-astro",
    // Kärnans läscache (sitecms-js): aldrig förhandsgranskning, health eller fel.
    cache: ttl > 0 ? { ttlSeconds: ttl } : false,
    previewToken: previewToken === undefined ? contextToken : previewToken,
  });

  return {
    ...core,
    /**
     * Hela sajtens innehåll. Med förhandsgranskningens token (ur `request`, annars middlewarens
     * kontext) får sidan osparade ändringar, utan cache. `locale` väljer språk.
     */
    async getContent(opts: ContentOptions = {}): Promise<Content> {
      const { request, ...localeOpts } = opts;
      if (request === undefined || previewToken !== undefined) return core.getContent(localeOpts);
      // Token per anrop (kärnans `previewToken`-option): en delad klient, inget delat tillstånd.
      return core.getContent({ ...localeOpts, previewToken: previewTokenFrom(request) });
    },
  };
}

export type Sitecms = ReturnType<typeof createSitecms>;

// Standardklienten byggs först vid första anropet, så att miljövariablerna
// hinner laddas och så att en import aldrig kastar under bygget.
let defaultClient: Sitecms | null = null;
function client(): Sitecms {
  return (defaultClient ??= createSitecms());
}

/** Hela sajtens innehåll (standardklienten, läser env). `locale` väljer språk, `request` förhandsgranskning. */
export function getContent(options?: ContentOptions): Promise<Content> {
  return client().getContent(options);
}
/** Publicerade inlägg, nyast först (standardklienten, läser env). */
export function getPosts(options?: LocaleOptions): Promise<PostSummary[]> {
  return client().getPosts(options);
}
/** Ett publicerat inlägg eller null (standardklienten, läser env). */
export function getPost(slug: string, options?: LocaleOptions): Promise<Post | null> {
  return client().getPost(slug, options);
}
/** Sajtens samlingar (standardklienten, läser env). Kräver en sitecms-server med samlingar. */
export function getCollections(options?: LocaleOptions): Promise<CollectionSummary[]> {
  return client().getCollections(options);
}
/** Publicerade poster i en samling (standardklienten, läser env). */
export function getEntries<T extends Record<string, unknown> = Record<string, EntryValue>>(
  collection: string,
  options?: EntriesOptions,
): Promise<Entry<T>[]> {
  return client().getEntries<T>(collection, options);
}
/** Hela svaret med `total`, `limit` och `offset` för sidindelning (standardklienten, läser env). */
export function getEntriesPage<T extends Record<string, unknown> = Record<string, EntryValue>>(
  collection: string,
  options?: EntriesOptions,
): Promise<EntryList<T>> {
  return client().getEntriesPage<T>(collection, options);
}
/** En publicerad post (slug eller id) eller null (standardklienten, läser env). */
export function getEntry<T extends Record<string, unknown> = Record<string, EntryValue>>(
  collection: string,
  slugOrId: string,
  options?: LocaleOptions,
): Promise<Entry<T> | null> {
  return client().getEntry<T>(collection, slugOrId, options);
}
/** Verifierar nyckeln (standardklienten, läser env). */
export function health(): Promise<Health> {
  return client().health();
}
/** Skickar en offertförfrågan (standardklienten, läser env). Bara på serversidan. */
export function submitQuoteRequest(input: QuoteRequestInput, options?: QuoteRequestOptions): Promise<QuoteRequestResult> {
  return client().submitQuoteRequest(input, options);
}
/** Laddar upp en bilaga till en offertförfrågan (standardklienten, läser env). Bara på serversidan. */
export function uploadQuoteAttachment(file: File | Blob, name: string, options?: QuoteAttachmentOptions): Promise<QuoteAttachment> {
  return client().uploadQuoteAttachment(file, name, options);
}

/** Nollställer standardklienten (för tester som ändrar miljövariabler). */
export function resetDefaultClient(): void {
  defaultClient = null;
  clearCache();
}
