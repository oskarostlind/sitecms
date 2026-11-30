// sitecms: CMS_API_KEY från .env.local (dev och bygge), förhandsgranskningens cookies i
// event.locals.sitecmsPreview och Content-Security-Policy: frame-ancestors så att panelen
// får visa sajten i en iframe.
import * as env from "$app/env/private";
import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";

configureSitecms({ env });

export const handle = sitecmsHandle;
