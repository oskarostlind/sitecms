import { createRevalidateHandler } from "../handlers.js";
import { nitroDeps } from "../nitro.js";

/** POST /api/sitecms/revalidate */
export default createRevalidateHandler(nitroDeps);
