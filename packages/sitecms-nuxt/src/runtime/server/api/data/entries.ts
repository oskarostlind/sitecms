import { createDataHandlers } from "../../handlers.js";
import { nitroDeps } from "../../nitro.js";

/** GET /api/sitecms/data/... (entries) */
export default createDataHandlers(nitroDeps).entries;
