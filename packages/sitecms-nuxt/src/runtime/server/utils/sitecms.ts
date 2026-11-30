/**
 * Server-utils som auto-importeras i `server/` (API-routes, middleware,
 * Nitro-plugins). Nyckeln stannar på servern.
 */
import { createSitecms } from "sitecms-js";
import type { Sitecms } from "sitecms-js";
import { getPreviewToken } from "sitecms-js/server";
import { getRequestHeader } from "h3";
import type { H3Event } from "h3";
import { MISSING_KEY_MESSAGE } from "../config.js";
import { purgeSitecmsCache, sitecmsConfig } from "../nitro.js";

export type UseSitecmsServerOptions = {
  /** Språk för alla anrop på klienten (kan också anges per anrop). */
  locale?: string;
  /** `false` → ignorera preview-cookien (alltid publicerat innehåll). Default true. */
  preview?: boolean;
};

/**
 * sitecms-klienten för det här anropet: nyckel och adress från privat
 * `runtimeConfig.sitecms` / `CMS_API_KEY` / `CMS_API_URL`, och preview-token ur
 * anropets cookies så att `getContent()` visar osparade ändringar i
 * förhandsgranskningen. Kastar ett tydligt fel om nyckeln saknas.
 *
 *   export default defineEventHandler(async (event) => {
 *     const cms = useSitecms(event);
 *     return cms.getPosts();
 *   });
 */
export function useSitecms(event: H3Event, options: UseSitecmsServerOptions = {}): Sitecms {
  const cfg = sitecmsConfig(event);
  if (!cfg.apiKey) throw new Error(MISSING_KEY_MESSAGE);
  return createSitecms({
    apiKey: cfg.apiKey,
    apiUrl: cfg.apiUrl,
    locale: options.locale,
    clientName: "sitecms-nuxt",
    previewToken: options.preview === false ? false : () => getPreviewToken(getRequestHeader(event, "cookie")),
  });
}

/**
 * Tömmer Nitro-cacharna (samma som revalidate-webhooken): sitecms-nuxts eget
 * innehåll, route rules med `swr`/`cache`, `defineCachedEventHandler` och
 * `defineCachedFunction`. Egna prefix anges som `cache:min-grupp`.
 */
export { purgeSitecmsCache };
