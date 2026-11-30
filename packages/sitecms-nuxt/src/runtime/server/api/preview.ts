import { createPreviewHandler } from "../handlers.js";
import { nitroDeps } from "../nitro.js";

/** GET /api/sitecms/preview */
export default createPreviewHandler(nitroDeps);
