// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { block } from "sitecms-sveltekit";
import { sitecms } from "sitecms-sveltekit/server";

// Prerenderad vid bygget: innehållet hämtas då (CMS_API_KEY måste finnas vid bygget) och
// uppdateras först när sajten byggs om (deploy hook).
export const prerender = true;

export const load = async (event) => {
  const cms = sitecms(event);
  const content = await cms.getContent();
  return { text: block(content, "statisk", "text").value };
};
