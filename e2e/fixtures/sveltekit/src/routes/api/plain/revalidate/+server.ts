// @ts-nocheck — typkontrolleras av ramverkets egna verktyg, inte av panelens tsconfig i repo-roten
// (som tar med alla **/*.ts utom packages/ och inte når fixturens beroenden).
// Exakt som `init` skapar den (utan onRevalidate): verifierar och, om satt, deploy hook.
export { revalidate as POST } from "sitecms-sveltekit/server";
