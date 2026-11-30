import { publishDueLazily } from "@/lib/content/store";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Sajtens panel. Publicerar förfallna schemalagda utkast när panelen laddas
 * för sajten (lat publicering, docs/RELEASE-1.0.md fas 1) — en indexerad
 * fråga när inget är schemalagt. Vyerna som visar utkast (översikt, listor,
 * redigerare) gör samma sak själva, eftersom layouten inte körs om vid
 * navigering mellan sajtens sidor. Behörighet kontrolleras av varje sida;
 * att publicera något som redan skulle ha publicerats läcker ingenting.
 */
export default async function SiteLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ siteId: string }>;
}) {
  const { siteId } = await params;
  if (UUID_PATTERN.test(siteId)) await publishDueLazily(siteId);
  return children;
}
