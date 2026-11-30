/**
 * Pingar IndexNow med alla URL:er i sitemapen: npm run indexnow
 * Kräver INDEXNOW_KEY i miljön (och att /<nyckel>.txt är deployad). Utan nyckel
 * görs ingenting. Körs manuellt efter en deploy.
 */
import sitemap from "../app/sitemap";
import { getIndexNowKey, keyFileUrl, submitToIndexNow } from "../lib/indexnow";

async function main() {
  const key = getIndexNowKey();
  if (!key) {
    console.log("INDEXNOW_KEY saknas eller är ogiltig (8-128 tecken, a-z, 0-9, bindestreck). Ingenting skickat.");
    return;
  }
  const urls = sitemap().map((e) => e.url);
  console.log(`Skickar ${urls.length} URL:er. Nyckelfil: ${keyFileUrl(key)}`);
  const result = await submitToIndexNow(urls);
  if (result.skipped) console.log(`Hoppade över: ${result.reason}`);
  else console.log(`Svar ${result.status} (200 och 202 är OK). Skickade ${result.submitted} URL:er.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
