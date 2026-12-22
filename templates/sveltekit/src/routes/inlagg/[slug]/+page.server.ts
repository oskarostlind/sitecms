import { error } from "@sveltejs/kit";
import { sitecms } from "sitecms-sveltekit/server";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const post = await sitecms(event).getPost(event.params.slug);
  if (!post) error(404, "Inlägget finns inte.");
  return { post };
};
