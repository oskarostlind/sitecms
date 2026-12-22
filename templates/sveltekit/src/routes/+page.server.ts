import { sitecms } from "sitecms-sveltekit/server";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const cms = sitecms(event);
  const [content, posts] = await Promise.all([cms.getContent(), cms.getPosts()]);
  return { content, posts };
};
