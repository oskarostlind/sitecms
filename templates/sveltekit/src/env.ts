import { defineEnvVars } from "@sveltejs/kit/env";

const optional = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

export const variables = defineEnvVars({
  CMS_API_KEY: { schema: optional },
  CMS_API_URL: { schema: optional },
});
