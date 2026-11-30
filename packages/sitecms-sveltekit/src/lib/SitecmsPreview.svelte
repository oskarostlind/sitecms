<!--
  Live-förhandsgranskning (klicka-för-att-redigera i sitecms-panelen). Lägg den
  i src/routes/+layout.svelte tillsammans med layoutdata från servern:

    // +layout.server.ts
    import { sitecmsLayoutData } from "sitecms-sveltekit/server";
    export const load = (event) => sitecmsLayoutData(event);

    // +layout.svelte
    <SitecmsPreview preview={data.sitecmsPreview} />

  Klientskriptet (sitecms-js/preview-client) laddas bara när servern säger att
  förhandsgranskning är aktiv (`preview` är inte null), så vanliga besökare får
  ingen extra JavaScript. Innehållet hämtas om när panelen sparat: med
  refreshAll() i SvelteKit 3 (och Kit 2-versioner som har den), annars
  invalidateAll(). Renderar ingenting själv.
-->
<script lang="ts" module>
  export type SitecmsPreviewProps = {
    /** `data.sitecmsPreview` från `sitecmsLayoutData(event)`. null/undefined → gör ingenting. */
    preview?: { panelOrigin: string | null } | null;
    /** Sökvägen till preview-endpointen (för "Avsluta"). Default "/api/sitecms/preview". */
    routePath?: string;
  };
</script>

<script lang="ts">
  import * as navigation from "$app/navigation";
  import { afterNavigate } from "$app/navigation";
  import { pickRefresh } from "./refresh.js";

  let { preview = null, routePath = "/api/sitecms/preview" }: SitecmsPreviewProps = $props();

  type Controller = { ready(): void; stop(): void };
  let controller: Controller | undefined;

  // Starta (dynamisk import) bara när förhandsgranskning är aktiv.
  $effect(() => {
    if (!preview) return;
    const panelOrigin = preview.panelOrigin;
    const exitHref = `${routePath.replace(/[?#].*$/, "")}?disable=1`;
    let cancelled = false;
    let started: Controller | undefined;
    import("sitecms-js/preview-client")
      .then(({ startPreview }) => {
        if (cancelled) return;
        started = startPreview({ panelOrigin, exitHref, onRefresh: pickRefresh(navigation) });
        controller = started;
        started.ready();
      })
      .catch(() => {
        // Förhandsgranskningen får aldrig störa sajten.
      });
    return () => {
      cancelled = true;
      started?.stop();
      if (controller === started) controller = undefined;
    };
  });

  // Efter varje klientnavigering: säg till panelen att den nya sidan är klar.
  afterNavigate(() => {
    controller?.ready();
  });
</script>
