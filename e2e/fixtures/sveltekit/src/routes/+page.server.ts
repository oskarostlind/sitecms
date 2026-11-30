import { loadSite } from "../lib/server/cms.js";

export const load = async (event) => {
  const { content, posts } = await loadSite(event);
  return { content, posts };
};
