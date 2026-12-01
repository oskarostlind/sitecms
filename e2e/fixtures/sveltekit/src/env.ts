// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { defineEnvVars } from "@sveltejs/kit/env";

// sitecms: frivilliga, så att ett bygge utan nyckel (t.ex. i CI) inte stoppas.
const optional = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

export const variables = defineEnvVars({
  CMS_API_KEY: { schema: optional },
  CMS_API_URL: { schema: optional },
});
