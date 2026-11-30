// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
import { error } from "@sveltejs/kit";
import { sitecms } from "sitecms-sveltekit/server";

export const load = async (event) => {
  const cms = sitecms(event);
  const post = await cms.getPost(event.params.slug);
  if (!post) error(404, "Inlägget finns inte");
  return { post };
};
