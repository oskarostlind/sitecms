import { createDataHandlers } from "../../handlers.js";
import { nitroDeps } from "../../nitro.js";

/** GET /api/sitecms/data/... (posts) */
export default createDataHandlers(nitroDeps).posts;
