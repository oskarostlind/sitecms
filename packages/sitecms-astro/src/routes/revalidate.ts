// Route som `sitecms()` injicerar på /api/sitecms/revalidate.
import config from "virtual:sitecms-astro/config";
import { createRevalidateEndpoint, revalidateMethodNotAllowed } from "../endpoints.js";

export const prerender = false;

export const POST = createRevalidateEndpoint({ deployHookUrl: config.deployHookUrl, staticOutput: config.staticOutput });
export const GET = () => revalidateMethodNotAllowed();
