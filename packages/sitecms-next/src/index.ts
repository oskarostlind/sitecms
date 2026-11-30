/**
 * sitecms-next — typad sitecms-klient för Next.js App Router.
 *
 *   import { getContent, text, image } from "sitecms-next";
 *
 *   const content = await getContent();          // läser CMS_API_KEY (+ valfria CMS_API_URL, CMS_SITE)
 *   text(content, "home", "hero.title");
 *
 * Det enda som krävs är CMS_API_KEY — nyckeln identifierar sajten.
 * CMS_API_URL är valfri (default https://sitecms.se). CMS_SITE är valfri;
 * är den satt används de äldre slug-routerna precis som i 0.2.x.
 *
 * Behöver du flera sajter eller egna värden: `createSitecms({ apiKey })`
 * (eller som tidigare `createSitecms({ apiUrl, site, apiKey })`).
 *
 * Byggt ovanpå sitecms-js (den ramverksoberoende kärnan, 0.7). Det här
 * paketet lägger till det Next-specifika: alla anrop använder `fetch` med
 * `next: { tags: [tag] }` så att en revalidate-route kan tömma cachen med
 * `revalidateTag("sitecms")`, och förhandsgranskningen läses från draft mode.
 *
 * Live-förhandsgranskning (0.4): `getContent()` hämtar osparade ändringar när
 * sidan visas i sitecms förhandsgranskning (draft mode + cookien
 * `sitecms_preview`), se `sitecms-next/preview`. Markera redigerbara element
 * med `editable(page, key)`.
 */

// `next/headers` bara i React Server Components (villkoret "react-server" i
// package.json "imports"); i klientbundlar och vanlig Node blir det null.
import { loadNextHeaders } from "#next-headers";
import type { NextHeadersModule } from "#next-headers";
import { createSitecms as createCoreClient, PREVIEW_COOKIE, PREVIEW_LOCALE_COOKIE, cleanPreviewLocale } from "sitecms-js";
import type {
  CollectionSummary,
  Content,
  EntriesOptions,
  Entry,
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
} from "sitecms-js";

export {
  DEFAULT_API_URL,
  PREVIEW_COOKIE,
  PREVIEW_HEADER,
  PREVIEW_ORIGIN_COOKIE,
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

export type SitecmsOptions = {
  /** Bas-URL till sitecms. Default CMS_API_URL, annars "https://sitecms.se". */
  apiUrl?: string;
  /**
   * Sajtens slug i sitecms (valfri). Satt → slug-routerna
   * `/api/v1/sites/<slug>/…` (som 0.2.x); annars identifierar nyckeln sajten
   * via `/api/v1/site/…`.
   */
  site?: string;
  /** API-nyckel (skickas som x-api-key). Håll den på serversidan. */
  apiKey: string;
  /** Cache-tagg för Next.js fetch-cachen (default "sitecms"). */
  tag?: string;
  /**
   * Språk (BCP-47, t.ex. "en") för innehåll, inlägg och samlingar (0.7).
   * Skickas som `?locale=` bara när det är satt; utan det levereras
   * standardspråket exakt som tidigare. Kan också anges per anrop.
   */
  locale?: string;
  /** Egen fetch, t.ex. för tester. Default globalThis.fetch. */
  fetch?: typeof fetch;
  /**
   * Var preview-token för `getContent()` kommer ifrån. Default: läser
   * `draftMode()` och cookien `sitecms_preview` via `next/headers` (bara i
   * Next.js, och `cookies()` anropas bara när draft mode är på). En funktion
   * ersätter det (t.ex. i tester eller utanför Next); `false` stänger av
   * förhandsgranskning helt för klienten.
   */
  previewToken?: (() => Promise<string | null | undefined> | string | null | undefined) | false;
  /**
   * Språket som panelen förhandsgranskar (sitecms 1.0). Default: cookien
   * `sitecms_preview_locale` (sätts av preview-routen när panelen skickar
   * `?locale=`), bara i draft mode. Används av `getContent()` i
   * förhandsgranskning när anropet inte själv anger `locale`.
   */
  previewLocale?: (() => Promise<string | null | undefined> | string | null | undefined) | false;
};

/** Fungerar med både Next 14 (synkrona värden) och Next 15+ (promises). */
async function draftModeEnabled(mod: NextHeadersModule): Promise<boolean> {
  const dm = (await mod.draftMode()) as { isEnabled?: boolean } | null;
  return Boolean(dm?.isEnabled);
}

/**
 * Preview-token från cookien, men bara när draft mode är på. `cookies()`
 * anropas aldrig annars, så statiska sidor förblir statiska. Utanför en
 * request (bygge, generateStaticParams, skript) → null.
 */
async function nextPreviewToken(): Promise<string | null> {
  const mod = await loadNextHeaders();
  if (!mod) return null;
  try {
    if (!(await draftModeEnabled(mod))) return null;
    const store = (await mod.cookies()) as { get(name: string): { value?: string } | undefined };
    return store.get(PREVIEW_COOKIE)?.value || null;
  } catch {
    return null;
  }
}

/** Förhandsgranskningens språk från cookien, bara i draft mode (annars null). */
async function nextPreviewLocale(): Promise<string | null> {
  const mod = await loadNextHeaders();
  if (!mod) return null;
  try {
    if (!(await draftModeEnabled(mod))) return null;
    const store = (await mod.cookies()) as { get(name: string): { value?: string } | undefined };
    return cleanPreviewLocale(store.get(PREVIEW_LOCALE_COOKIE)?.value);
  } catch {
    return null;
  }
}

/**
 * true när sidan visas i sitecms förhandsgranskning: draft mode är på och
 * preview-cookien finns. Samma villkor som `getContent()` använder.
 */
export async function isPreview(): Promise<boolean> {
  return Boolean(await nextPreviewToken());
}

/**
 * Skapar en klient. Utelämnade värden läses från miljövariablerna
 * CMS_API_KEY (krävs), CMS_API_URL (default https://sitecms.se) och
 * CMS_SITE (valfri).
 *
 * Undantag: anges `apiKey` men inte `site` läses CMS_SITE **inte** från
 * miljön — nyckeln identifierar då sajten (`/api/v1/site/…`). Så kan en
 * extra klient för en annan sajt (`createSitecms({ apiKey: … })`) användas i
 * ett projekt som fortfarande har CMS_SITE för sin egen sajt.
 * `createSitecms()` utan argument använder CMS_SITE precis som 0.2.x.
 */
export function createSitecms(input: Partial<SitecmsOptions> = {}) {
  const { tag: tagInput, previewToken, previewLocale, ...rest } = input;
  const tag = tagInput ?? "sitecms";
  const core = createCoreClient({
    ...rest,
    clientName: "sitecms-next",
    previewToken: previewToken === undefined ? nextPreviewToken : previewToken,
    previewLocale: previewLocale === undefined ? nextPreviewLocale : previewLocale,
    // Läsningar cache-taggas (revalidateTag töms av revalidate-routen);
    // förhandsgranskning och offertanrop cachas aldrig.
    requestInit: (kind) => (kind === "read" ? { next: { tags: [tag] } } : { cache: "no-store" }),
  });
  return {
    /** Cache-taggen som alla anrop använder. */
    tag,
    ...core,
  };
}

export type Sitecms = ReturnType<typeof createSitecms>;

// Standardklienten byggs först vid första anropet, så att miljövariablerna
// hinner laddas och så att en import aldrig kastar under bygget.
let defaultClient: Sitecms | null = null;
function client(): Sitecms {
  return (defaultClient ??= createSitecms());
}

/** Hela sajtens innehåll (standardklienten, läser env). `locale` (0.7) väljer språk. */
export function getContent(options?: LocaleOptions): Promise<Content> {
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
