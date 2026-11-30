/**
 * Typer för `sitecms.config.(ts|mjs|js|json)` — strukturen som `sitecms-js sync` (eller adapterns `sync`)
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

/**
 * Ett fält i en samling. Skickas till sitecms som det står (schema-sync v2,
 * docs/RELEASE-1.0.md Fas 2); sitecms validerar och svarar med svenska fel.
 */
export type SitecmsCollectionField = {
  /** Unik i samlingen. Börjar med en bokstav; bokstäver a–z/A–Z, siffror, bindestreck, understreck (högst 64). */
  key: string;
  /** Default "text". */
  type?: EntryFieldType;
  label?: string;
  help?: string;
  required?: boolean;
  /** select: valen — värden, eller värde + etikett (minst ett). */
  options?: (string | { value: string; label?: string })[];
  /** text: högst så många tecken (1–2 000, default 2 000). */
  maxLength?: number;
  /** text: tillåt radbrytningar. */
  multiline?: boolean;
  /** number: minsta värde. */
  min?: number;
  /** number: största värde. */
  max?: number;
  /** number: bara heltal. */
  integer?: boolean;
};

/**
 * En egen innehållstyp (samling), t.ex. medarbetare, projekt eller recept.
 * Kräver en sitecms-server med stöd för samlingar (schemaversion 2).
 * Högst 20 samlingar, 30 fält per samling och 2 000 poster per samling.
 */
export type SitecmsCollection = {
  /** Små bokstäver a–z, siffror, bindestreck, understreck; börjar med bokstav eller siffra. */
  key: string;
  /** Namn i panelens meny, t.ex. "Medarbetare". */
  label: string;
  /** Namn på en post, t.ex. "Medarbetare" (default `label`). */
  singular?: string;
  /** Visas i panelen, t.ex. "Visas på /om-oss". */
  description?: string;
  /** Fältet (av typen text) som är postens titel. Default det första textfältet. */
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
