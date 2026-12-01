<!--
  Cookiefri trafikmätning. Lägg den sist i src/routes/+layout.svelte:

    <SitecmsAnalytics disabled={!!data.sitecmsPreview} />

  Skickar en sidvisning till /api/sitecms/events (se endpointen `events` i
  sitecms-sveltekit/server) vid första visningen och efter varje klientnavigering.
  Inga cookies, ingen localStorage. Inget skickas i förhandsgranskningen, från
  localhost, automatiserade webbläsare eller kända bottar. Renderar ingenting.
-->
<script lang="ts" module>
  export type SitecmsAnalyticsProps = {
    /** Sajtens events-endpoint. Default "/api/sitecms/events". */
    endpoint?: string;
    /** true → skicka ingenting (t.ex. när förhandsgranskning är aktiv). */
    disabled?: boolean;
  };
</script>

<script lang="ts">
  import { afterNavigate } from "$app/navigation";
  import { startAnalytics } from "sitecms-js/analytics-client";
  import type { AnalyticsController } from "sitecms-js/analytics-client";

  let { endpoint = "/api/sitecms/events", disabled = false }: SitecmsAnalyticsProps = $props();

  let controller: AnalyticsController | undefined;

  // Körs bara i webbläsaren. SvelteKits router använder history.pushState, men
  // sidvisningen skickas hellre från afterNavigate, när sidan faktiskt bytts.
  $effect(() => {
    const started = startAnalytics({ endpoint, disabled, history: false });
    controller = started;
    return () => {
      started.stop();
      if (controller === started) controller = undefined;
    };
  });

  afterNavigate((navigation) => {
    // Första visningen skickas av startAnalytics; "enter" är den.
    if (navigation.type === "enter") return;
    controller?.track(navigation.to?.url.pathname);
  });
</script>
