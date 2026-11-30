import { sitecmsLayoutData } from "sitecms-sveltekit/server";

// { sitecmsPreview: { panelOrigin } | null } — aldrig token.
export const load = (event) => sitecmsLayoutData(event);
