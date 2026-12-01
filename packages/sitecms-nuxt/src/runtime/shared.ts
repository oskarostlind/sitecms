/** Delat mellan server- och klientplugin. */

/** `useState`-nyckeln som bär förhandsgranskningens läge från servern till klienten. */
export const PREVIEW_STATE_KEY = "sitecms:preview";

/**
 * Förhandsgranskningens läge. Bara `active` och panelens origin skickas till
 * webbläsaren — preview-token (cookien är httpOnly) stannar på servern.
 */
export type SitecmsPreviewState = { active: boolean; panelOrigin: string | null };
