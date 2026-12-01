// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
// sitecms: CMS_API_KEY från .env.local (dev och bygge), förhandsgranskningens cookies i
// event.locals.sitecmsPreview och Content-Security-Policy: frame-ancestors så att panelen
// får visa sajten i en iframe.
import * as env from "$app/env/private";
import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";

configureSitecms({ env });

export const handle = sitecmsHandle;
