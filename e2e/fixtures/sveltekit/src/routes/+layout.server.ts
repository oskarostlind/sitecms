// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { sitecmsLayoutData } from "sitecms-sveltekit/server";

// { sitecmsPreview: { panelOrigin } | null } — aldrig token.
export const load = (event) => sitecmsLayoutData(event);
