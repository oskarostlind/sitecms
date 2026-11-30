import { createDataHandlers } from "../../handlers.js";
import { nitroDeps } from "../../nitro.js";

/** GET /api/sitecms/data/... (content) */
export default createDataHandlers(nitroDeps).content;
