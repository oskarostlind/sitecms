// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { createRevalidate } from "sitecms-sveltekit/server";
import { clearCache } from "../../../../lib/server/cms.js";

// Som den genererade filen, men med onRevalidate: töm sajtens egen cache.
export const POST = createRevalidate({ onRevalidate: () => clearCache() });
