/**
 * Serverdelen av förhandsgranskningen: ser anropet ut som en förhandsgranskning
 * (cookien som preview-routen satte) skickas läget till klienten via `useState`.
 * Token själv lämnar aldrig servern.
 */
import { defineNuxtPlugin, useRequestHeaders, useState } from "#imports";
import { readPreviewState } from "sitecms-js/preview";
import { PREVIEW_STATE_KEY } from "../shared.js";
import type { SitecmsPreviewState } from "../shared.js";

export default defineNuxtPlugin(() => {
  const state = useState<SitecmsPreviewState>(PREVIEW_STATE_KEY, () => ({ active: false, panelOrigin: null }));
  const preview = readPreviewState(useRequestHeaders(["cookie"]).cookie);
  if (preview) state.value = { active: true, panelOrigin: preview.panelOrigin };
});
