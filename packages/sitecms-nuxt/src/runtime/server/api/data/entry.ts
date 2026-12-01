import { createDataHandlers } from "../../handlers.js";
import { nitroDeps } from "../../nitro.js";

/** GET /api/sitecms/data/... (entry) */
export default createDataHandlers(nitroDeps).entry;
