import type { T } from "./ui-lang";

/**
 * Webhookens utfall sparas på svenska (sites.last_webhook_error, även i health-svaret).
 * Panelen visar dem på användarens språk. Meningarna kommer från lib/webhook-http.ts;
 * okänd text (t.ex. ett fel från nätverket) visas oförändrad.
 */
const SENTENCES: readonly (readonly [sv: RegExp, en: string])[] = [
  [/Revalidate-URL:en pekar på en intern adress\./, "The revalidate URL points to an internal address."],
  [/Revalidate-URL:en får inte innehålla användarnamn eller lösenord\./, "The revalidate URL must not contain a username or password."],
  [/Revalidate-URL:en måste börja med https:\/\/ \(eller http:\/\/\)\./, "The revalidate URL must start with https:// (or http://)."],
  [/Revalidate-URL:en är inte en giltig adress\./, "The revalidate URL is not a valid address."],
  [/Adressen omdirigerar fler än (\d+) gånger — ange den slutliga URL:en\./, "The address redirects more than $1 times. Enter the final URL."],
  [/Adressen omdirigerar till en ogiltig adress — ange den slutliga URL:en\./, "The address redirects to an invalid address. Enter the final URL."],
  [/Inget svar inom ([\d.]+) sekunder\./, "No response within $1 seconds."],
  [/Domänen hittades inte \(DNS\)\./, "The domain was not found (DNS)."],
  [/Anslutningen nekades\./, "The connection was refused."],
  [/Anslutningen bröts\./, "The connection was reset."],
  [/Anslutningen tog för lång tid\./, "The connection timed out."],
  [/Problem med sajtens TLS-certifikat\./, "There is a problem with the site's TLS certificate."],
  [/Okänt fel\./, "Unknown error."],
  [/Svarade HTTP (\d+)\./, "Responded with HTTP $1."],
  [/Kundsajtens klocka går fel \(mer än 5 min\) — signaturen stämmer men tidsstämpeln avvisades\./, "The site's clock is wrong (by more than 5 min). The signature is correct but the timestamp was rejected."],
  [
    /Signaturen\/nyckeln stämmer inte — kontrollera CMS_API_KEY \(eller CMS_REVALIDATE_SECRET för äldre integrationer\)\. Det kan också bero på att kundsajtens klocka går fel med mer än 5 minuter\./,
    "The signature or key doesn't match. Check CMS_API_KEY (or CMS_REVALIDATE_SECRET for older integrations). It can also be because the site's clock is off by more than 5 minutes.",
  ],
  [
    /Sajten har varken API-nyckel eller revalidate-hemlighet i sitecms — skapa en API-nyckel och sätt den som CMS_API_KEY\./,
    "The site has neither an API key nor a revalidate secret in sitecms. Create an API key and set it as CMS_API_KEY.",
  ],
  [/Routen finns inte — har app\/api\/sitecms\/revalidate\/route\.ts deployats\?/, "The route doesn't exist. Has app/api/sitecms/revalidate/route.ts been deployed?"],
  [/Routen tar inte emot POST\./, "The route doesn't accept POST."],
  [/Adressen omdirigerar — ange den slutliga URL:en \(t\.ex\. med www eller https\)\./, "The address redirects. Enter the final URL (e.g. with www or https)."],
  [/Felet uppstod på kundsajten — kolla dess loggar\./, "The error occurred on the site. Check its logs."],
  [/Adressen omdirigerades — ange den slutliga URL:en \(t\.ex\. med www\) så att anropet går direkt dit\./, "The address was redirected. Enter the final URL (e.g. with www) so that the call goes straight there."],
];

export function webhookText(detail: string, t: T): string {
  if (t.lang === "sv") return detail;
  return SENTENCES.reduce((text, [sv, en]) => text.replace(sv, en), detail);
}
