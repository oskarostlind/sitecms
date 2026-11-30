// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { loadSite } from "../lib/server/cms.js";

export const load = async (event) => {
  const { content, posts } = await loadSite(event);
  return { content, posts };
};
