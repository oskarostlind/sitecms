"use client";
/**
 * Klientdelen av live-förhandsgranskningen. Renderas av `<SitecmsPreview />`
 * (sitecms-next/preview) när draft mode är på — använd den i stället för att
 * importera den här direkt.
 *
 * I en iframe (panelen): pratar med panelen via postMessage (protokoll v1),
 * ritar hover-ramar över `[data-sitecms]` och skickar `focus` vid klick.
 * Utanför iframe: en liten bar "Förhandsgranskning · Avsluta".
 *
 * Tar bara emot meddelanden från `panelOrigin` (och från fönstret som bäddat
 * in sidan) och postar alltid med `targetOrigin = panelOrigin`.
 */
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation.js";
// Overlay, patch och protokollet är ramverksoberoende och delas med andra
// adaptrar via sitecms-js; här finns bara React-livscykeln och Nexts router.
import {
  cleanupCreatedTextNodes,
  collectFields,
  createOverlay,
  elementsFor,
  parsePanelMessage,
  patchImage,
  patchText,
} from "sitecms-js/preview-client";
import type { PreviewOverlay } from "sitecms-js/preview-client";

export type SitecmsPreviewClientProps = {
  /** Panelens origin (från cookien sitecms_preview_origin). null → ingen kommunikation. */
  panelOrigin: string | null;
  /** Länk som stänger av förhandsgranskningen. `&path=…` läggs till. */
  exitHref?: string;
};

const Z = "2147483646";
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

// ---------------------------------------------------------------------------
// Komponenten
// ---------------------------------------------------------------------------

export function SitecmsPreviewClient({ panelOrigin, exitHref = "/api/sitecms/preview?disable=1" }: SitecmsPreviewClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startRefresh] = useTransition();
  const [mode, setMode] = useState<"unknown" | "frame" | "top">("unknown");
  const [refreshId, setRefreshId] = useState(0);
  const postedRefresh = useRef(0);
  const overlay = useRef<PreviewOverlay | null>(null);

  useEffect(() => {
    setMode(window.parent !== window ? "frame" : "top");
  }, []);

  const active = mode === "frame" && Boolean(panelOrigin);

  const post = useCallback(
    (message: Record<string, unknown>) => {
      if (!panelOrigin || window.parent === window) return;
      try {
        window.parent.postMessage({ source: "sitecms-preview", v: 1, ...message }, panelOrigin);
      } catch {
        // Fel origin eller stängd panel — inget att göra.
      }
    },
    [panelOrigin],
  );

  const postReady = useCallback(() => {
    post({ type: "ready", path: currentPath(), title: document.title, fields: collectFields() });
  }, [post]);

  // Meddelanden från panelen + overlay.
  useEffect(() => {
    if (!active) return;
    const ui = createOverlay((field) => post({ type: "focus", ...field }));
    overlay.current = ui;

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== panelOrigin || event.source !== window.parent) return;
      const message = parsePanelMessage(event.data);
      if (!message) return;
      switch (message.type) {
        case "refresh":
          startRefresh(() => {
            router.refresh();
            setRefreshId((n) => n + 1);
          });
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
    return () => {
      window.removeEventListener("message", onMessage);
      ui.destroy();
      overlay.current = null;
    };
  }, [active, panelOrigin, post, router]);

  // "ready" vid mount och efter navigering (när DOM och titel hunnit uppdateras).
  useEffect(() => {
    if (!active) return;
    const timer = setTimeout(postReady, 30);
    return () => clearTimeout(timer);
  }, [active, pathname, postReady]);

  // "refreshed" + "ready" när en refresh renderats klart.
  useEffect(() => {
    if (!active || isPending || refreshId === 0 || refreshId === postedRefresh.current) return;
    postedRefresh.current = refreshId;
    cleanupCreatedTextNodes();
    const timer = setTimeout(() => {
      post({ type: "refreshed", path: currentPath() });
      postReady();
    }, 0);
    return () => clearTimeout(timer);
  }, [active, isPending, refreshId, post, postReady]);

  if (mode !== "top") return null;

  const href = `${exitHref}${exitHref.includes("?") ? "&" : "?"}path=${encodeURIComponent(pathname || "/")}`;
  return (
    <div
      role="region"
      aria-label="Förhandsgranskning"
      style={{
        position: "fixed",
        left: "50%",
        bottom: 16,
        transform: "translateX(-50%)",
        zIndex: Number(Z),
        display: "flex",
        alignItems: "center",
        gap: 8,
        maxWidth: "calc(100vw - 32px)",
        boxSizing: "border-box",
        padding: "8px 14px",
        borderRadius: 999,
        background: "#121f47",
        color: "#fff",
        font: `500 13px/18px ${FONT}`,
        boxShadow: "0 4px 16px rgba(0,0,0,0.2)",
      }}
    >
      <span>Förhandsgranskning</span>
      <span aria-hidden="true" style={{ opacity: 0.6 }}>
        ·
      </span>
      <a href={href} style={{ color: "#fff", textDecoration: "underline", textUnderlineOffset: 2 }}>
        Avsluta
      </a>
    </div>
  );
}

export default SitecmsPreviewClient;
