import { createPreviewMiddleware } from "../handlers.js";
import { nitroDeps } from "../nitro.js";

/** Servermiddleware: `frame-ancestors` vid körning, och förhandsgranskning cachas aldrig. */
export default createPreviewMiddleware(nitroDeps);
