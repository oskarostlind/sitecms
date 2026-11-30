/**
 * Delade konstanter: headers, cookies, standardsökvägar och
 * förhandsgranskningens meddelandeprotokoll (v1). Inga beroenden.
 */

/** Header som bär preview-token till sitecms API. */
export const PREVIEW_HEADER = "x-sitecms-preview";
/** Cookie med preview-token (sätts av preview-routen). */
export const PREVIEW_COOKIE = "sitecms_preview";
/** Cookie med panelens origin (sätts av preview-routen). */
export const PREVIEW_ORIGIN_COOKIE = "sitecms_preview_origin";
/**
 * Cookie med språket som panelen förhandsgranskar (sätts av preview-routen
 * från `?locale=` i start-URL:en, sitecms 1.0). Saknas den visas
 * standardspråket — som i äldre versioner.
 */
export const PREVIEW_LOCALE_COOKIE = "sitecms_preview_locale";
/** Query-parametern i panelens start-URL som bär språket. */
export const PREVIEW_LOCALE_PARAM = "locale";

/**
 * Ett rimligt språkvärde (BCP-47-delmängd, t.ex. "en", "en-GB", "zh-Hant"),
 * eller null. Servern kontrollerar mot sajtens språk; här skyddas bara cookien
 * och URL:en mot skräp.
 */
export function cleanPreviewLocale(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 16) return null;
  return /^[A-Za-z]{2,3}(?:[-_][A-Za-z0-9]{2,8}){0,2}$/.test(trimmed) ? trimmed : null;
}

/** Preview-cookiernas livslängd i sekunder (som sessionen i sitecms). */
export const PREVIEW_MAX_AGE = 7200;

/** Standardsökvägen för preview-routen på kundsajten (panelen öppnar den i en iframe). */
export const PREVIEW_ROUTE_PATH = "/api/sitecms/preview";
/** Standardsökvägen för revalidate-routen (webhooken från sitecms). */
export const REVALIDATE_ROUTE_PATH = "/api/sitecms/revalidate";
/** Standardsökvägen för trafikpixelns route. */
export const ANALYTICS_ROUTE_PATH = "/api/sitecms/events";

/** `page` och `key` i data-sitecms="page:key". */
export const PREVIEW_ID_PATTERN = /^[A-Za-z0-9._-]+$/;
/** Attributet som `editable()` sätter. */
export const EDITABLE_ATTRIBUTE = "data-sitecms";

/** `source` i meddelanden från panelen. */
export const PANEL_MESSAGE_SOURCE = "sitecms";
/** `source` i meddelanden från sajten. */
export const SITE_MESSAGE_SOURCE = "sitecms-preview";
/** Protokollversionen (`v`) i alla meddelanden. */
export const PREVIEW_PROTOCOL_VERSION = 1;

export type PreviewField = { page: string; key: string };

/** Panel → sajt (`source: "sitecms"`). */
export type PreviewPanelMessage = { source: "sitecms"; v: 1 } & (
  | { type: "refresh" }
  | { type: "patch"; page: string; key: string; kind: "text" | "image"; value: string; alt?: string | null }
  | { type: "highlight"; page: string; key: string }
  | { type: "overlays"; enabled: boolean }
);

/** Sajt → panel (`source: "sitecms-preview"`). */
export type PreviewSiteMessage = { source: "sitecms-preview"; v: 1 } & (
  | { type: "ready"; path: string; title: string; fields: PreviewField[] }
  | { type: "refreshed"; path: string }
  | { type: "focus"; page: string; key: string }
);

/** Giltig `page`/`key`-del (a–z, 0–9, punkt, bindestreck, understreck; max 200 tecken). */
export function validPreviewPart(value: unknown): value is string {
  return typeof value === "string" && value.length <= 200 && PREVIEW_ID_PATTERN.test(value);
}

/** Tolkar `data-sitecms="page:key"`, eller null om värdet är ogiltigt. */
export function parseEditableValue(value: string | null | undefined): PreviewField | null {
  if (!value) return null;
  const i = value.indexOf(":");
  if (i < 0) return null;
  const page = value.slice(0, i);
  const key = value.slice(i + 1);
  return validPreviewPart(page) && validPreviewPart(key) ? { page, key } : null;
}

/**
 * Validerar ett meddelande från panelen. Returnerar null för allt som inte
 * är ett giltigt v1-meddelande (fel källa, fel version, okänd typ eller
 * ogiltiga fält). Anroparen kontrollerar origin och `event.source`.
 */
export function parsePanelMessage(data: unknown): PreviewPanelMessage | null {
  if (!data || typeof data !== "object") return null;
  const msg = data as Record<string, unknown>;
  if (msg.source !== PANEL_MESSAGE_SOURCE || msg.v !== PREVIEW_PROTOCOL_VERSION) return null;
  const envelope = { source: PANEL_MESSAGE_SOURCE, v: PREVIEW_PROTOCOL_VERSION } as const;
  switch (msg.type) {
    case "refresh":
      return { ...envelope, type: "refresh" };
    case "patch": {
      if (!validPreviewPart(msg.page) || !validPreviewPart(msg.key) || typeof msg.value !== "string") return null;
      if (msg.kind !== "text" && msg.kind !== "image") return null;
      const alt = typeof msg.alt === "string" ? msg.alt : msg.alt === null ? null : undefined;
      return { ...envelope, type: "patch", page: msg.page, key: msg.key, kind: msg.kind, value: msg.value, ...(alt !== undefined ? { alt } : {}) };
    }
    case "highlight":
      if (!validPreviewPart(msg.page) || !validPreviewPart(msg.key)) return null;
      return { ...envelope, type: "highlight", page: msg.page, key: msg.key };
    case "overlays":
      if (typeof msg.enabled !== "boolean") return null;
      return { ...envelope, type: "overlays", enabled: msg.enabled };
    default:
      return null;
  }
}
