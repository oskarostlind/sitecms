/** Den enda platsen där kärnan (sitecms-js) importeras för klienten; håller tunga undermoduler borta från index. */
import { createSitecms } from "sitecms-js";
import { readPreviewState } from "sitecms-js/preview";

export { createSitecms };

/** Förhandsgranskningens token ur en Request, Headers eller cookie-sträng, eller null. */
export function getPreviewTokenFrom(input: Request | Headers | string): string | null {
  return readPreviewState(input)?.token ?? null;
}
