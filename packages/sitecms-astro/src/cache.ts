/**
 * Valfri minnescache för läsanrop (bara GET utan förhandsgranskning), så att
 * en SSR-sajt inte behöver fråga sitecms vid varje sidvisning. Av som standard
 * (`cacheSeconds` 0 / `SITECMS_CACHE_SECONDS` osatt); revalidate-routen tömmer
 * den när kunden sparar. Själva cachen är kärnans (`createSitecms({ cache })` i
 * sitecms-js) och finns per process: på serverless-hosting med flera instanser
 * når webhooken bara en av dem — använd då ingen cache eller en kort TTL.
 */
import { cacheSize as coreCacheSize, clearCache as coreClearCache } from "sitecms-js";

/** Tömmer minnescachen (alla klienter i processen). Returnerar antalet poster som togs bort. */
export function clearCache(): number {
  return coreClearCache();
}

/** Antal poster i cachen (för tester och felsökning). */
export function cacheSize(): number {
  return coreCacheSize();
}
