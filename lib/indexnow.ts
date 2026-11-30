import { SITE_URL } from "./seo";

/**
 * IndexNow (https://www.indexnow.org/documentation): berättar för sökmotorer
 * som stöder protokollet (bl.a. Bing) att URL:er har ändrats. Nyckeln läses
 * från INDEXNOW_KEY. Utan nyckel görs ingenting.
 */
export const INDEXNOW_ENDPOINT = "https://api.indexnow.org/indexnow";

/** Nyckeln: 8-128 tecken, bara a-z, A-Z, 0-9 och bindestreck. Annars ignoreras den. */
export function getIndexNowKey(env: Record<string, string | undefined> = process.env): string | null {
  const key = env.INDEXNOW_KEY?.trim();
  if (!key || !/^[A-Za-z0-9-]{8,128}$/.test(key)) return null;
  return key;
}

export function keyFileUrl(key: string): string {
  return `${SITE_URL}/${key}.txt`;
}

export type IndexNowResult = { skipped: true; reason: string } | { skipped: false; status: number; submitted: number };

/** Skickar alla URL:er (max 10 000 per anrop) i ett POST-anrop. */
export async function submitToIndexNow(urls: string[], fetchImpl: typeof fetch = fetch): Promise<IndexNowResult> {
  const key = getIndexNowKey();
  if (!key) return { skipped: true, reason: "INDEXNOW_KEY saknas eller är ogiltig" };
  if (!urls.length) return { skipped: true, reason: "inga URL:er" };
  const list = urls.slice(0, 10000);
  const res = await fetchImpl(INDEXNOW_ENDPOINT, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(SITE_URL).host, key, keyLocation: keyFileUrl(key), urlList: list }),
  });
  return { skipped: false, status: res.status, submitted: list.length };
}
