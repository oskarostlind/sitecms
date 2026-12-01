import { createDataHandlers } from "../../handlers.js";
import { nitroDeps } from "../../nitro.js";

/** GET /api/sitecms/data/... (post) */
export default createDataHandlers(nitroDeps).post;
