import { createRevalidate } from "sitecms-sveltekit/server";
import { clearCache } from "../../../../lib/server/cms.js";

// Som den genererade filen, men med onRevalidate: töm sajtens egen cache.
export const POST = createRevalidate({ onRevalidate: () => clearCache() });
