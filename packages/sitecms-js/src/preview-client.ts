/**
 * Live-förhandsgranskning, klientdelen — vanilla, ingen React, inga beroenden.
 *
 *   import { startPreview } from "sitecms-js/preview-client";
 *   startPreview({ panelOrigin: "https://sitecms.se" });   // panelOrigin från cookien sitecms_preview_origin
 *
 * Ladda skriptet bara när sidan visas i förhandsgranskningen (preview-cookien
 * finns, se `readPreviewState()` i `sitecms-js/preview`).
 *
 * I en iframe (panelen): pratar med panelen via postMessage (protokoll v1),
 * ritar hover-ramar över `[data-sitecms]`, skickar `focus` vid klick, byter
 * text/bild direkt vid `patch` och laddar om innehållet vid `refresh`.
 * Utanför iframe: en liten bar "Förhandsgranskning · Avsluta".
 *
 * Tar bara emot meddelanden från `panelOrigin` (och från fönstret som bäddat
 * in sidan) och postar alltid med `targetOrigin = panelOrigin`.
 */
import {
  EDITABLE_ATTRIBUTE,
  PREVIEW_ROUTE_PATH,
  SITE_MESSAGE_SOURCE,
  PREVIEW_PROTOCOL_VERSION,
  parseEditableValue,
  parsePanelMessage,
  validPreviewPart,
} from "./constants.js";
import type { PreviewField } from "./constants.js";

export { parseEditableValue, parsePanelMessage, validPreviewPart };
export type { PreviewField };

const ATTR = EDITABLE_ATTRIBUTE;
const Z = "2147483646";
const BRAND = "#2450d1";
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const REFRESHED_FLAG = "sitecms:preview-refreshed";

/** Alla element för ett fält. */
export function elementsFor(page: string, key: string): HTMLElement[] {
  // page och key valideras (a–z0–9._-), så selektorn behöver ingen escaping.
  if (!validPreviewPart(page) || !validPreviewPart(key)) return [];
  return Array.from(document.querySelectorAll<HTMLElement>(`[${ATTR}="${page}:${key}"]`));
}

/** Alla redigerbara fält på sidan, i dokumentordning och utan dubbletter. */
export function collectFields(): PreviewField[] {
  const seen = new Set<string>();
  const fields: PreviewField[] = [];
  for (const el of Array.from(document.querySelectorAll(`[${ATTR}]`))) {
    const field = parseEditableValue(el.getAttribute(ATTR));
    if (!field) continue;
    const id = `${field.page}:${field.key}`;
    if (seen.has(id)) continue;
    seen.add(id);
    fields.push(field);
  }
  return fields;
}

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Direkt DOM-byte (patch)
// ---------------------------------------------------------------------------

/** Textnoder som patch skapat i tomma element; tas bort när ramverket renderat egna. */
const createdTextNodes = new Set<Text>();

/** Byter texten i ett element utan barnelement (behåller befintliga textnoder). */
export function patchText(el: HTMLElement, value: string): void {
  if (el.children.length > 0) return; // bara element utan barnelement
  // Byt nodeValue på befintliga textnoder i stället för textContent, så att
  // ramverk (React, Vue, Svelte) behåller sina referenser.
  const texts = Array.from(el.childNodes).filter((n): n is Text => n.nodeType === 3);
  if (texts.length === 0) {
    const node = document.createTextNode(value);
    el.appendChild(node);
    createdTextNodes.add(node);
    return;
  }
  texts[0].nodeValue = value;
  for (const t of texts.slice(1)) t.nodeValue = "";
}

/** Byter bild (src, alt) på en `<img>` eller första `<img>` inuti elementet. */
export function patchImage(el: HTMLElement, value: string, alt: unknown): void {
  const img = el.tagName === "IMG" ? (el as HTMLImageElement) : el.querySelector("img");
  if (!img) return;
  img.removeAttribute("srcset");
  if (img.parentElement?.tagName === "PICTURE") {
    for (const source of Array.from(img.parentElement.querySelectorAll("source"))) source.removeAttribute("srcset");
  }
  if (value) img.setAttribute("src", value);
  else img.removeAttribute("src");
  if (typeof alt === "string") img.alt = alt;
}

/** Efter en refresh: ta bort textnoder från patch där ramverket nu renderat egen text. */
export function cleanupCreatedTextNodes(): void {
  for (const node of Array.from(createdTextNodes)) {
    const parent = node.parentNode;
    if (!parent) {
      createdTextNodes.delete(node);
      continue;
    }
    const others = Array.from(parent.childNodes).some((n) => n !== node && n.nodeType === 3);
    if (others) {
      parent.removeChild(node);
      createdTextNodes.delete(node);
    }
  }
}

// ---------------------------------------------------------------------------
// Overlay: hover-ram + etikett, blink vid highlight
// ---------------------------------------------------------------------------

export type PreviewOverlay = {
  setEnabled(enabled: boolean): void;
  highlight(page: string, key: string): void;
  destroy(): void;
};

function makeBox(): { box: HTMLDivElement; label: HTMLDivElement } {
  const box = document.createElement("div");
  box.setAttribute("aria-hidden", "true");
  box.setAttribute("data-sitecms-overlay", "");
  Object.assign(box.style, {
    position: "fixed",
    top: "0",
    left: "0",
    width: "0",
    height: "0",
    display: "none",
    boxSizing: "border-box",
    border: `2px solid ${BRAND}`,
    borderRadius: "4px",
    boxShadow: "0 0 0 1px rgba(255,255,255,0.85)",
    pointerEvents: "none",
    zIndex: Z,
    margin: "0",
    padding: "0",
  } satisfies Partial<CSSStyleDeclaration>);
  const label = document.createElement("div");
  Object.assign(label.style, {
    position: "absolute",
    left: "-2px",
    top: "-22px",
    maxWidth: "260px",
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
    background: BRAND,
    color: "#fff",
    font: `600 11px/16px ${FONT}`,
    letterSpacing: "0",
    padding: "2px 6px",
    borderRadius: "4px",
    pointerEvents: "none",
    textTransform: "none",
  } satisfies Partial<CSSStyleDeclaration>);
  box.appendChild(label);
  return { box, label };
}

function place(box: HTMLDivElement, label: HTMLDivElement, el: Element) {
  const r = el.getBoundingClientRect();
  const pad = 3;
  box.style.top = `${r.top - pad}px`;
  box.style.left = `${r.left - pad}px`;
  box.style.width = `${r.width + pad * 2}px`;
  box.style.height = `${r.height + pad * 2}px`;
  // Etiketten ovanför ramen, eller innanför om elementet ligger i överkanten.
  label.style.top = r.top < 26 ? "2px" : "-22px";
  label.style.left = r.top < 26 ? "2px" : "-2px";
}

/** Hover-ramar och klick-för-att-redigera över `[data-sitecms]`. `onFocus` anropas vid klick. */
export function createOverlay(onFocus: (field: PreviewField) => void): PreviewOverlay {
  const hover = makeBox();
  const flash = makeBox();
  flash.box.style.border = `3px solid ${BRAND}`;
  flash.box.style.boxShadow = `0 0 0 4px rgba(36,80,209,0.25)`;
  flash.label.style.display = "none";
  document.body.appendChild(hover.box);
  document.body.appendChild(flash.box);

  if (!prefersReducedMotion()) {
    hover.box.style.transition = "top 80ms ease-out, left 80ms ease-out, width 80ms ease-out, height 80ms ease-out";
  }

  let enabled = true;
  let current: HTMLElement | null = null;
  let flashTarget: HTMLElement | null = null;
  let flashTimer: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const hide = () => {
    current = null;
    hover.box.style.display = "none";
  };

  const update = () => {
    frame = 0;
    if (current) {
      if (current.isConnected) place(hover.box, hover.label, current);
      else hide();
    }
    if (flashTarget) {
      if (flashTarget.isConnected) place(flash.box, flash.label, flashTarget);
      else flash.box.style.display = "none";
    }
  };
  const schedule = () => {
    if (!frame) frame = window.requestAnimationFrame(update);
  };

  const target = (e: Event): HTMLElement | null => {
    const t = e.target as Element | null;
    if (!t || typeof t.closest !== "function") return null;
    const el = t.closest<HTMLElement>(`[${ATTR}]`);
    return el && parseEditableValue(el.getAttribute(ATTR)) ? el : null;
  };

  const onOver = (e: MouseEvent) => {
    if (!enabled) return;
    const el = target(e);
    if (!el) return hide();
    if (el === current) return;
    current = el;
    hover.label.textContent = parseEditableValue(el.getAttribute(ATTR))!.key;
    hover.box.style.display = "block";
    place(hover.box, hover.label, el);
  };
  const onLeaveDocument = (e: MouseEvent) => {
    if (!e.relatedTarget) hide();
  };
  const onClick = (e: MouseEvent) => {
    if (!enabled || e.button !== 0) return;
    const el = target(e);
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    onFocus(parseEditableValue(el.getAttribute(ATTR))!);
  };

  document.addEventListener("mouseover", onOver, { passive: true });
  document.addEventListener("mouseout", onLeaveDocument, { passive: true });
  // Capture på window: körs före sidans egna klick-hanterare (ramverk, länkar).
  window.addEventListener("click", onClick, true);
  window.addEventListener("scroll", schedule, { passive: true, capture: true });
  window.addEventListener("resize", schedule, { passive: true });

  return {
    setEnabled(value) {
      enabled = value;
      if (!value) hide();
    },
    highlight(page, key) {
      const el = elementsFor(page, key)[0];
      if (!el) return;
      const reduced = prefersReducedMotion();
      try {
        el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center", inline: "nearest" });
      } catch {
        el.scrollIntoView();
      }
      flashTarget = el;
      flash.box.style.display = "block";
      place(flash.box, flash.label, el);
      clearTimeout(flashTimer);
      if (!reduced && typeof flash.box.animate === "function") {
        flash.box.getAnimations?.().forEach((a) => a.cancel());
        flash.box.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }, { opacity: 0 }], {
          duration: 1400,
          easing: "ease-in-out",
          fill: "forwards",
        });
      } else {
        flash.box.style.opacity = "1";
      }
      flashTimer = setTimeout(() => {
        flashTarget = null;
        flash.box.style.display = "none";
      }, 1500);
    },
    destroy() {
      document.removeEventListener("mouseover", onOver);
      document.removeEventListener("mouseout", onLeaveDocument);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("scroll", schedule, true);
      window.removeEventListener("resize", schedule);
      if (frame) window.cancelAnimationFrame(frame);
      clearTimeout(flashTimer);
      hover.box.remove();
      flash.box.remove();
    },
  };
}

// ---------------------------------------------------------------------------
// Barer utanför iframe
// ---------------------------------------------------------------------------

/** Exit-länken: `exitHref` + `path=<nuvarande sökväg>`. */
export function previewExitHref(exitHref: string, pathname: string): string {
  return `${exitHref}${exitHref.includes("?") ? "&" : "?"}path=${encodeURIComponent(pathname || "/")}`;
}

function createExitBar(href: string): HTMLElement {
  const bar = document.createElement("div");
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Förhandsgranskning");
  bar.setAttribute("data-sitecms-overlay", "");
  Object.assign(bar.style, {
    position: "fixed",
    left: "50%",
    bottom: "16px",
    transform: "translateX(-50%)",
    zIndex: Z,
    display: "flex",
    alignItems: "center",
    gap: "8px",
    maxWidth: "calc(100vw - 32px)",
    boxSizing: "border-box",
    padding: "8px 14px",
    borderRadius: "999px",
    background: "#121f47",
    color: "#fff",
    font: `500 13px/18px ${FONT}`,
    boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
  } satisfies Partial<CSSStyleDeclaration>);
  const label = document.createElement("span");
  label.textContent = "Förhandsgranskning";
  const dot = document.createElement("span");
  dot.setAttribute("aria-hidden", "true");
  dot.style.opacity = "0.6";
  dot.textContent = "·";
  const link = document.createElement("a");
  link.href = href;
  link.textContent = "Avsluta";
  Object.assign(link.style, { color: "#fff", textDecoration: "underline", textUnderlineOffset: "2px" });
  bar.append(label, dot, link);
  return bar;
}

// ---------------------------------------------------------------------------
// startPreview
// ---------------------------------------------------------------------------

export type StartPreviewOptions = {
  /** Panelens origin (från cookien sitecms_preview_origin). null → ingen kommunikation med panelen. */
  panelOrigin: string | null;
  /** Länk som stänger av förhandsgranskningen. `&path=…` läggs till. Default "/api/sitecms/preview?disable=1". */
  exitHref?: string;
  /**
   * Hämta om innehållet när panelen ber om det (`refresh`). Default: ladda om
   * sidan. Ett SPA-ramverk kan i stället hämta om sin data (t.ex. Nuxt
   * `refreshNuxtData()`, SvelteKit `invalidateAll()`); när promisen är klar
   * skickas `refreshed` och `ready` till panelen.
   */
  onRefresh?: () => void | Promise<void>;
  /** Visa baren "Förhandsgranskning · Avsluta" utanför iframe. Default true. */
  showExitBar?: boolean;
};

export type PreviewController = {
  /** Säg till panelen att sidan är klar (anropa efter navigering i ett SPA). */
  ready(): void;
  /** Tar bort lyssnare, ramar och bar. */
  stop(): void;
};

const NOOP: PreviewController = { ready() {}, stop() {} };

/**
 * Startar förhandsgranskningens klientdel. Gör ingenting utanför en
 * webbläsare. Sätter `data-sitecms-preview` på `<html>` så att andra skript
 * (t.ex. trafikpixeln i `sitecms-js/analytics-client`) kan se att sidan är en
 * förhandsgranskning.
 */
export function startPreview(options: StartPreviewOptions): PreviewController {
  if (typeof window === "undefined" || typeof document === "undefined") return NOOP;
  const panelOrigin = options.panelOrigin;
  const exitHref = options.exitHref ?? `${PREVIEW_ROUTE_PATH}?disable=1`;
  const inFrame = window.parent !== window;
  const root = document.documentElement;
  root.setAttribute("data-sitecms-preview", "");

  const cleanups: (() => void)[] = [() => root.removeAttribute("data-sitecms-preview")];
  const stop = () => {
    while (cleanups.length) {
      try {
        cleanups.pop()!();
      } catch {
        // Fortsätt städa.
      }
    }
  };

  if (!inFrame) {
    if (options.showExitBar !== false && document.body) {
      const bar = createExitBar(previewExitHref(exitHref, window.location.pathname));
      document.body.appendChild(bar);
      cleanups.push(() => bar.remove());
    }
    return { ready() {}, stop };
  }
  if (!panelOrigin) return { ready() {}, stop };

  const post = (message: Record<string, unknown>) => {
    try {
      window.parent.postMessage({ source: SITE_MESSAGE_SOURCE, v: PREVIEW_PROTOCOL_VERSION, ...message }, panelOrigin);
    } catch {
      // Fel origin eller stängd panel — inget att göra.
    }
  };
  const postReady = () => post({ type: "ready", path: currentPath(), title: document.title, fields: collectFields() });

  const ui = createOverlay((field) => post({ type: "focus", ...field }));
  cleanups.push(() => ui.destroy());

  let refreshing = false;
  const refresh = async () => {
    if (refreshing) return;
    refreshing = true;
    try {
      if (options.onRefresh) {
        await options.onRefresh();
      } else {
        try {
          window.sessionStorage.setItem(REFRESHED_FLAG, "1");
        } catch {
          // Utan sessionStorage räknar panelen uppdateringen som klar efter en timeout.
        }
        window.location.reload();
        return;
      }
    } catch {
      // Ett fel i onRefresh får inte stoppa förhandsgranskningen.
    } finally {
      refreshing = false;
    }
    cleanupCreatedTextNodes();
    setTimeout(() => {
      post({ type: "refreshed", path: currentPath() });
      postReady();
    }, 0);
  };

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== panelOrigin || event.source !== window.parent) return;
    const message = parsePanelMessage(event.data);
    if (!message) return;
    switch (message.type) {
      case "refresh":
        void refresh();
        return;
      case "patch":
        for (const el of elementsFor(message.page, message.key)) {
          if (message.kind === "text") patchText(el, message.value);
          else patchImage(el, message.value, message.alt);
        }
        return;
      case "highlight":
        ui.highlight(message.page, message.key);
        return;
      case "overlays":
        ui.setEnabled(message.enabled);
        return;
    }
  };
  window.addEventListener("message", onMessage);
  cleanups.push(() => window.removeEventListener("message", onMessage));

  // "ready" när DOM och titel hunnit uppdateras; efter en omladdning från
  // `refresh` även "refreshed".
  let afterReload = false;
  try {
    afterReload = window.sessionStorage.getItem(REFRESHED_FLAG) === "1";
    if (afterReload) window.sessionStorage.removeItem(REFRESHED_FLAG);
  } catch {
    afterReload = false;
  }
  const timer = setTimeout(() => {
    if (afterReload) post({ type: "refreshed", path: currentPath() });
    postReady();
  }, 30);
  cleanups.push(() => clearTimeout(timer));

  let readyTimer: ReturnType<typeof setTimeout> | undefined;
  cleanups.push(() => clearTimeout(readyTimer));
  return {
    ready() {
      clearTimeout(readyTimer);
      readyTimer = setTimeout(postReady, 30);
    },
    stop,
  };
}
