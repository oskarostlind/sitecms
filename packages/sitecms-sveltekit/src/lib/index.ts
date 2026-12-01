/**
 * sitecms-sveltekit — hjälpare, config och typer som fungerar överallt
 * (server, webbläsare och Node-skript som `sitecms.config.ts`).
 *
 *   import { text, image, block, seo, editable } from "sitecms-sveltekit";
 *
 *   text(content, "home", "hero.title", "Välkommen")
 *   <h1 {...editable("home", "hero.title")}>{text(content, "home", "hero.title")}</h1>
 *
 * Servern (klienten, endpoints, hooken) finns i `sitecms-sveltekit/server`;
 * komponenterna i `sitecms-sveltekit/analytics` och `sitecms-sveltekit/preview`.
 * Den här ingången importerar aldrig något från SvelteKit och rör aldrig API-nyckeln.
 */
export { block, defineConfig, editable, image, seo, text } from "sitecms-js";
export {
  ANALYTICS_ROUTE_PATH,
  EDITABLE_ATTRIBUTE,
  PREVIEW_ROUTE_PATH,
  REVALIDATE_ROUTE_PATH,
} from "sitecms-js";

export type {
  Block,
  BlockType,
  Collection,
  CollectionField,
  Content,
  EntriesOptions,
  Entry,
  EntryFieldType,
  EntryImage,
  EntryList,
  EntryRichtext,
  EntryValue,
  Health,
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
  Sitecms,
  SitecmsBlock,
  SitecmsCollection,
  SitecmsCollectionField,
  SitecmsConfig,
  SitecmsPage,
  WebhookStatus,
} from "sitecms-js";

/** Det som `sitecmsLayoutData(event)` ger `<SitecmsPreview />` (utan token). */
export type SitecmsPreviewClientState = { panelOrigin: string | null };
