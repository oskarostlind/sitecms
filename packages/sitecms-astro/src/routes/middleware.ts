// Middleware som `sitecms()` lägger in (order "pre").
import config from "virtual:sitecms-astro/config";
import { createMiddleware } from "../middleware.js";

export const onRequest = createMiddleware({ panelOrigins: config.panelOrigins });
