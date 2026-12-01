/**
 * Typer för svaren från sitecms innehålls-API (`/api/v1/site/…` och
 * `/api/v1/sites/<slug>/…`). Alla nya fält är valfria så att äldre
 * sitecms-servrar fortsätter att fungera.
 */

export type BlockType = "text" | "richtext" | "image";

export type Block = {
  key: string;
  type: BlockType;
  /** Text, markdown (richtext) eller bild-URL (image). */
  value: string | null;
  /** Bildbeskrivning för image-block, annars null. */
  alt: string | null;
  /** Färdig HTML för richtext-block, annars null. */
  html: string | null;
  label?: string | null;
  /** Hjälptext i panelen (från schema-sync), eller null. */
  help?: string | null;
  /**
   * true när värdet är lånat från standardspråket för att översättningen
   * saknas (bara när innehållet hämtats med `locale`).
   */
  fallback?: boolean;
};

export type Page = {
  slug: string;
  title: string;
  description?: string | null;
  blocks: Block[];
};

/**
 * Fältvis fallback när innehåll hämtats med `locale` på ett annat språk än
 * standardspråket (tjänster, SEO, inlägg och poster). Saknas utan `locale`.
 */
export type LocaleFallback = {
  /** true när minst ett fält är lånat från standardspråket. */
  fallback?: boolean;
  /** Fälten som är lånade från standardspråket, t.ex. ["title", "excerpt"]. */
  fallbackFields?: string[];
};

/**
 * Språkfälten som sitecms lägger sist i svaret när `locale` skickades
 * (content, posts). Saknas utan `locale` — då är svaret exakt som förut.
 */
export type LocaleInfo = {
  /** Språket svaret gäller. */
  locale?: string;
  /** Sajtens alla språk (BCP-47). */
  locales?: string[];
  /** Sajtens standardspråk. */
  defaultLocale?: string;
};

export type Service = LocaleFallback & {
  title: string;
  description: string | null;
  price: string | null;
};

export type Seo = LocaleFallback & {
  pageSlug: string;
  title: string | null;
  description: string | null;
  ogImage: string | null;
};

export type Content = LocaleInfo & {
  site: { name: string; domain: string | null };
  pages: Page[];
  services: Service[];
  seo: Seo[];
  /** true när innehållet kommer från en förhandsgranskning (med osparade ändringar). */
  preview?: boolean;
};

export type PostSummary = LocaleFallback & {
  slug: string;
  title: string;
  excerpt: string | null;
  coverImage: string | null;
  coverImageAlt: string | null;
  publishedAt: string | null;
};

export type Post = PostSummary & {
  /** Markdown. */
  body: string | null;
  /** body renderad till HTML. */
  bodyHtml: string;
};

export type WebhookStatus = {
  /** true om sajten har en revalidate-URL i sitecms. */
  configured: boolean;
  /** Resultatet av senaste anropet till revalidate-URL:en, null om inget gjorts. */
  lastStatus: "ok" | "failed" | null;
  lastAt: string | null;
  lastError: string | null;
};

export type Health = {
  ok: true;
  site: { name: string; slug: string };
  pages: number;
  lastSchemaSyncAt: string | null;
  /** URL som sitecms anropar när innehåll sparas (saknas hos äldre sitecms-versioner). */
  revalidateUrl?: string | null;
  /** Status för senaste webhook-anropet (saknas hos äldre sitecms-versioner). */
  webhook?: WebhookStatus;
};

export type ResolvedBlock = { value: string; html: string; alt: string };

// ---------------------------------------------------------------------------
// Samlingar (egna innehållstyper) — GET …/collections[/key[/slugOrId]]
// Formen är exakt serverns (docs/RELEASE-1.0.md Fas 2, lib/collections/serialize.ts).
// ---------------------------------------------------------------------------

/** Fälttyper i en samling. */
export type EntryFieldType = "text" | "richtext" | "image" | "number" | "boolean" | "date" | "select" | "url";

/** Ett fält i en samling, som det beskrivs av sitecms (dolda fält skickas inte). */
export type CollectionField = {
  key: string;
  type: EntryFieldType;
  label: string | null;
  help: string | null;
  required: boolean;
  /** Valen, bara för select-fält. */
  options?: { value: string; label: string }[];
};

/** En samling, som den beskrivs i `GET …/collections/<key>` och `…/<slugOrId>`. */
export type Collection = {
  key: string;
  label: string;
  /** Namn på en post, t.ex. "Medarbetare" (samma som `label` om inget angavs). */
  singular: string;
  description: string | null;
  /** Fältet som är postens titel (`Entry.title`). */
  titleField: string;
  /** true när posterna har en egen slug (adress). */
  slug: boolean;
  /** true när posterna sorteras manuellt (dra-och-släpp). */
  sortable: boolean;
  fields: CollectionField[];
};

/** En samling i listan från `getCollections()` (`GET …/collections`). */
export type CollectionSummary = Collection & {
  /** Antal publicerade poster. */
  entryCount: number;
};

/** Richtext-fält med innehåll: markdown + färdig HTML (som block). Tomt fält → null. */
export type EntryRichtext = { value: string; html: string };
/** Bildfält med bild: URL + alt-text (som block). Tomt fält → null. */
export type EntryImage = { value: string; alt: string | null };
/**
 * Värdet i ett fält i en post: text/date/select/url → sträng, number → tal,
 * boolean → true/false (false när tomt), richtext/image → objekt. Tomt → null.
 */
export type EntryValue = string | number | boolean | null | EntryRichtext | EntryImage;

/** En publicerad post i en samling. Varje synligt fält finns i `data`. */
export type Entry<T extends Record<string, unknown> = Record<string, EntryValue>> = LocaleFallback & {
  id: string;
  /** Postens slug, eller null om samlingen saknar slug. */
  slug: string | null;
  /** Värdet i samlingens titelfält. */
  title: string;
  /** Postens plats i samlingens ordning. */
  sortOrder: number;
  publishedAt: string | null;
  updatedAt: string;
  /** Fältvärden, nyckel → värde. */
  data: T;
};

/** Svaret från `GET …/collections/<key>` (det `getEntriesPage()` returnerar). */
export type EntryList<T extends Record<string, unknown> = Record<string, EntryValue>> = LocaleInfo & {
  collection: Collection;
  entries: Entry<T>[];
  /** Totalt antal publicerade poster i samlingen. */
  total: number;
  /** Använd gräns (1–200, default 100). */
  limit: number;
  offset: number;
};

/** Svaret från `GET …/collections/<key>/<slugOrId>`. */
export type EntryResponse<T extends Record<string, unknown> = Record<string, EntryValue>> = LocaleInfo & {
  collection: Collection;
  entry: Entry<T>;
};

// ---------------------------------------------------------------------------
// Offertförfrågningar (POST …/quote-requests)
// ---------------------------------------------------------------------------

export type QuoteCustomerType = "privat" | "foretag";

/** En uppladdad bilaga — svaret från `uploadQuoteAttachment()`. */
export type QuoteAttachment = {
  /** Publik, ogissbar https-URL. */
  url: string;
  /** Ursprungligt filnamn. */
  name: string;
  /** image/jpeg, image/png, image/webp, image/heic eller application/pdf. */
  contentType: string;
  /** Storlek i byte. */
  size: number;
};

/**
 * Offertförfrågan från sajtens formulär. sitecms validerar allt igen på
 * servern (svenska felmeddelanden per fält vid HTTP 400).
 */
export type QuoteRequestInput = {
  /** 2–100 tecken. */
  name: string;
  /** Max 100 tecken. */
  company?: string | null;
  /** Svenskt telefonnummer, t.ex. "070-123 45 67" (normaliseras till +46…). */
  phone: string;
  email: string;
  /** Typ av uppdrag, max 100 tecken. */
  jobType: string;
  /** Max 100 tecken. */
  machine?: string | null;
  /** Plats/ort, max 100 tecken. */
  location?: string | null;
  /** Önskad start, YYYY-MM-DD, inte bakåt i tiden. */
  desiredStart?: string | null;
  /** 10–3000 tecken. */
  description: string;
  /** Måste vara true — kunden har godkänt behandlingen av sina uppgifter. */
  consent: boolean;
  /** "privat" eller "foretag". */
  customerType?: QuoteCustomerType | null;
  /** Fritext/intervall, max 100 tecken. */
  budget?: string | null;
  /** Vill använda ROT-avdrag. */
  rot?: boolean | null;
  /** Max 10 tecken. */
  postalCode?: string | null;
  /** Leadkälla (utm/referrer), max 500 tecken. */
  source?: string | null;
  /** Upp till 10 bilagor från `uploadQuoteAttachment()`. */
  attachments?: QuoteAttachment[] | null;
  /** Egna fält: nyckel ^[a-zA-Z0-9_.-]{1,50}$ → text (max 500 tecken), max 20 st. Visas som tabell i panelen. */
  extra?: Record<string, string> | null;
  /**
   * Saltad hash av avsändarens IP (se `hashIp()`), hex 16–128 tecken. Används
   * bara för rate limit (5 förfrågningar/h). Utelämnas → ingen rate limit.
   */
  ipHash?: string | null;
};

export type QuoteRequestResult = {
  /** Förfrågans id i sitecms. */
  id: string;
  /** Hur mejlen till företaget och kvittot till kunden gick. Förfrågan är sparad oavsett. */
  emailStatus: "sent" | "failed" | "skipped";
};

export type QuoteRequestOptions = {
  /** Avbryt anropet (t.ex. timeout). */
  signal?: AbortSignal;
};

export type QuoteAttachmentOptions = QuoteRequestOptions & {
  /** MIME-typ om blobben saknar en (t.ex. en Buffer). Innehållet kontrolleras ändå av sitecms. */
  contentType?: string;
  /** Samma `ipHash` som på förfrågan — rate limit 30 uppladdningar/h. */
  ipHash?: string | null;
};
