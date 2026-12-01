import { createEventsHandler } from "../handlers.js";
import { nitroDeps } from "../nitro.js";

/** POST /api/sitecms/events */
export default createEventsHandler(nitroDeps);
