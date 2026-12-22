import * as env from "$app/env/private";
import { configureSitecms, sitecmsHandle } from "sitecms-sveltekit/server";

configureSitecms({ env });

export const handle = sitecmsHandle;
