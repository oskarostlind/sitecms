/**
 * Cookiefri besöksstatistik (sitecms-js/analytics-client). En sidvisning vid
 * första laddningen och en per sidbyte (`page:finish`); inget i
 * förhandsgranskningen, på localhost, från webdriver eller bottar.
 */
import { defineNuxtPlugin, useState } from "#imports";
import { startAnalytics } from "sitecms-js/analytics-client";
import { PREVIEW_STATE_KEY } from "../shared.js";
import type { SitecmsPreviewState } from "../shared.js";

export default defineNuxtPlugin((nuxtApp) => {
  const preview = useState<SitecmsPreviewState>(PREVIEW_STATE_KEY);
  // Routern följs via `page:finish`, inte via history.pushState.
  const analytics = startAnalytics({ disabled: Boolean(preview.value?.active), history: false });
  nuxtApp.hook("page:finish", () => analytics.track());
});
