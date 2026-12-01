/**
 * Klientdelen av live-förhandsgranskningen (sitecms-js/preview-client). Startar
 * bara när servern såg preview-cookien. Panelens `refresh` hämtar om all
 * useAsyncData-data med `refreshNuxtData()` i stället för att ladda om sidan,
 * och `ready()` säger till panelen när en ny sida visats (`page:finish`).
 */
import { defineNuxtPlugin, refreshNuxtData, useState } from "#imports";
import { startPreview } from "sitecms-js/preview-client";
import type { PreviewController } from "sitecms-js/preview-client";
import { PREVIEW_STATE_KEY } from "../shared.js";
import type { SitecmsPreviewState } from "../shared.js";

export default defineNuxtPlugin((nuxtApp) => {
  const state = useState<SitecmsPreviewState>(PREVIEW_STATE_KEY);
  if (!state.value?.active) return;

  let controller: PreviewController | undefined;
  // Efter hydreringen, så att `ready` ser alla `[data-sitecms]`-element.
  nuxtApp.hook("app:mounted", () => {
    controller = startPreview({
      panelOrigin: state.value?.panelOrigin ?? null,
      onRefresh: async () => {
        await refreshNuxtData();
      },
    });
  });
  nuxtApp.hook("page:finish", () => controller?.ready());
});
