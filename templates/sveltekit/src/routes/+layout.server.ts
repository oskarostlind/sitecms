import { sitecmsLayoutData } from "sitecms-sveltekit/server";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = (event) => sitecmsLayoutData(event);
