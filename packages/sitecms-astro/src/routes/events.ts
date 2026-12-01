// Route som `sitecms()` injicerar på /api/sitecms/events.
import { createEventsEndpoint } from "../endpoints.js";

export const prerender = false;

export const POST = createEventsEndpoint();
