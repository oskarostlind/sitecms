/**
 * Typer för `sitecms.config.(ts|mjs|js|json)` — strukturen som `sitecms sync`
 * skickar till sitecms (sidor och fält, och från schemaversion 2 samlingar).
 */
import type { BlockType, EntryFieldType } from "./types.js";

export type SitecmsBlock = {
  /** Unik per sida. a–z, 0–9, punkt, bindestreck, understreck. */
  key: string;
  /** Default "text". */
  type?: BlockType;
  label?: string;
  help?: string;
  default?: string;
  defaultAlt?: string;
};

export type SitecmsPage = {
  slug: string;
  title: string;
  description?: string;
  blocks?: SitecmsBlock[];
};

/** Ett fält i en samling. */
export type SitecmsCollectionField = {
  /** Unik i samlingen. a–z, 0–9, punkt, bindestreck, understreck. */
  key: string;
  type: EntryFieldType;
  label?: string;
  help?: string;
  required?: boolean;
  /** Val för select-fält: värden, eller värde + etikett. */
  options?: (string | { value: string; label?: string })[];
};

/**
 * En egen innehållstyp (samling), t.ex. medarbetare, projekt eller recept.
 * Kräver en sitecms-server med stöd för samlingar (schemaversion 2).
 */
export type SitecmsCollection = {
  /** a–z, 0–9, punkt, bindestreck, understreck. */
  key: string;
  /** Namn i panelens meny, t.ex. "Medarbetare". */
  label: string;
  /** Namn på en post, t.ex. "Medarbetare". */
  singular?: string;
  /** Fältet som används som postens rubrik i panelen. */
  titleField?: string;
  /** true → posterna får en slug (egen adress). */
  slug?: boolean;
  /** true → posterna sorteras manuellt med dra-och-släpp. */
  sortable?: boolean;
  fields: SitecmsCollectionField[];
};

export type SitecmsConfig = {
  /** Schemaversion. Utelämnad → 1, eller 2 när `collections` används. */
  version?: 1 | 2;
  pages: SitecmsPage[];
  prune?: boolean;
  /** Egna innehållstyper (schemaversion 2). */
  collections?: SitecmsCollection[];
  /**
   * Språken sajten renderar (BCP-47, t.ex. ["sv", "en"]). Språken styrs av
   * sajtens ägare i sitecms (Inställningar); listan här används av adaptrar
   * för routing och skickas med vid sync som information.
   */
  locales?: string[];
  /** Sajtens standardspråk (default det första i `locales`, annars "sv"). */
  defaultLocale?: string;
};

/** Identitetsfunktion för typad config: `export default defineConfig({ ... })`. */
export function defineConfig(config: SitecmsConfig): SitecmsConfig {
  return config;
}
