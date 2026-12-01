// Route som `sitecms()` injicerar på /api/sitecms/preview.
import { createPreviewEndpoint } from "../endpoints.js";

export const prerender = false;

export const GET = createPreviewEndpoint();
